<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class PendingDocumentTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_receives_401_without_creating_a_requirement(): void
    {
        $project = $this->project();

        $this->postJson("/api/v1/projects/{$project->id}/pending-documents", [])
            ->assertUnauthorized();

        $this->assertDatabaseCount('pending_documents', 0);
    }

    public function test_creates_a_pending_requirement_with_server_controlled_project_status_and_author(): void
    {
        $project = $this->project();
        $author = $this->user();
        $responsible = $this->user();

        $response = $this->actingAs($author)
            ->postJson("/api/v1/projects/{$project->id}/pending-documents", [
                'title' => 'Entregar planos de instalación',
                'due_date' => '2027-01-15',
                'responsible_user_id' => $responsible->id,
                'created_by' => $responsible->id,
                'project_id' => 999999,
                'status' => 'entregado',
                'delivered_document_id' => 999999,
            ]);

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.project_id', $project->id)
            ->assertJsonPath('data.title', 'Entregar planos de instalación')
            ->assertJsonPath('data.due_date', '2027-01-15')
            ->assertJsonPath('data.responsible_user_id', $responsible->id)
            ->assertJsonPath('data.status', 'pendiente')
            ->assertJsonPath('data.created_by', $author->id);

        $this->assertDatabaseCount('pending_documents', 1);
        $this->assertDatabaseHas('pending_documents', [
            'id' => $response->json('data.id'),
            'project_id' => $project->id,
            'title' => 'Entregar planos de instalación',
            'due_date' => '2027-01-15',
            'responsible_user_id' => $responsible->id,
            'status' => 'pendiente',
            'created_by' => $author->id,
            'delivered_document_id' => null,
        ]);
    }

    public function test_required_fields_return_422_without_creating_a_requirement(): void
    {
        $project = $this->project();

        $this->actingAs($this->user())
            ->postJson("/api/v1/projects/{$project->id}/pending-documents", [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'due_date', 'responsible_user_id']);

        $this->assertDatabaseCount('pending_documents', 0);
    }

    #[TestWith(['title', ['invalid']])]
    #[TestWith(['title', ''])]
    #[TestWith(['due_date', 'not-a-date'])]
    #[TestWith(['due_date', '2027-02-30'])]
    #[TestWith(['responsible_user_id', 999999])]
    #[TestWith(['responsible_user_id', 'not-an-id'])]
    public function test_invalid_fields_return_422_without_creating_a_requirement(string $field, mixed $value): void
    {
        $project = $this->project();
        $user = $this->user();
        $payload = [
            'title' => 'Entregar planos',
            'due_date' => '2027-01-15',
            'responsible_user_id' => $user->id,
        ];
        $payload[$field] = $value;

        $this->actingAs($user)
            ->postJson("/api/v1/projects/{$project->id}/pending-documents", $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);

        $this->assertDatabaseCount('pending_documents', 0);
    }

    public function test_long_title_returns_422_without_creating_a_requirement(): void
    {
        $project = $this->project();
        $user = $this->user();

        $this->actingAs($user)
            ->postJson("/api/v1/projects/{$project->id}/pending-documents", [
                'title' => str_repeat('a', 256),
                'due_date' => '2027-01-15',
                'responsible_user_id' => $user->id,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('title');

        $this->assertDatabaseCount('pending_documents', 0);
    }

    public function test_missing_project_returns_404_without_creating_a_requirement(): void
    {
        $user = $this->user();

        $this->actingAs($user)->postJson('/api/v1/projects/999999/pending-documents', [
            'title' => 'Entregar planos',
            'due_date' => '2027-01-15',
            'responsible_user_id' => $user->id,
        ])->assertNotFound();

        $this->assertDatabaseCount('pending_documents', 0);
    }

    private function user(): User
    {
        $role = Role::firstOrCreate(['slug' => 'encargado_proyecto'], ['name' => 'Encargado de Proyecto']);

        return User::factory()->create(['role_id' => $role->id, 'is_active' => true]);
    }

    private function project(): Project
    {
        $status = ProjectStatus::create(['code' => 'FLOW-02', 'name' => 'Proyecto creado']);

        return Project::create([
            'code' => 'SC-PENDING-001',
            'name' => 'Proyecto de prueba',
            'client_name' => 'Cliente de prueba',
            'status_id' => $status->id,
        ]);
    }
}
