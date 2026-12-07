<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Department;
use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class WorkspaceModulesTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $slug = 'admin_global'): User
    {
        $role = Role::firstOrCreate(['slug' => $slug], ['name' => $slug]);

        return User::factory()->hasAttached($role, [], 'roles')->create();
    }

    private function project(string $code = 'MOD-01'): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);

        return Project::create(['code' => $code, 'name' => 'Instalación', 'client_name' => 'Cliente', 'status_id' => $status->id]);
    }

    public function test_new_user_is_visible_in_configuration_team_and_department(): void
    {
        $this->actingAs($this->user())->withoutVite();
        $department = Department::create(['name' => 'Almacén']);
        Role::create(['name' => 'Almacén', 'slug' => 'almacen']);
        $id = $this->postJson('/api/v1/users', ['name' => 'Responsable', 'email' => 'nuevo@example.test',
            'password' => 'secure-password', 'department_id' => $department->id, 'role_slugs' => ['almacen'],
        ])->assertCreated()->json('user.id');
        foreach (['/configuracion', '/equipo'] as $url) {
            $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
                ->where('users', fn ($users) => $users->contains(fn ($user) => $user['id'] === $id && $user['department']['id'] === $department->id)));
        }
        $this->get('/departamentos')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('departments.0.users.0.id', $id));
    }

    public function test_crew_creation_and_assignment_expose_the_existing_project_history(): void
    {
        $admin = $this->user();
        $leader = $this->user('lider_cuadrilla');
        $member = $this->user('apoyo_tecnico');
        $project = $this->project();
        $other = $this->project('MOD-02');
        $report = $project->dailyReports()->create(['reporter_id' => $leader->id, 'report_date' => now()->toDateString(),
            'work_hours' => 8, 'progress_increment' => 10, 'summary_activities' => 'Trabajo previo']);
        $this->actingAs($admin)->withoutVite();
        $id = $this->postJson('/api/v1/crews', ['name' => 'Cuadrilla Norte', 'leader_id' => $leader->id,
            'project_id' => $other->id, 'member_ids' => [$member->id],
        ])->assertCreated()->assertJsonCount(2, 'data.members')->json('data.id');
        $this->get('/equipo')->assertInertia(fn (Assert $page) => $page->where('crews.0.id', $id));
        $this->patchJson("/api/v1/crews/{$id}/project", ['project_id' => $project->id])->assertOk();
        $project->assignments()->create(['user_id' => $member->id, 'assigned_by' => $admin->id, 'project_role' => 'apoyo_tecnico', 'is_active' => true]);
        $this->actingAs($member)->get("/incorporacion?project_id={$project->id}")->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('OnboardingExpress')
                ->where('project.assignments.0.user.id', $member->id)->where('weeklyReports.0.id', $report->id));
        $this->assertDatabaseHas('crews', ['id' => $id, 'project_id' => $project->id]);
        $this->assertDatabaseHas('crew_user', ['crew_id' => $id, 'user_id' => $leader->id]);
    }

    public function test_inactive_crew_members_are_rejected_without_partial_records(): void
    {
        $this->actingAs($this->user());
        $inactive = User::factory()->create(['is_active' => false]);
        $this->postJson('/api/v1/crews', ['name' => 'Inválida', 'leader_id' => $inactive->id, 'member_ids' => []])
            ->assertUnprocessable()->assertJsonValidationErrors('leader_id');
        $this->assertDatabaseCount('crews', 0);
        $this->assertDatabaseCount('crew_user', 0);
    }

    public function test_field_user_can_load_assigned_crew_members_through_existing_inertia_endpoint(): void
    {
        $admin = $this->user();
        $leader = $this->user('lider_cuadrilla');
        $member = $this->user('tecnico');
        $project = $this->project();
        $id = $this->actingAs($admin)->postJson('/api/v1/crews', [
            'name' => 'Cuadrilla de campo', 'leader_id' => $leader->id,
            'project_id' => $project->id, 'member_ids' => [$member->id],
        ])->assertCreated()->json('data.id');

        foreach ([$leader, $member] as $user) {
            $project->assignments()->create(['user_id' => $user->id, 'assigned_by' => $admin->id, 'project_role' => $user->role_slugs[0], 'is_active' => true]);
        }
        $this->actingAs($member)->withoutVite()->get("/incorporacion?project_id={$project->id}", [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(request()) ?? '',
            'X-Inertia-Partial-Component' => 'OnboardingExpress',
            'X-Inertia-Partial-Data' => 'project',
        ])->assertOk()->assertJsonPath('component', 'OnboardingExpress')
            ->assertJsonPath('props.project.id', $project->id)
            ->assertJsonCount(2, 'props.project.assignments')
            ->assertJsonFragment(['id' => $member->id]);
    }

    public function test_removing_a_user_blocks_access_and_preserves_report_authorship(): void
    {
        $admin = $this->user();
        $user = $this->user('lider_cuadrilla');
        $report = $this->project()->dailyReports()->create(['reporter_id' => $user->id, 'report_date' => '2026-11-10',
            'work_hours' => 8, 'progress_increment' => 10, 'summary_activities' => 'Trabajo']);
        $this->actingAs($admin)->deleteJson("/api/v1/users/{$user->id}")->assertOk();
        $this->assertDatabaseHas('users', ['id' => $user->id, 'is_active' => false]);
        $this->assertSame($user->id, $report->fresh()->reporter_id);
        $this->withoutVite()->get('/equipo')->assertInertia(fn (Assert $page) => $page->has('users', 1));
        $this->actingAs($user->fresh())->getJson('/api/v1/projects')->assertUnauthorized();
        $this->assertGuest('web');
    }

    public function test_an_inactive_user_cannot_log_in_with_valid_credentials(): void
    {
        $user = User::factory()->create(['is_active' => false]);
        $this->post('/login', ['email' => $user->email, 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_administrator_cannot_remove_own_account_or_admin_role(): void
    {
        $admin = $this->user();
        $tech = Role::firstOrCreate(['slug' => 'tecnico'], ['name' => 'Técnico']);
        $this->actingAs($admin)->deleteJson("/api/v1/users/{$admin->id}")->assertUnprocessable();
        $this->patchJson("/api/v1/users/{$admin->id}/roles", ['role_slugs' => ['tecnico']])->assertUnprocessable();
        $this->patchJson("/api/v1/users/{$admin->id}/role", ['role_ids' => [$tech->id]])->assertUnprocessable();
        $this->assertTrue($admin->fresh()->hasRole('admin_global'));
    }

    public function test_warehouse_requests_persist_items_and_only_warehouse_can_resolve_them(): void
    {
        $technician = $this->user('lider_cuadrilla');
        $warehouse = $this->user('almacen');
        $project = $this->project();
        $project->assignments()->create(['user_id' => $technician->id, 'assigned_by' => $technician->id,
            'project_role' => 'lider_cuadrilla', 'is_active' => true]);
        $this->actingAs($technician);
        $id = $this->postJson("/api/v1/projects/{$project->id}/material-requests", ['items' => [
            ['material_name' => 'Cable Cat6', 'quantity' => 120.5, 'unit' => 'metros'],
        ]])->assertCreated()->assertJsonPath('data.material_request_items.0.quantity', '120.50')->json('data.id');
        $this->patchJson("/api/v1/material-requests/{$id}/status", ['status' => 'surtido'])->assertForbidden();
        $this->actingAs($warehouse)->patchJson("/api/v1/material-requests/{$id}/status", ['status' => 'surtido'])
            ->assertOk()->assertJsonPath('data.project.id', $project->id);
        $this->patchJson("/api/v1/material-requests/{$id}/status", ['status' => 'rechazado'])->assertConflict();
        $this->assertDatabaseHas('material_requests', ['id' => $id, 'status' => 'surtido']);
        $this->assertDatabaseCount('material_request_items', 1);
    }

    public function test_delivering_a_requested_file_updates_the_project_dossier_and_allows_download(): void
    {
        Storage::fake('local');
        $technician = $this->user('tecnico');
        $other = $this->user('apoyo_tecnico');
        $project = $this->project();
        $this->actingAs($this->user());
        $id = $this->postJson("/api/v1/projects/{$project->id}/pending-documents", [
            'title' => 'Plano final', 'due_date' => '2026-12-01', 'responsible_user_id' => $technician->id,
        ])->assertCreated()->json('data.id');
        $this->actingAs($other)->postJson("/api/v1/pending-documents/{$id}/deliver", ['file' => UploadedFile::fake()->image('plano.png')])->assertForbidden();
        $this->actingAs($technician)->postJson("/api/v1/pending-documents/{$id}/deliver", ['file' => UploadedFile::fake()->image('plano.png')])
            ->assertOk()->assertJsonPath('data.status', 'entregado');
        $document = Document::sole();
        Storage::disk('local')->assertExists($document->file_path);
        $this->assertDatabaseHas('pending_documents', ['id' => $id, 'delivered_document_id' => $document->id]);
        $this->get("/api/v1/documents/{$document->id}/download")->assertOk()->assertDownload('plano.png');
        $project->assignments()->create(['user_id' => $technician->id, 'assigned_by' => $technician->id, 'project_role' => 'tecnico', 'is_active' => true]);
        $this->withoutVite()->get("/incorporacion?project_id={$project->id}")->assertInertia(fn (Assert $page) => $page->where('technicalDocuments.0.id', $document->id));
        $this->postJson("/api/v1/pending-documents/{$id}/deliver", ['file' => UploadedFile::fake()->image('plano.png')])->assertConflict();
        $this->assertDatabaseCount('documents', 1);
        $this->assertCount(1, Storage::disk('local')->allFiles());
    }

    public function test_urgent_tasks_keep_priority_dates_and_completion_history(): void
    {
        $user = $this->user('lider_cuadrilla');
        $project = $this->project();
        $project->assignments()->create(['user_id' => $user->id, 'assigned_by' => $user->id,
            'project_role' => 'lider_cuadrilla', 'is_active' => true]);
        $this->actingAs($user);
        $id = $this->postJson("/api/v1/projects/{$project->id}/tasks", ['title' => 'Certificar',
            'assigned_to' => $user->id, 'priority' => 'urgente', 'due_date' => '2026-11-12',
        ])->assertCreated()->assertJsonPath('data.priority', 'urgente')->json('data.id');
        $this->patchJson("/api/v1/tasks/{$id}/status", ['status' => 'terminado'])->assertOk();
        $this->assertNotNull(Task::findOrFail($id)->completed_at);
        $this->patchJson("/api/v1/tasks/{$id}/status", ['status' => 'en_progreso'])->assertOk();
        $this->assertDatabaseHas('tasks', ['id' => $id, 'completed_at' => null]);
    }

    #[TestWith(['/incorporacion', 'OnboardingExpress'])]
    #[TestWith(['/entregables', 'Entregables'])]
    #[TestWith(['/cierre-proyecto', 'CierreProyecto'])]
    #[TestWith(['/departamentos', 'Departamentos'])]
    #[TestWith(['/almacen', 'Almacen'])]
    #[TestWith(['/verificacion-nodos', 'FieldWorkspace'])]
    #[TestWith(['/reporte-diario', 'FieldWorkspace'])]
    public function test_new_modules_require_login_and_render_empty_data(string $url, string $component): void
    {
        $this->get($url)->assertRedirect(route('login'));
        $this->actingAs($this->user())->withoutVite()->get($url)->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component($component));
    }

    public function test_field_user_cannot_manage_staff_or_access_admin_audit_and_closing_pages(): void
    {
        $this->actingAs($this->user('tecnico'));
        foreach (['/configuracion', '/equipo', '/auditoria', '/cierre-proyecto'] as $url) {
            $this->get($url)->assertForbidden();
        }
        $this->postJson('/api/v1/users', [])->assertForbidden();
        $this->postJson('/api/v1/crews', [])->assertForbidden();
        $this->deleteJson('/api/v1/users/999')->assertForbidden();
        $this->patchJson('/api/v1/users/999/roles', [])->assertForbidden();
        $this->withoutVite()->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('permissions.configuration', false)->where('permissions.field', true)->where('permissions.audit', false));
    }
}
