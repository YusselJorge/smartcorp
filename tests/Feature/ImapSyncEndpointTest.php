<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use App\Services\Imap\Contracts\ImapMailboxClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Fakes\FakeImapMailboxClient;
use Tests\TestCase;

class ImapSyncEndpointTest extends TestCase
{
    use RefreshDatabase;

    private FakeImapMailboxClient $mailbox;

    protected function setUp(): void
    {
        parent::setUp();

        $this->mailbox = new FakeImapMailboxClient;
        $this->app->instance(ImapMailboxClient::class, $this->mailbox);
        Http::fake();
        Queue::fake();
    }

    public function test_guest_cannot_trigger_the_mock(): void
    {
        $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertUnauthorized();

        $this->assertDatabaseCount('documents', 0);
        Queue::assertNothingPushed();
    }

    #[TestWith(['admin_global'])]
    #[TestWith(['project_manager'])]
    #[TestWith(['encargado_proyecto'])]
    #[TestWith(['lider_cuadrilla'])]
    #[TestWith(['apoyo_tecnico'])]
    #[TestWith(['almacen'])]
    public function test_authenticated_users_create_an_unclassified_document_for_project_one(string $slug): void
    {
        $this->project(1);

        $response = $this->actingAs($this->userWithRole($slug))
            ->postJson('/api/v1/integrations/imap/trigger-sync')
            ->assertOk()->assertJsonPath('success', true)->assertJsonPath('simulated', true)
            ->assertJsonPath('data.project_id', 1)->assertJsonPath('data.classification', 'no_clasificado');

        $this->assertDatabaseHas('documents', [
            'id' => $response->json('data.id'), 'project_id' => 1,
            'classification' => 'no_clasificado', 'source' => 'sap_email_mock',
            'file_size_bytes' => 0, 'classified_by' => null, 'classified_at' => null,
        ]);
        $this->assertDatabaseCount('documents', 1);
        $this->assertSame(0, $this->mailbox->readCalls);
        Http::assertNothingSent();
        Queue::assertNothingPushed();
    }

    public function test_missing_project_one_returns_404_even_when_other_projects_exist(): void
    {
        $this->project(2);

        $this->actingAs($this->userWithRole('apoyo_tecnico'))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertNotFound();

        $this->assertDatabaseCount('documents', 0);
        $this->assertDatabaseCount('projects', 1);
        $this->assertSame(0, $this->mailbox->readCalls);
        Queue::assertNothingPushed();
    }

    public function test_repeated_calls_create_distinct_mock_documents(): void
    {
        $this->project(1);
        $this->actingAs($this->userWithRole('apoyo_tecnico'));

        $first = $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk();
        $second = $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk();

        $this->assertNotSame($first->json('data.external_id'), $second->json('data.external_id'));
        $this->assertDatabaseCount('documents', 2);
        $this->assertSame(0, $this->mailbox->readCalls);
        Http::assertNothingSent();
        Queue::assertNothingPushed();
    }

    private function project(int $id): Project
    {
        $status = ProjectStatus::create(['code' => 'FLOW-02', 'name' => 'Proyecto creado']);
        $project = new Project([
            'code' => 'IMAP-MOCK-'.$id, 'name' => 'Proyecto de prueba',
            'client_name' => 'Cliente de prueba', 'status_id' => $status->id,
        ]);
        $project->id = $id;
        $project->save();

        return $project;
    }

    private function userWithRole(string $slug): User
    {
        $role = Role::create(['name' => $slug, 'slug' => $slug]);

        return User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
    }
}
