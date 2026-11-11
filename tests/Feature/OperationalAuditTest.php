<?php

namespace Tests\Feature;

use App\Models\DailyReport;
use App\Models\NodeVerification;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class OperationalAuditTest extends TestCase
{
    use RefreshDatabase;

    public static function authorizedAudits(): array
    {
        $cases = [];
        foreach (['daily-reports', 'nodes'] as $endpoint) {
            foreach (['auditor_proyecto', 'admin_global'] as $role) {
                foreach (['aprobado', 'con_observaciones'] as $status) {
                    $cases[] = [$endpoint, $role, $status];
                }
            }
        }

        return $cases;
    }

    #[DataProvider('authorizedAudits')]
    public function test_audit_saves_feedback_and_authenticated_auditor_without_changing_other_fields(string $endpoint, string $role, string $status): void
    {
        $record = $this->record($endpoint);
        $before = $record->refresh()->getAttributes();
        $auditor = $this->user($role);
        $extraRole = Role::firstOrCreate(['slug' => 'apoyo_tecnico'], ['name' => 'Apoyo Técnico']);
        $auditor->roles()->syncWithoutDetaching([$extraRole->id]);

        $this->actingAs($auditor)->patchJson($this->url($endpoint, $record->id), [
            'status' => $status, 'auditor_comments' => "Revisar conexión.\nVerificar continuidad & señal.",
            'audited_by' => 999999, 'reporter_id' => 999999, 'verified_by' => 999999,
            'approved_by' => 999999, 'project_id' => 999999, 'cable_meters' => 999, 'work_hours' => 99,
        ])->assertOk()->assertJsonPath('success', true)
            ->assertJsonPath('data.status', $status)
            ->assertJsonPath('data.audited_by', $auditor->id)
            ->assertJsonPath('data.auditor.name', $auditor->name)
            ->assertJsonPath('data.auditor_comments', "Revisar conexión.\nVerificar continuidad & señal.");

        $record->refresh();
        $this->assertSame($auditor->id, $record->audited_by);
        $this->assertSame($status, $record->status);
        $this->assertSame("Revisar conexión.\nVerificar continuidad & señal.", $record->auditor_comments);
        $excluded = ['status', 'auditor_comments', 'audited_by', 'updated_at'];
        $this->assertSame(Arr::except($before, $excluded), Arr::except($record->getAttributes(), $excluded));
    }

    #[TestWith(['daily-reports'])]
    #[TestWith(['nodes'])]
    public function test_guests_cannot_audit(string $endpoint): void
    {
        $record = $this->record($endpoint);
        $this->patchJson($this->url($endpoint, $record->id), ['status' => 'aprobado'])->assertUnauthorized();
        $this->assertNull($record->refresh()->audited_by);
    }

    public static function forbiddenRoles(): array
    {
        $cases = [];
        foreach (['daily-reports', 'nodes'] as $endpoint) {
            foreach (['lider_cuadrilla', 'apoyo_tecnico', 'project_manager', 'encargado_proyecto', 'almacen', null] as $role) {
                $cases[] = [$endpoint, $role];
            }
        }

        return $cases;
    }

    #[DataProvider('forbiddenRoles')]
    public function test_other_roles_cannot_audit(string $endpoint, ?string $role): void
    {
        $record = $this->record($endpoint);
        $originalStatus = $record->status;
        $this->actingAs($this->user($role))->patchJson($this->url($endpoint, $record->id), [
            'status' => 'aprobado', 'auditor_comments' => 'No autorizado', 'role' => 'auditor_proyecto',
        ])->assertForbidden();

        $this->assertSame($originalStatus, $record->refresh()->status);
        $this->assertNull($record->auditor_comments);
        $this->assertNull($record->audited_by);
    }

    public static function invalidPayloads(): array
    {
        $cases = [];
        foreach (['daily-reports', 'nodes'] as $endpoint) {
            foreach ([
                [[], 'status'],
                [['status' => 'rechazado'], 'status'],
                [['status' => 'enviado'], 'status'],
                [['status' => ['aprobado']], 'status'],
                [['status' => 'aprobado', 'auditor_comments' => ['invalid']], 'auditor_comments'],
            ] as [$payload, $field]) {
                $cases[] = [$endpoint, $payload, $field];
            }
        }

        return $cases;
    }

    #[DataProvider('invalidPayloads')]
    public function test_invalid_input_does_not_change_the_record(string $endpoint, array $payload, string $field): void
    {
        $record = $this->record($endpoint);
        $before = $record->refresh()->getAttributes();
        $this->actingAs($this->user('auditor_proyecto'))->patchJson($this->url($endpoint, $record->id), $payload)
            ->assertUnprocessable()->assertJsonValidationErrors($field);
        $this->assertSame($before, $record->refresh()->getAttributes());
    }

    #[TestWith(['daily-reports'])]
    #[TestWith(['nodes'])]
    public function test_comments_are_preserved_when_omitted_and_can_be_cleared_explicitly(string $endpoint): void
    {
        $record = $this->record($endpoint);
        $record->update(['auditor_comments' => 'Observación anterior']);
        $this->actingAs($this->user('auditor_proyecto'))->patchJson($this->url($endpoint, $record->id), [
            'status' => 'con_observaciones',
        ])->assertOk()->assertJsonPath('data.auditor_comments', 'Observación anterior');

        $this->patchJson($this->url($endpoint, $record->id), [
            'status' => 'aprobado', 'auditor_comments' => null,
        ])->assertOk()->assertJsonPath('data.auditor_comments', null);
        $this->assertNull($record->refresh()->auditor_comments);
    }

    #[TestWith(['daily-reports'])]
    #[TestWith(['nodes'])]
    public function test_missing_records_return_404(string $endpoint): void
    {
        $this->actingAs($this->user('auditor_proyecto'))->patchJson($this->url($endpoint, 999999), ['status' => 'aprobado'])
            ->assertNotFound();
    }

    private function url(string $endpoint, int $id): string
    {
        return "/api/v1/{$endpoint}/{$id}/audit";
    }

    private function user(?string $role): User
    {
        $user = User::factory()->create();
        if ($role !== null) {
            $role = Role::firstOrCreate(['slug' => $role], ['name' => $role]);
            $user->roles()->attach($role);
        }

        return $user;
    }

    private function record(string $endpoint): Model
    {
        $author = $this->user('apoyo_tecnico');
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);
        $project = Project::create([
            'code' => 'SC-AUDIT-001', 'name' => 'Proyecto auditado', 'client_name' => 'Cliente', 'status_id' => $status->id,
        ]);

        return $endpoint === 'daily-reports'
            ? DailyReport::create([
                'project_id' => $project->id, 'reporter_id' => $author->id, 'report_date' => '2026-11-10',
                'work_hours' => 8, 'progress_increment' => 10, 'summary_activities' => 'Cableado', 'status' => 'enviado',
            ])
            : NodeVerification::create([
                'project_id' => $project->id, 'verified_by' => $author->id, 'node_label' => 'N-01',
                'cable_meters' => 10, 'status' => 'verificado', 'verified_at' => now(),
            ]);
    }
}
