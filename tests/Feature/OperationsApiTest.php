<?php

namespace Tests\Feature;

use App\Models\DailyReport;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class OperationsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_report_creation_and_audit_require_authentication(): void
    {
        $report = $this->report();

        $this->postJson("/api/v1/projects/{$report->project_id}/daily-reports", [
            'work_hours' => 8, 'progress_increment' => 10,
            'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.',
        ])->assertUnauthorized();
        $this->patchJson("/api/v1/daily-reports/{$report->id}/audit", ['status' => 'aprobado'])
            ->assertUnauthorized();

        $this->assertDatabaseCount('daily_reports', 1);
        $this->assertDatabaseHas('daily_reports', ['id' => $report->id, 'status' => 'enviado', 'audited_by' => null]);
    }

    #[TestWith(['admin_global'])]
    #[TestWith(['project_manager'])]
    #[TestWith(['encargado_proyecto'])]
    #[TestWith(['lider_cuadrilla'])]
    #[TestWith(['apoyo_tecnico'])]
    #[TestWith(['almacen'])]
    public function test_any_authenticated_role_can_create_nodes_reports_and_audit(string $role): void
    {
        $project = $this->project();
        $user = $this->user($role);
        $node = $this->actingAs($user)->postJson("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => 'OP-01', 'cable_meters' => 15, 'photo' => null,
        ])->assertCreated()->assertJsonPath('data.photo_evidence_path', null);
        $this->assertDatabaseHas('node_verifications', [
            'id' => $node->json('data.id'), 'verified_by' => $user->id, 'photo_evidence_path' => null,
        ]);

        $report = $this->postJson("/api/v1/projects/{$project->id}/daily-reports", [
            'work_hours' => 8, 'progress_increment' => 10,
            'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.', 'issues_encountered' => 'Falta material.',
        ])->assertCreated()->assertJsonPath('data.status', 'enviado');

        $this->patchJson('/api/v1/daily-reports/'.$report->json('data.id').'/audit', ['status' => 'aprobado'])
            ->assertOk()->assertJsonPath('data.status', 'aprobado');
        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->json('data.id'), 'project_id' => $project->id, 'reporter_id' => $user->id,
            'work_hours' => 8, 'progress_increment' => 10,
            'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.', 'issues_encountered' => 'Falta material.',
            'status' => 'aprobado', 'audited_by' => $user->id, 'approved_by' => null,
        ]);
    }

    public function test_report_creation_preserves_input_and_assigns_author_and_status_on_the_server(): void
    {
        $project = $this->project();
        $user = $this->user();

        $response = $this->actingAs($user)->postJson("/api/v1/projects/{$project->id}/daily-reports", [
            'work_hours' => '7.50', 'progress_increment' => '12', 'report_date' => '2026-11-03',
            'summary_activities' => 'Instalación de cableado.', 'issues_encountered' => 'Acceso limitado.',
            'project_id' => 999999, 'reporter_id' => 999999, 'status' => 'aprobado',
            'audited_by' => $user->id, 'approved_by' => $user->id,
        ]);

        $response->assertCreated()->assertJsonPath('success', true)
            ->assertJsonPath('data.work_hours', '7.50')->assertJsonPath('data.progress_increment', '12.00')
            ->assertJsonPath('data.report_date', '2026-11-03');
        $this->assertDatabaseHas('daily_reports', [
            'id' => $response->json('data.id'), 'project_id' => $project->id, 'reporter_id' => $user->id,
            'work_hours' => 7.5, 'progress_increment' => 12, 'report_date' => '2026-11-03',
            'summary_activities' => 'Instalación de cableado.', 'issues_encountered' => 'Acceso limitado.',
            'status' => 'enviado', 'audited_by' => null, 'approved_by' => null,
        ]);
    }

    public function test_report_date_and_summary_are_required(): void
    {
        $project = $this->project();

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/daily-reports", [
            'work_hours' => 8, 'progress_increment' => 10,
        ])->assertUnprocessable()->assertJsonValidationErrors(['report_date', 'summary_activities']);

        $this->assertDatabaseCount('daily_reports', 0);
    }

    public function test_global_operations_route_renders_the_panel(): void
    {
        $this->withoutVite()->get(route('operaciones.globales'))
            ->assertOk()->assertInertia(fn (Assert $page) => $page->component('GlobalOperationsPanel'));
    }

    public function test_report_creation_requires_hours_and_progress(): void
    {
        $project = $this->project();

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/daily-reports", [])
            ->assertUnprocessable()->assertJsonValidationErrors(['work_hours', 'progress_increment']);

        $this->assertDatabaseCount('daily_reports', 0);
    }

    #[TestWith(['work_hours', 'invalid'])]
    #[TestWith(['work_hours', -1000])]
    #[TestWith(['work_hours', 1000])]
    #[TestWith(['progress_increment', 'invalid'])]
    #[TestWith(['progress_increment', 12.25])]
    #[TestWith(['progress_increment', 1000])]
    #[TestWith(['issues_encountered', ['invalid']])]
    #[TestWith(['summary_activities', ['invalid']])]
    #[TestWith(['report_date', '2026-02-30'])]
    public function test_invalid_report_input_returns_422_without_saving(string $field, mixed $value): void
    {
        $project = $this->project();
        $payload = ['work_hours' => 8, 'progress_increment' => 10, 'report_date' => '2026-11-03', 'summary_activities' => 'Cableado.'];
        $payload[$field] = $value;

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/daily-reports", $payload)
            ->assertUnprocessable()->assertJsonValidationErrors($field);

        $this->assertDatabaseCount('daily_reports', 0);
    }

    #[TestWith(['aprobado'])]
    #[TestWith(['rechazado'])]
    public function test_audit_records_the_authenticated_user_and_only_changes_audit_fields(string $status): void
    {
        $report = $this->report();
        $auditor = $this->user('almacen');

        $this->actingAs($auditor)->patchJson("/api/v1/daily-reports/{$report->id}/audit", [
            'status' => $status, 'audited_by' => $report->reporter_id, 'approved_by' => $report->reporter_id,
            'work_hours' => 20, 'progress_increment' => 100, 'project_id' => 999999,
        ])->assertOk()->assertJsonPath('data.status', $status)->assertJsonPath('data.audited_by', $auditor->id);

        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->id, 'project_id' => $report->project_id, 'reporter_id' => $report->reporter_id,
            'work_hours' => 8, 'progress_increment' => 10,
            'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.', 'status' => $status, 'audited_by' => $auditor->id,
            'approved_by' => null,
        ]);
    }

    public function test_audit_leaves_unrelated_approval_fields_unchanged(): void
    {
        $report = $this->report();
        $report->update(['status' => 'aprobado', 'audited_by' => $report->reporter_id, 'approved_by' => $report->reporter_id]);
        $auditor = $this->user();

        $this->actingAs($auditor)->patchJson("/api/v1/daily-reports/{$report->id}/audit", ['status' => 'rechazado'])
            ->assertOk()->assertJsonPath('data.approved_by', $report->reporter_id);

        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->id, 'status' => 'rechazado', 'audited_by' => $auditor->id, 'approved_by' => $report->reporter_id,
        ]);
    }

    #[TestWith([[]])]
    #[TestWith([['status' => 'enviado']])]
    #[TestWith([['status' => ['aprobado']]])]
    public function test_invalid_audit_returns_422_without_changing_the_report(array $payload): void
    {
        $report = $this->report();

        $this->actingAs($this->user())->patchJson("/api/v1/daily-reports/{$report->id}/audit", $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('status');

        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->id, 'status' => 'enviado', 'audited_by' => null, 'approved_by' => null,
        ]);
    }

    public function test_missing_project_and_report_return_404(): void
    {
        $this->actingAs($this->user())->postJson('/api/v1/projects/999999/daily-reports', [
            'work_hours' => 8, 'progress_increment' => 10,
            'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.',
        ])->assertNotFound();
        $this->patchJson('/api/v1/daily-reports/999999/audit', ['status' => 'aprobado'])->assertNotFound();

        $this->assertDatabaseCount('daily_reports', 0);
    }

    public function test_creation_and_audit_return_json_even_with_an_inertia_header(): void
    {
        config(['sanctum.stateful' => ['localhost']]);
        $project = $this->project();
        $user = $this->user();

        $this->actingAs($user)->from('/reportes')
            ->withHeaders(['X-Inertia' => 'true', 'Origin' => 'http://localhost'])
            ->post("/api/v1/projects/{$project->id}/daily-reports", [
                'work_hours' => 8, 'progress_increment' => 10,
                'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.',
            ])->assertCreated()->assertJsonPath('data.status', 'enviado');

        $report = DailyReport::sole();
        $this->assertSame($user->id, $report->reporter_id);
        $this->assertSame('enviado', $report->status);

        $this->patch("/api/v1/daily-reports/{$report->id}/audit", ['status' => 'rechazado'])
            ->assertOk()->assertJsonPath('data.status', 'rechazado');

        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->id, 'status' => 'rechazado', 'audited_by' => $user->id,
        ]);
    }

    private function user(string $slug = 'apoyo_tecnico'): User
    {
        $role = Role::firstOrCreate(['slug' => $slug], ['name' => $slug]);

        return User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
    }

    private function project(): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);

        return Project::create([
            'code' => 'SC-OPS-001', 'name' => 'Proyecto operativo', 'client_name' => 'Cliente de prueba', 'status_id' => $status->id,
        ]);
    }

    private function report(): DailyReport
    {
        return $this->project()->dailyReports()->create([
            'reporter_id' => $this->user()->id,
            'work_hours' => 8, 'progress_increment' => 10,
            'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.', 'status' => 'enviado',
        ]);
    }
}
