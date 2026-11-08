<?php

namespace Tests\Feature;

use App\Models\MaterialRequest;
use App\Models\Project;
use App\Models\ProjectStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class FinalOperationsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_list_project_material_requests_with_their_items(): void
    {
        $project = $this->project();
        $request = MaterialRequest::create(['project_id' => $project->id]);
        $item = $request->materialRequestItems()->create([
            'material_name' => 'Cable Cat6', 'quantity' => 150, 'unit' => 'metros',
        ]);
        MaterialRequest::create(['project_id' => $this->project('OTHER')->id]);

        $this->getJson("/api/v1/projects/{$project->id}/material-requests")
            ->assertOk()->assertJsonCount(1)
            ->assertJsonPath('0.id', $request->id)
            ->assertJsonPath('0.material_request_items.0.id', $item->id)
            ->assertJsonPath('0.material_request_items.0.quantity', '150.00');
    }

    #[TestWith(['surtido'])]
    #[TestWith(['rechazado'])]
    public function test_guest_can_update_only_the_material_request_status(string $status): void
    {
        $project = $this->project();
        $request = MaterialRequest::create(['project_id' => $project->id]);

        $this->patchJson("/api/v1/material-requests/{$request->id}/status", [
            'status' => $status, 'project_id' => 999999,
        ])->assertOk()->assertJsonPath('data.status', $status);

        $this->assertDatabaseHas('material_requests', [
            'id' => $request->id, 'project_id' => $project->id, 'status' => $status,
        ]);
    }

    #[TestWith([[]])]
    #[TestWith([['status' => 'pendiente']])]
    #[TestWith([['status' => ['surtido']]])]
    public function test_invalid_material_status_does_not_change_the_record(array $payload): void
    {
        $request = MaterialRequest::create(['project_id' => $this->project()->id]);

        $this->patchJson("/api/v1/material-requests/{$request->id}/status", $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('status');

        $this->assertDatabaseHas('material_requests', ['id' => $request->id, 'status' => 'pendiente']);
    }

    public function test_lists_are_empty_for_projects_without_records(): void
    {
        $project = $this->project();

        $this->getJson("/api/v1/projects/{$project->id}/material-requests")->assertOk()->assertExactJson([]);
        $this->getJson("/api/v1/projects/{$project->id}/pending-documents")->assertOk()->assertExactJson([]);
    }

    public function test_missing_records_return_404(): void
    {
        $this->getJson('/api/v1/projects/999999/material-requests')->assertNotFound();
        $this->patchJson('/api/v1/material-requests/999999/status', ['status' => 'surtido'])->assertNotFound();
        $this->patchJson('/api/v1/projects/999999/conformity', ['signature' => 'Firma de prueba'])->assertNotFound();
    }

    public function test_conformity_uses_the_flow_status_actual_id_and_logs_the_signature_fingerprint(): void
    {
        Log::spy();
        $project = $this->project();
        $status = ProjectStatus::create(['code' => 'FLOW-13', 'name' => 'Conformidad recibida']);
        $this->assertNotSame(13, $status->id);

        $this->patchJson("/api/v1/projects/{$project->id}/conformity", [
            'signature' => 'Firma de prueba', 'status_id' => 999999,
        ])->assertOk()->assertJsonPath('data.status_id', $status->id)
            ->assertJsonPath('data.status.name', 'Conformidad recibida');

        $this->assertDatabaseHas('projects', ['id' => $project->id, 'status_id' => $status->id]);
        Log::shouldHaveReceived('info')->once()->with(
            'Conformidad del cliente recibida.',
            \Mockery::on(fn (array $context) => $context['project_id'] === $project->id
                && $context['signature_sha256'] === hash('sha256', 'Firma de prueba')
                && ! array_key_exists('signature', $context))
        );
    }

    public function test_conformity_creates_the_missing_flow_status_once(): void
    {
        Log::spy();
        $project = $this->project();

        foreach (range(1, 2) as $attempt) {
            $this->patchJson("/api/v1/projects/{$project->id}/conformity", ['signature' => 'Firma de prueba'])
                ->assertOk()->assertJsonPath('data.status.code', 'FLOW-13');
        }

        $this->assertSame(1, ProjectStatus::where('code', 'FLOW-13')->count());
    }

    #[TestWith([[]])]
    #[TestWith([['signature' => '']])]
    #[TestWith([['signature' => ['invalid']]])]
    public function test_invalid_signature_does_not_change_the_project(array $payload): void
    {
        Log::spy();
        $project = $this->project();

        $this->patchJson("/api/v1/projects/{$project->id}/conformity", $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('signature');

        $this->assertDatabaseHas('projects', ['id' => $project->id, 'status_id' => $project->status_id]);
        Log::shouldNotHaveReceived('info');
    }

    private function project(string $code = 'FINAL-OPS'): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);

        return Project::create([
            'code' => $code, 'name' => 'Proyecto de pruebas', 'client_name' => 'Cliente', 'status_id' => $status->id,
        ]);
    }
}
