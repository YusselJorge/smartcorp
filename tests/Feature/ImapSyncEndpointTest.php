<?php

namespace Tests\Feature;

use App\Jobs\ProcessIMAPEmailsJob;
use App\Models\Role;
use App\Models\User;
use App\Services\Imap\Contracts\ImapMailboxClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Fakes\FakeImapMailboxClient;
use Tests\TestCase;

class ImapSyncEndpointTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_an_authenticated_global_admin_can_trigger_the_sync(): void
    {
        $mailbox = new FakeImapMailboxClient;
        $this->app->instance(ImapMailboxClient::class, $mailbox);
        Queue::fake();

        $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertUnauthorized();

        $regularUser = $this->userWithRole('project_manager');
        $this->actingAs($regularUser)
            ->postJson('/api/v1/integrations/imap/trigger-sync')
            ->assertForbidden();

        Queue::assertNothingPushed();

        $admin = $this->userWithRole('admin_global');
        $this->actingAs($admin)
            ->postJson('/api/v1/integrations/imap/trigger-sync')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message', 'Proceso de sincronización IMAP iniciado: tarea encolada para ejecución en segundo plano.');

        Queue::assertPushed(
            ProcessIMAPEmailsJob::class,
            fn (ProcessIMAPEmailsJob $job): bool => $job->connection === 'redis',
        );
        Queue::assertCount(1);
        $this->assertSame(0, $mailbox->readCalls);
    }

    public function test_inactive_global_admin_receives_403_without_queueing_a_job(): void
    {
        Queue::fake();
        $admin = $this->userWithRole('admin_global');
        $admin->update(['is_active' => false]);

        $this->actingAs($admin)
            ->postJson('/api/v1/integrations/imap/trigger-sync')
            ->assertForbidden();

        Queue::assertNothingPushed();
    }

    #[TestWith(['encargado_proyecto'])]
    #[TestWith(['lider_cuadrilla'])]
    #[TestWith(['apoyo_tecnico'])]
    #[TestWith(['almacen'])]
    public function test_other_roles_receive_403_without_queueing_a_job(string $slug): void
    {
        Queue::fake();
        $user = $this->userWithRole($slug);

        $this->actingAs($user)
            ->postJson('/api/v1/integrations/imap/trigger-sync')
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
