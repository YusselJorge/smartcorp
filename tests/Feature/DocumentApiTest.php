<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class DocumentApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_receive_401_and_cannot_classify_documents(): void
    {
        $document = $this->document();

        $this->getJson('/api/v1/documents/unclassified')->assertUnauthorized();
        $this->patchJson("/api/v1/documents/{$document->id}/classify", [
            'classification' => 'tecnico_ingenieria',
        ])->assertUnauthorized();

        $this->assertDatabaseHas('documents', [
            'id' => $document->id,
            'classification' => 'no_clasificado',
            'classified_by' => null,
            'classified_at' => null,
        ]);
    }

    public function test_listing_returns_only_unclassified_documents_as_json(): void
    {
        $user = $this->encargado();
        $pending = $this->document();
        $this->document(['classification' => 'contratos_comercial']);

        $this->actingAs($user)->getJson('/api/v1/documents/unclassified')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', $pending->id)
            ->assertJsonPath('0.classification', 'no_clasificado');
    }

    public function test_listing_returns_an_empty_array_without_pending_documents(): void
    {
        $this->actingAs($this->encargado())->getJson('/api/v1/documents/unclassified')
            ->assertOk()
            ->assertExactJson([]);
    }

    #[TestWith(['tecnico_ingenieria'])]
    #[TestWith(['operativo_instalaciones'])]
    #[TestWith(['facturacion_finanzas'])]
    #[TestWith(['contratos_comercial'])]
    public function test_classification_saves_the_authenticated_user_and_server_time(string $classification): void
    {
        $this->travelTo(now()->startOfSecond());
        $user = $this->encargado();
        $document = $this->document();

        $project = Project::create([
            'code' => 'CLASSIFY', 'name' => 'Proyecto', 'client_name' => 'Cliente',
            'status_id' => ProjectStatus::create(['code' => '09', 'name' => 'Revisión'])->id,
        ]);
        $project->assignments()->create(['user_id' => $user->id, 'project_role' => 'encargado_proyecto', 'assigned_by' => $user->id, 'is_active' => true]);
        $this->actingAs($user)
            ->patchJson("/api/v1/documents/{$document->id}/classify", [
                'project_id' => $project->id,
                'classification' => $classification,
                'classified_by' => $user->id + 1000,
                'classified_at' => '2000-01-01 00:00:00',
                'file_path' => 'tampered.pdf',
            ])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.id', $document->id)
            ->assertJsonPath('data.classification', $classification)
            ->assertJsonPath('data.classified_by', $user->id)
            ->assertJsonPath('data.classified_at', now()->toJSON());

        $this->assertDatabaseHas('documents', [
            'id' => $document->id,
            'classification' => $classification,
            'classified_by' => $user->id,
            'classified_at' => now()->toDateTimeString(),
            'file_path' => $document->file_path,
        ]);
        $this->getJson('/api/v1/documents/unclassified')->assertExactJson([]);
    }

    #[TestWith([[]])]
    #[TestWith([['classification' => null]])]
    #[TestWith([['classification' => '']])]
    #[TestWith([['classification' => 'no_clasificado']])]
    #[TestWith([['classification' => 'invalida']])]
    #[TestWith([['classification' => ['tecnico_ingenieria']]])]
    public function test_invalid_classifications_return_422_without_changing_the_document(array $payload): void
    {
        $user = $this->encargado();
        $document = $this->document();

        $this->actingAs($user)
            ->patchJson("/api/v1/documents/{$document->id}/classify", $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('classification');

        $this->assertDatabaseHas('documents', [
            'id' => $document->id,
            'classification' => 'no_clasificado',
            'classified_by' => null,
            'classified_at' => null,
        ]);
    }

    public function test_missing_document_returns_404(): void
    {
        $this->actingAs($this->encargado())
            ->patchJson('/api/v1/documents/999999/classify', [
                'classification' => 'tecnico_ingenieria',
            ])
            ->assertNotFound();

        $this->assertDatabaseCount('documents', 0);
    }

    private function encargado(): User
    {
        $role = Role::create([
            'name' => 'Encargado de Proyecto',
            'slug' => 'encargado_proyecto',
        ]);

        return User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
    }

    private function document(array $attributes = []): Document
    {
        return Document::create(array_merge([
            'file_name' => 'plano.pdf',
            'file_path' => 'imap/plano.pdf',
            'file_size_bytes' => 1024,
            'mime_type' => 'application/pdf',
            'classification' => 'no_clasificado',
            'source' => 'imap_email',
        ], $attributes));
    }
}
