<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class HubSpotSyncEndpointTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::fake();
        Queue::fake();
    }

    public function test_guest_cannot_trigger_the_mock(): void
    {
        $this->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertUnauthorized();

        $this->assertDatabaseCount('projects', 0);
        Http::assertNothingSent();
        Queue::assertNothingPushed();
    }

    #[TestWith(['admin_global'])]
    #[TestWith(['project_manager'])]
    #[TestWith(['encargado_proyecto'])]
    #[TestWith(['lider_cuadrilla'])]
    #[TestWith(['apoyo_tecnico'])]
    #[TestWith(['almacen'])]
    public function test_authenticated_users_create_a_mock_project_without_external_services(string $slug): void
    {
        $status = ProjectStatus::create(['code' => 'FLOW-02', 'name' => 'Proyecto creado']);
        $response = $this->actingAs($this->userWithRole($slug))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')
            ->assertOk()->assertJsonPath('success', true)->assertJsonPath('simulated', true)
            ->assertJsonPath('data.client_name', 'Cliente Extraído HubSpot')
            ->assertJsonPath('data.status_id', $status->id);

        $this->assertStringStartsWith('HS-', $response->json('data.code'));
        $this->assertLessThanOrEqual(30, strlen($response->json('data.code')));
        $this->assertDatabaseHas('projects', [
            'id' => $response->json('data.id'), 'client_name' => 'Cliente Extraído HubSpot',
            'status_id' => $status->id, 'source' => 'hubspot_mock',
        ]);
        $this->assertDatabaseCount('projects', 1);
        Http::assertNothingSent();
        Queue::assertNothingPushed();
    }

    public function test_repeated_calls_create_distinct_projects_and_reuse_the_initial_status(): void
    {
        $this->actingAs($this->userWithRole('apoyo_tecnico'));

        $first = $this->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertOk();
        $second = $this->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertOk();

        $this->assertNotSame($first->json('data.code'), $second->json('data.code'));
        $this->assertNotSame($first->json('data.hubspot_id'), $second->json('data.hubspot_id'));
        $this->assertDatabaseCount('projects', 2);
        $this->assertSame(1, ProjectStatus::where('code', 'FLOW-02')->count());
        $this->assertSame(2, Project::where('source', 'hubspot_mock')->count());
        Http::assertNothingSent();
        Queue::assertNothingPushed();
    }

    private function userWithRole(string $slug): User
    {
        $role = Role::create(['name' => $slug, 'slug' => $slug]);

        return User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
    }
}
