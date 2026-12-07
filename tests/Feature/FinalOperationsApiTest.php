<?php

namespace Tests\Feature;

use App\Models\MaterialRequest;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class FinalOperationsApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $role = Role::firstOrCreate(['slug' => 'admin_global'], ['name' => 'Administrador']);
        $this->actingAs(User::factory()->hasAttached($role, [], 'roles')->create());
    }

    public function test_authenticated_user_can_list_project_material_requests_with_their_items(): void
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
    public function test_authenticated_user_can_update_only_the_material_request_status(string $status): void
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

        $this->assertDatabaseHas('material_requests', ['id' => $request->id, 'status' => 'solicitado']);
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
    }

    private function project(string $code = 'FINAL-OPS'): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);

        return Project::create([
            'code' => $code, 'name' => 'Proyecto de pruebas', 'client_name' => 'Cliente', 'status_id' => $status->id,
        ]);
    }
}
