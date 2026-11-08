<?php

namespace Tests\Feature;

use App\Jobs\SyncHubSpotDealsJob;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class HubSpotSyncEndpointTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_receives_401_without_queueing_a_job(): void
    {
        Queue::fake();

        $this->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertUnauthorized();

        Queue::assertNothingPushed();
    }

    #[TestWith(['project_manager'])]
    #[TestWith(['encargado_proyecto'])]
    #[TestWith(['lider_cuadrilla'])]
    #[TestWith(['apoyo_tecnico'])]
    #[TestWith(['almacen'])]
    public function test_other_roles_receive_403_without_queueing_a_job(string $slug): void
    {
        Queue::fake();
        $user = $this->userWithRole($slug);

        $this->actingAs($user)
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')
            ->assertForbidden();

        Queue::assertNothingPushed();
    }

    public function test_active_global_admin_queues_the_job_and_receives_200(): void
    {
        Queue::fake();
        $admin = $this->userWithRole('admin_global');

        $this->actingAs($admin)
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')
            ->assertOk()
            ->assertExactJson([
                'success' => true,
                'message' => 'Sincronización HubSpot encolada correctamente.',
            ]);

        Queue::assertPushed(SyncHubSpotDealsJob::class, 1);
        Queue::assertCount(1);
    }

    public function test_inactive_global_admin_receives_403_without_queueing_a_job(): void
    {
        Queue::fake();
        $admin = $this->userWithRole('admin_global');
        $admin->update(['is_active' => false]);

        $this->actingAs($admin)
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')
            ->assertForbidden();

        Queue::assertNothingPushed();
    }

    private function userWithRole(string $slug): User
    {
        $role = Role::create([
            'name' => str_replace('_', ' ', $slug),
            'slug' => $slug,
        ]);

        return User::factory()->create([
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }
}
