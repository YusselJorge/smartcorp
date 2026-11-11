<?php

namespace Tests\Feature;

use App\Models\NodeVerification;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\TestWith;
use RuntimeException;
use Tests\TestCase;

class NodeVerificationApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

    public function test_endpoints_return_401_for_guests(): void
    {
        $project = $this->project();

        $this->getJson("/api/v1/projects/{$project->id}/nodes")->assertUnauthorized();
        $this->postJson("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => 'N-01', 'cable_meters' => 15,
        ])->assertUnauthorized();

        $this->assertDatabaseCount('node_verifications', 0);
    }

    public function test_store_assigns_project_verifier_and_verification_time_on_the_server(): void
    {
        $this->freezeTime();
        $project = $this->project();
        $user = $this->user();
        $otherUser = $this->user();

        $response = $this->actingAs($user)->postJson("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => 'N-01', 'cable_meters' => '12.75',
            'project_id' => 999999, 'verified_by' => $otherUser->id,
            'status' => 'rechazado', 'verified_at' => '2000-01-01 00:00:00',
            'evidence' => UploadedFile::fake()->image('evidencia.jpg'),
        ]);

        $response->assertCreated()->assertJsonPath('success', true)
            ->assertJsonPath('data.project_id', $project->id)
            ->assertJsonPath('data.verified_by', $user->id)
            ->assertJsonPath('data.cable_meters', '12.75')
            ->assertJsonPath('data.verifier.name', $user->name);
        $this->assertDatabaseHas('node_verifications', [
            'id' => $response->json('data.id'), 'project_id' => $project->id,
            'verified_by' => $user->id, 'node_label' => 'N-01', 'cable_meters' => 12.75,
            'photo_evidence_path' => $response->json('data.photo_evidence_path'), 'status' => 'verificado',
            'verified_at' => now()->toDateTimeString(),
        ]);
    }

    public function test_store_returns_json_even_with_an_inertia_header(): void
    {
        config(['sanctum.stateful' => ['localhost']]);
        $project = $this->project();
        $user = $this->user();

        $this->actingAs($user)->from('/dashboard')
            ->withHeaders(['X-Inertia' => 'true', 'Origin' => 'http://localhost'])
            ->post("/api/v1/projects/{$project->id}/nodes", [
                'node_label' => 'N-INERTIA', 'cable_meters' => 15,
                'evidence' => UploadedFile::fake()->image('evidencia.jpg'),
            ])
            ->assertCreated()
            ->assertJsonPath('data.node_label', 'N-INERTIA');

        $this->assertDatabaseHas('node_verifications', [
            'project_id' => $project->id, 'verified_by' => $user->id,
            'node_label' => 'N-INERTIA', 'cable_meters' => 15,
        ]);
    }

    public function test_store_saves_an_image_using_the_legacy_photo_field(): void
    {
        Storage::fake('public');
        $project = $this->project();

        $response = $this->actingAs($this->user())->post("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => 'N-02', 'cable_meters' => '0',
            'photo' => UploadedFile::fake()->image('evidencia.jpg'),
        ], ['Accept' => 'application/json']);

        $response->assertCreated();
        $path = $response->json('data.photo_evidence_path');
        $this->assertStringStartsWith('evidences/'.$project->id.'/', $path);
        Storage::disk('public')->assertExists($path);
        $this->assertDatabaseHas('node_verifications', [
            'id' => $response->json('data.id'), 'photo_evidence_path' => $path, 'cable_meters' => 0,
        ]);
    }

    public function test_index_only_returns_nodes_from_the_requested_project(): void
    {
        $project = $this->project();
        $otherProject = $this->project('SC-NODE-002');
        $user = $this->user();
        $attributes = ['node_label' => 'N-01', 'cable_meters' => 10, 'verified_by' => $user->id, 'verified_at' => now()];
        $node = $project->nodeVerifications()->create($attributes);
        $otherProject->nodeVerifications()->create($attributes);

        $this->actingAs($user)->getJson("/api/v1/projects/{$project->id}/nodes")
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', $node->id)
            ->assertJsonPath('0.verifier.id', $user->id);
    }

    public function test_index_returns_an_empty_array_without_nodes(): void
    {
        $project = $this->project();

        $this->actingAs($this->user())->getJson("/api/v1/projects/{$project->id}/nodes")
            ->assertOk()->assertExactJson([]);
    }

    public function test_missing_projects_return_404(): void
    {
        Storage::fake('public');
        $this->actingAs($this->user())->getJson('/api/v1/projects/999999/nodes')->assertNotFound();
        $this->postJson('/api/v1/projects/999999/nodes', [
            'node_label' => 'N-01', 'cable_meters' => 10,
            'photo' => UploadedFile::fake()->image('evidencia.jpg'),
        ])->assertNotFound();

        $this->assertDatabaseCount('node_verifications', 0);
        Storage::disk('public')->assertDirectoryEmpty('/');
    }

    public function test_missing_fields_return_422(): void
    {
        $project = $this->project();

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/nodes", [])
            ->assertUnprocessable()->assertJsonValidationErrors(['node_label', 'cable_meters', 'evidence']);

        $this->assertDatabaseCount('node_verifications', 0);
    }

    #[TestWith(['node_label', ['invalid']])]
    #[TestWith(['node_label', ''])]
    #[TestWith(['cable_meters', 'invalid'])]
    #[TestWith(['cable_meters', -100000000])]
    #[TestWith(['cable_meters', 100000000])]
    #[TestWith(['photo', ['invalid']])]
    public function test_invalid_fields_return_422(string $field, mixed $value): void
    {
        $project = $this->project();
        $payload = ['node_label' => 'N-01', 'cable_meters' => 10];
        $payload[$field] = $value;

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/nodes", $payload)
            ->assertUnprocessable()->assertJsonValidationErrors($field);

        $this->assertDatabaseCount('node_verifications', 0);
    }

    public function test_long_labels_return_422_before_saving_an_image(): void
    {
        Storage::fake('public');
        $project = $this->project();

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => str_repeat('a', 256), 'cable_meters' => 10,
            'photo' => UploadedFile::fake()->image('evidencia.jpg'),
        ])->assertUnprocessable()->assertJsonValidationErrors('node_label');

        $this->assertDatabaseCount('node_verifications', 0);
        Storage::disk('public')->assertDirectoryEmpty('/');
    }

    #[TestWith([false])]
    #[TestWith([true])]
    public function test_unsupported_files_and_files_over_75_megabytes_return_422(bool $oversized): void
    {
        Storage::fake('public');
        $project = $this->project();
        $file = $oversized
            ? UploadedFile::fake()->image('large.jpg')->size(76801)
            : UploadedFile::fake()->create('document.pdf', 10, 'application/pdf');

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => 'N-01', 'cable_meters' => 10, 'photo' => $file,
        ])->assertUnprocessable()->assertJsonValidationErrors('photo');

        $this->assertDatabaseCount('node_verifications', 0);
        Storage::disk('public')->assertDirectoryEmpty('/');
    }

    public function test_storage_failure_returns_500_without_creating_a_node(): void
    {
        $project = $this->project();
        Storage::shouldReceive('disk')->with('public')->once()->andReturnSelf();
        Storage::shouldReceive('putFileAs')->once()->andReturn(false);

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => 'N-01', 'cable_meters' => 10,
            'photo' => UploadedFile::fake()->image('evidencia.jpg'),
        ])->assertInternalServerError();

        $this->assertDatabaseCount('node_verifications', 0);
    }

    public function test_uploaded_image_is_removed_when_the_record_cannot_be_saved(): void
    {
        Storage::fake('public');
        Exceptions::fake();
        $project = $this->project();
        NodeVerification::creating(function (): void {
            throw new RuntimeException('Cannot save node.');
        });

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/nodes", [
            'node_label' => 'N-01', 'cable_meters' => 10,
            'photo' => UploadedFile::fake()->image('evidencia.jpg'),
        ])->assertInternalServerError();

        $this->assertDatabaseCount('node_verifications', 0);
        Storage::disk('public')->assertDirectoryEmpty('/');
        Exceptions::assertReported(RuntimeException::class);
    }

    private function user(): User
    {
        $role = Role::firstOrCreate(['slug' => 'apoyo_tecnico'], ['name' => 'Apoyo Técnico']);

        return User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
    }

    private function project(string $code = 'SC-NODE-001'): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);

        return Project::create([
            'code' => $code, 'name' => 'Verificación de nodos', 'client_name' => 'Cliente de prueba', 'status_id' => $status->id,
        ]);
    }
}
