<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class ProjectLifecycleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        ProjectStatus::firstOrCreate(['code' => '05'], ['name' => 'En curso']);
        ProjectStatus::firstOrCreate(['code' => '12'], ['name' => 'Terminado']);
    }

    private function user(string $role): User
    {
        return User::factory()->hasAttached(Role::firstOrCreate(['slug' => $role], ['name' => $role]), [], 'roles')
            ->create(['is_active' => true]);
    }

    private function project(string $code = 'LIFECYCLE'): Project
    {
        return Project::create(['code' => $code, 'name' => 'Obra', 'client_name' => 'Cliente',
            'status_id' => ProjectStatus::firstOrCreate(['code' => '02'], ['name' => 'Incompleto'])->id]);
    }

    private function triad(): array
    {
        return ['encargado_id' => $this->user('encargado_proyecto')->id,
            'auditor_id' => $this->user('auditor_proyecto')->id,
            'executing_area' => 'Ingeniería', 'project_category' => 'Experto', 'client_category' => '2'];
    }

    private function approve(Project $project, ?User $auditor = null)
    {
        $auditor ??= $this->user('auditor_proyecto');

        return $project->dailyReports()->create(['reporter_id' => $auditor->id, 'report_date' => now()->toDateString(),
            'work_hours' => 8, 'progress_increment' => 10, 'summary_activities' => 'Validado',
            'status' => 'aprobado', 'audited_by' => $auditor->id]);
    }

    private function sign(Project $project): void
    {
        $path = 'conformities/'.$project->id.'/signature.png';
        $signature = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=');
        Storage::disk('local')->put($path, $signature);
        $project->conformity()->create(['signature_image_path' => $path, 'signature_sha256' => hash('sha256', $signature), 'signed_at' => now()]);
    }

    #[TestWith(['director_operaciones', true])]
    #[TestWith(['admin_global', true])]
    #[TestWith(['project_manager', false])]
    #[TestWith(['encargado_proyecto', false])]
    #[TestWith(['auditor_proyecto', false])]
    #[TestWith(['lider_cuadrilla', false])]
    #[TestWith(['apoyo_tecnico', false])]
    #[TestWith(['vendedor', false])]
    public function test_triad_rbac_and_dashboard_flags(string $role, bool $allowed): void
    {
        $project = $this->project();
        $data = $this->triad();
        $user = $this->user($role);
        $this->actingAs($user)->withoutVite()->get('/dashboard')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Dashboard')->where('can_assign_triad', $allowed)
                ->where('encargados', fn ($users) => $users->contains('id', $data['encargado_id']))
                ->where('auditores', fn ($users) => $users->contains('id', $data['auditor_id'])));
        $this->postJson("/dashboard/proyectos/{$project->id}/asignar-triada", $data)->assertStatus($allowed ? 200 : 403);
        $this->assertDatabaseCount('project_assignments', $allowed ? 2 : 0);
    }

    public function test_pm_cannot_assign_triad_even_with_director_role(): void
    {
        $user = $this->user('project_manager');
        $user->roles()->attach(Role::create(['slug' => 'director_operaciones', 'name' => 'Director'])->id);
        $project = $this->project();
        $this->actingAs($user)->postJson("/dashboard/proyectos/{$project->id}/asignar-triada", $this->triad())->assertForbidden();
    }

    public function test_triad_requires_sap_to_advance_and_reassignment_preserves_history_without_duplicates(): void
    {
        $actor = $this->user('director_operaciones');
        $project = $this->project();
        $data = $this->triad();
        $url = "/dashboard/proyectos/{$project->id}/asignar-triada";
        $this->actingAs($actor)->postJson($url, $data)->assertOk()->assertJsonPath('data.status.code', '02');
        $this->assertDatabaseHas('projects', ['id' => $project->id, 'executing_area' => 'Ingeniería']);
        $this->assertDatabaseHas('project_assignments', ['project_id' => $project->id,
            'user_id' => $data['encargado_id'], 'project_role' => 'encargado_proyecto', 'assigned_by' => $actor->id, 'is_active' => true]);
        $assignedAt = $project->assignments()->first()->assigned_at;
        $this->travel(1)->hours();
        $data['sap_code'] = 'SAP-0001';
        $this->postJson($url, $data)->assertOk()->assertJsonPath('data.status.code', '05')->assertJsonPath('data.sap_id', 'SAP-0001');
        $this->assertDatabaseCount('project_assignments', 2);
        $this->assertTrue($assignedAt->equalTo($project->assignments()->first()->assigned_at));
        $previous = $data['encargado_id'];
        $data['encargado_id'] = $this->user('encargado_proyecto')->id;
        $this->postJson($url, $data)->assertOk();
        $this->assertDatabaseHas('project_assignments', ['user_id' => $previous, 'is_active' => false]);
        $this->assertSame(2, $project->assignments()->where('is_active', true)->count());
        $data['encargado_id'] = $previous;
        $this->postJson($url, $data)->assertOk();
        $this->assertDatabaseCount('project_assignments', 3);
        $this->assertDatabaseHas('project_assignments', ['user_id' => $previous, 'is_active' => true]);
    }

    #[TestWith(['EXISTING'])]
    #[TestWith(['0'])]
    public function test_invalid_roles_inactive_users_and_sap_replacement_do_not_persist_partial_triad(string $sapCode): void
    {
        $project = $this->project();
        $data = $this->triad();
        $this->actingAs($this->user('admin_global'));
        $url = "/dashboard/proyectos/{$project->id}/asignar-triada";
        $this->postJson($url, [...$data, 'auditor_id' => $this->user('apoyo_tecnico')->id])
            ->assertUnprocessable()->assertJsonValidationErrors('auditor_id');
        $this->assertDatabaseCount('project_assignments', 0);
        $this->assertSame('Proyectos', $project->fresh()->executing_area);
        User::find($data['auditor_id'])->update(['is_active' => false]);
        $this->postJson($url, $data)->assertUnprocessable()->assertJsonValidationErrors('auditor_id');
        User::find($data['auditor_id'])->update(['is_active' => true]);
        $project->update(['sap_id' => $sapCode]);
        $this->postJson($url, [...$data, 'sap_code' => 'REPLACEMENT'])->assertUnprocessable()->assertJsonValidationErrors('sap_code');
        $other = $this->project('OTHER');
        $other->update(['sap_code' => 'OTHER-SAP']);
        $this->postJson($url, [...$data, 'sap_code' => 'OTHER-SAP'])->assertUnprocessable()->assertJsonValidationErrors('sap_code');
        $this->postJson($url, [...$data, 'auditor_id' => $data['encargado_id']])->assertUnprocessable();
        $this->assertDatabaseCount('project_assignments', 0);
    }

    #[TestWith(['director_operaciones', true])]
    #[TestWith(['admin_global', true])]
    #[TestWith(['encargado_proyecto', true])]
    #[TestWith(['project_manager', false])]
    #[TestWith(['auditor_proyecto', false])]
    #[TestWith(['lider_cuadrilla', false])]
    #[TestWith(['apoyo_tecnico', false])]
    #[TestWith(['vendedor', false])]
    public function test_close_requires_authorized_role_and_records_a_single_controlled_hubspot_transition(string $role, bool $allowed): void
    {
        $project = $this->project();
        $project->update(['hubspot_id' => 'DEAL-42']);
        $actor = $this->user($role);
        $project->assignments()->create(['user_id' => $actor->id, 'project_role' => $role, 'assigned_by' => $actor->id]);
        $this->approve($project);
        $this->sign($project);
        Log::spy();
        $this->actingAs($actor)->postJson("/proyectos/{$project->id}/cerrar")->assertStatus($allowed ? 200 : 403);
        $this->assertSame($allowed, $project->fresh()->is_locked);
        if ($allowed) {
            $closedAt = $project->fresh()->closed_at;
            $this->assertNotNull($closedAt);
            $this->assertSame('12', $project->fresh()->status->code);
            $this->travel(1)->hours();
            $this->postJson("/proyectos/{$project->id}/cerrar")->assertOk();
            $this->assertTrue($closedAt->equalTo($project->fresh()->closed_at));
            Log::shouldHaveReceived('info')->once()->with('hubspot.project_close_requested',
                \Mockery::on(fn ($context) => $context['project_id'] === $project->id && $context['hubspot_id'] === 'DEAL-42'
                    && $context['target_stage'] === 'Ganado Terminado' && $context['mode'] === 'log'));
        } else {
            Log::shouldNotHaveReceived('info');
        }
    }

    public function test_close_rejects_missing_approvals_wrong_auditor_and_missing_or_tampered_signature(): void
    {
        $project = $this->project();
        $this->actingAs($this->user('admin_global'));
        $url = "/proyectos/{$project->id}/cerrar";
        $this->postJson($url)->assertUnprocessable()->assertJsonValidationErrors(['audit', 'conformity']);
        $this->sign($project);
        $this->approve($this->project('OTHER'));
        $this->postJson($url)->assertUnprocessable()->assertJsonValidationErrors('audit');
        $report = $this->approve($project, $this->user('apoyo_tecnico'));
        $this->postJson($url)->assertUnprocessable()->assertJsonValidationErrors('audit');
        $report->update(['audited_by' => $this->user('auditor_proyecto')->id]);
        $path = $project->conformity->signature_image_path;
        Storage::disk('local')->put($path, 'altered');
        $this->postJson($url)->assertUnprocessable()->assertJsonValidationErrors('conformity');
        Storage::disk('local')->delete($path);
        $this->postJson($url)->assertUnprocessable()->assertJsonValidationErrors('conformity');
        $this->assertFalse($project->fresh()->is_locked);
        $this->assertNull($project->fresh()->closed_at);
        $this->assertSame('02', $project->fresh()->status->code);
    }

    public function test_unassigned_encargado_cannot_close_and_audited_nodes_can_satisfy_technical_approval(): void
    {
        $project = $this->project();
        $this->sign($project);
        $auditor = $this->user('auditor_proyecto');
        $project->nodeVerifications()->create(['node_label' => 'A1', 'cable_meters' => 1,
            'verified_by' => $auditor->id, 'audited_by' => $auditor->id, 'status' => 'aprobado', 'photo_evidence_path' => 'node.jpg', 'verified_at' => now()]);
        $this->actingAs($this->user('encargado_proyecto'))->postJson("/proyectos/{$project->id}/cerrar")->assertForbidden();
        $this->actingAs($this->user('admin_global'))->post("/proyectos/{$project->id}/cerrar")->assertStatus(303)
            ->assertRedirect(route('cierre.proyecto', ['project_id' => $project->id]));
    }

    public function test_locked_projects_block_all_operational_mutations_and_keep_reads_available(): void
    {
        $project = $this->project();
        $actor = $this->user('admin_global');
        $task = $project->tasks()->create(['title' => 'Original', 'assigned_to' => $actor->id]);
        $report = $this->approve($project);
        $node = $project->nodeVerifications()->create(['node_label' => 'A1', 'cable_meters' => 1, 'verified_by' => $actor->id, 'photo_evidence_path' => 'node.jpg', 'verified_at' => now()]);
        $material = $project->materialRequests()->create(['status' => 'solicitado']);
        $project->update(['is_locked' => true, 'closed_at' => now()]);
        $this->actingAs($actor);
        $routes = [
            ['POST', "/api/v1/projects/{$project->id}/daily-reports"],
            ['POST', "/api/v1/projects/{$project->id}/nodes"],
            ['PATCH', "/api/v1/daily-reports/{$report->id}/audit"],
            ['PATCH', "/api/v1/nodes/{$node->id}/audit"],
            ['POST', "/api/v1/projects/{$project->id}/tasks"],
            ['PATCH', "/api/v1/tasks/{$task->id}/status"],
            ['PATCH', "/proyectos/{$project->id}/kanban/{$task->id}/estado"],
            ['PATCH', "/proyectos/{$project->id}/kanban/{$task->id}/asignar"],
            ['POST', "/workspace/proyectos/{$project->id}/tareas"],
            ['PATCH', "/workspace/tareas/{$task->id}/estado"],
            ['PATCH', "/workspace/proyectos/{$project->id}/solicitar-auditoria"],
            ['POST', "/proyectos/{$project->id}/solicitudes-material"],
            ['POST', "/api/v1/projects/{$project->id}/material-requests"],
            ['PATCH', "/api/v1/material-requests/{$material->id}/status"],
        ];
        foreach ($routes as [$method, $url]) {
            $this->json($method, $url, ['status' => 'terminado', 'title' => 'Alterado'])->assertStatus(423)
                ->assertJsonPath('message', 'El proyecto está cerrado y en modo solo lectura.');
        }
        $this->postJson("/dashboard/proyectos/{$project->id}/asignar-triada", $this->triad())->assertStatus(423);
        $this->assertDatabaseCount('tasks', 1);
        $this->assertSame('Original', $task->fresh()->title);
        $this->assertSame('por_hacer', $task->fresh()->status);
        $this->assertSame('aprobado', $report->fresh()->status);
        $this->assertDatabaseCount('daily_reports', 1);
        $this->assertDatabaseCount('node_verifications', 1);
        $this->assertDatabaseCount('material_requests', 1);
        $this->withoutVite()->get("/proyectos/{$project->id}/kanban")->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('project.is_locked', true)->has('tasks', 1)
                ->where('permissions.can_assign_tasks', false)->where('permissions.can_request_materials', false));
        $this->getJson("/api/v1/projects/{$project->id}/daily-reports")->assertOk();
        $this->getJson("/api/v1/projects/{$project->id}/nodes")->assertOk();
    }

    public function test_guests_are_rejected_and_migration_preserves_sap_values_and_unique_constraint(): void
    {
        $project = $this->project();
        $this->postJson("/proyectos/{$project->id}/cerrar")->assertUnauthorized();
        $this->postJson("/dashboard/proyectos/{$project->id}/asignar-triada")->assertUnauthorized();
        $migration = require database_path('migrations/2026_12_07_023158_add_project_triad_and_closure_fields.php');
        $migration->down();
        DB::table('projects')->where('id', $project->id)->update(['sap_id' => 'SAP-OLD']);
        $migration->up();
        $project = $project->fresh();
        $this->assertSame('SAP-OLD', $project->sap_code);
        $this->assertSame('SAP-OLD', $project->sap_id);
        $this->assertSame('Proyectos', $project->executing_area);
        $this->assertFalse($project->is_locked);
        $this->assertTrue(collect(DB::select("SELECT indexdef FROM pg_indexes WHERE tablename = 'projects'"))
            ->contains(fn ($index) => str_contains($index->indexdef, 'UNIQUE') && str_contains($index->indexdef, '(sap_code)')));
    }
}
