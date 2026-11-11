<?php

namespace Tests\Feature;

use App\Models\DailyReport;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class OperationsApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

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
    public function test_operational_roles_can_create_and_only_admins_can_audit_their_reports(string $role): void
    {
        $project = $this->project();
        $user = $this->user($role);
        $node = $this->actingAs($user)->postJson("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => 'OP-01', 'cable_meters' => 15,
            'evidence' => UploadedFile::fake()->image('nodo.jpg'),
        ])->assertCreated();
        $this->assertDatabaseHas('node_verifications', [
            'id' => $node->json('data.id'), 'verified_by' => $user->id,
            'photo_evidence_path' => $node->json('data.photo_evidence_path'),
        ]);

        $report = $this->postJson("/api/v1/projects/{$project->id}/daily-reports", [
            'work_hours' => 8, 'progress_increment' => 10,
            'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.', 'issues_encountered' => 'Falta material.',
            'evidence' => UploadedFile::fake()->image('reporte.jpg'),
        ])->assertCreated()->assertJsonPath('data.status', 'enviado');

        $canAudit = in_array($role, ['auditor_proyecto', 'admin_global'], true);
        $auditResponse = $this->patchJson('/api/v1/daily-reports/'.$report->json('data.id').'/audit', ['status' => 'aprobado']);
        if ($canAudit) {
            $auditResponse->assertOk()->assertJsonPath('data.status', 'aprobado');
        } else {
            $auditResponse->assertForbidden();
        }
        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->json('data.id'), 'project_id' => $project->id, 'reporter_id' => $user->id,
            'work_hours' => 8, 'progress_increment' => 10,
            'report_date' => '2026-11-03', 'summary_activities' => 'Instalación de cableado.', 'issues_encountered' => 'Falta material.',
            'status' => $canAudit ? 'aprobado' : 'enviado', 'audited_by' => $canAudit ? $user->id : null, 'approved_by' => null,
        ]);
    }

    #[TestWith(['almacen'])]
    #[TestWith(['auditor_proyecto'])]
    public function test_warehouse_and_auditor_roles_cannot_submit_field_work(string $role): void
    {
        $project = $this->project();
        $this->actingAs($this->user($role));
        $this->postJson("/api/v1/projects/{$project->id}/nodes", [])->assertForbidden();
        $this->postJson("/api/v1/projects/{$project->id}/daily-reports", [])->assertForbidden();
        $this->assertDatabaseCount('daily_reports', 0);
        $this->assertDatabaseCount('node_verifications', 0);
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
            'evidence' => UploadedFile::fake()->image('reporte.jpg'),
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

    public function test_report_keeps_activity_types_and_written_description_in_history(): void
    {
        $project = $this->project();
        $summary = "Configuración, Pruebas generales\n\nDescripción de actividades:\nSe instaló cableado en el segundo piso.\nSe realizaron pruebas de conexión.\n\nIntegrantes: Ana (ID: 7)\n\nHoras extra: Sí\n\nEstado del proyecto reportado: Pausado\n\nDías estimados para terminar: 2\n\nTécnicos estimados para terminar: 3";

        $response = $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/daily-reports", [
            'work_hours' => 8,
            'progress_increment' => 10,
            'report_date' => '2026-11-03',
            'summary_activities' => $summary,
            'evidence' => UploadedFile::fake()->image('reporte.jpg'),
        ])->assertCreated()->assertJsonPath('data.summary_activities', $summary);

        $this->assertDatabaseHas('daily_reports', [
            'id' => $response->json('data.id'),
            'summary_activities' => $summary,
        ]);

        $this->getJson("/api/v1/projects/{$project->id}/daily-reports")
            ->assertOk()->assertJsonPath('0.summary_activities', $summary);
    }

    public function test_old_console_route_redirects_to_the_dashboard(): void
    {
        $this->actingAs($this->user())->withoutVite()->get(route('operaciones.globales'))
            ->assertRedirect(route('dashboard'));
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
    #[TestWith(['con_observaciones'])]
    public function test_audit_records_the_authenticated_user_and_only_changes_audit_fields(string $status): void
    {
        $report = $this->report();
        $auditor = $this->user('auditor_proyecto');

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
        $auditor = $this->user('auditor_proyecto');

        $this->actingAs($auditor)->patchJson("/api/v1/daily-reports/{$report->id}/audit", ['status' => 'con_observaciones'])
            ->assertOk()->assertJsonPath('data.approved_by', $report->reporter_id);

        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->id, 'status' => 'con_observaciones', 'audited_by' => $auditor->id, 'approved_by' => $report->reporter_id,
        ]);
    }

    #[TestWith([[]])]
    #[TestWith([['status' => 'enviado']])]
    #[TestWith([['status' => ['aprobado']]])]
    public function test_invalid_audit_returns_422_without_changing_the_report(array $payload): void
    {
        $report = $this->report();

        $this->actingAs($this->user('auditor_proyecto'))->patchJson("/api/v1/daily-reports/{$report->id}/audit", $payload)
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
        $this->actingAs($this->user('auditor_proyecto'))->patchJson('/api/v1/daily-reports/999999/audit', ['status' => 'aprobado'])->assertNotFound();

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
                'evidence' => UploadedFile::fake()->image('reporte.jpg'),
            ])->assertCreated()->assertJsonPath('data.status', 'enviado');

        $report = DailyReport::sole();
        $this->assertSame($user->id, $report->reporter_id);
        $this->assertSame('enviado', $report->status);

        $auditor = $this->user('auditor_proyecto');
        $this->actingAs($auditor)->patch("/api/v1/daily-reports/{$report->id}/audit", ['status' => 'con_observaciones'])
            ->assertOk()->assertJsonPath('data.status', 'con_observaciones');

        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->id, 'status' => 'con_observaciones', 'audited_by' => $auditor->id,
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
