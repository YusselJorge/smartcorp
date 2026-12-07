<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use App\Services\Imap\Contracts\ImapMailboxClient;
use App\Services\Imap\Data\ImapAttachment;
use App\Services\Imap\Data\ImapMessage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\TestWith;
use RuntimeException;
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
        Storage::fake('local');
    }

    public function test_guest_cannot_trigger_sync(): void
    {
        $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertUnauthorized();

        $this->assertDatabaseCount('documents', 0);
        $this->assertSame(0, $this->mailbox->readCalls);
    }

    #[TestWith(['admin_global'])]
    #[TestWith(['encargado_proyecto'])]
    public function test_authenticated_users_import_real_attachment_contents_for_the_matching_project(string $slug): void
    {
        $project = $this->project();
        $this->mailbox->messages = [$this->message('Código: SC-IMAP-42')];

        $this->actingAs($this->userWithRole($slug))
            ->postJson('/api/v1/integrations/imap/trigger-sync')
            ->assertOk()->assertJsonPath('success', true)
            ->assertJsonPath('data.messages_processed', 1)->assertJsonPath('data.documents_created', 2);

        $this->assertDatabaseCount('documents', 2);
        $this->assertDatabaseCount('projects', 1);
        foreach (Document::all() as $document) {
            $this->assertSame($project->id, $document->project_id);
            $this->assertSame('no_clasificado', $document->classification);
            $this->assertSame('imap_email', $document->source);
            $this->assertSame('pdf-content', Storage::disk('local')->get($document->file_path));
            $this->assertSame(11, $document->file_size_bytes);
        }
        $this->assertSame([42], $this->mailbox->markedAsRead);
        $this->assertTrue($this->mailbox->closed);
    }

    public function test_project_manager_cannot_manage_the_imap_inbox(): void
    {
        $this->actingAs($this->userWithRole('project_manager'))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertForbidden();

        $this->assertDatabaseCount('documents', 0);
        $this->assertSame(0, $this->mailbox->readCalls);
    }

    #[TestWith(['SAP ID: SAP-42'])]
    #[TestWith(['HubSpot ID: 4242'])]
    public function test_external_references_resolve_the_existing_project(string $body): void
    {
        $project = $this->project();
        $this->mailbox->messages = [$this->message($body)];

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()
            ->assertJsonPath('data.messages_processed', 1)->assertJsonPath('data.projects_created', 0);

        $this->assertSame([$project->id], Document::query()->distinct()->pluck('project_id')->all());
        $this->assertDatabaseCount('projects', 1);
    }

    public function test_unknown_project_leaves_mail_unread_and_does_not_create_documents(): void
    {
        $this->project();
        $this->mailbox->messages = [$this->message('Código: INEXISTENTE')];

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()
            ->assertJsonPath('success', false)->assertJsonPath('data.messages_processed', 0)
            ->assertJsonPath('data.failures.0.uid', 42);

        $this->assertDatabaseCount('documents', 0);
        $this->assertDatabaseCount('projects', 1);
        $this->assertSame([], $this->mailbox->markedAsRead);
        $this->assertTrue($this->mailbox->closed);
    }

    public function test_conflicting_project_references_are_not_assigned_arbitrarily(): void
    {
        $project = $this->project();
        Project::create([
            'code' => 'SC-OTHER', 'name' => 'Otro proyecto', 'client_name' => 'Otro cliente',
            'hubspot_id' => 'other', 'status_id' => $project->status_id,
        ]);
        $this->mailbox->messages = [$this->message("Código: SC-IMAP-42\nHubSpot ID: other")];

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()
            ->assertJsonPath('success', false)->assertJsonPath('data.documents_created', 0);

        $this->assertDatabaseCount('documents', 0);
        $this->assertSame([], $this->mailbox->markedAsRead);
    }

    public function test_repeated_mail_does_not_duplicate_documents(): void
    {
        $this->project();
        $this->mailbox->messages = [$this->message('Código: SC-IMAP-42')];
        $this->actingAs($this->userWithRole('admin_global'));

        $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()->assertJsonPath('data.documents_created', 2);
        $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()->assertJsonPath('data.documents_created', 0);

        $this->assertDatabaseCount('documents', 2);
        $this->assertCount(2, Storage::disk('local')->allFiles());
    }

    public function test_empty_inbox_returns_zero_counts(): void
    {
        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()
            ->assertJsonPath('success', true)->assertJsonPath('data.messages_processed', 0)
            ->assertJsonPath('data.documents_created', 0);

        $this->assertDatabaseCount('documents', 0);
        $this->assertTrue($this->mailbox->closed);
    }

    public function test_attachment_failure_rolls_back_records_and_files_and_leaves_mail_unread(): void
    {
        $this->project();
        config(['imap.max_attachment_bytes' => 12]);
        $this->mailbox->messages = [$this->message('Código: SC-IMAP-42', 'oversized-pdf-content')];

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()
            ->assertJsonPath('success', false)->assertJsonPath('data.documents_created', 0);

        $this->assertDatabaseCount('documents', 0);
        $this->assertSame([], Storage::disk('local')->allFiles());
        $this->assertSame([], $this->mailbox->markedAsRead);
    }

    public function test_connection_failure_returns_502_and_closes_mailbox_without_exposing_details(): void
    {
        $this->mock(ImapMailboxClient::class, function ($mock): void {
            $mock->shouldReceive('unreadMessages')->once()->andThrow(new RuntimeException('secret-server-detail'));
            $mock->shouldReceive('close')->once();
        });

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertStatus(502)
            ->assertJsonPath('success', false)->assertDontSee('secret-server-detail');

        $this->assertDatabaseCount('documents', 0);
    }

    public function test_read_flag_failure_reports_saved_documents_and_allows_safe_retry(): void
    {
        $this->project();
        $message = $this->message('Código: SC-IMAP-42');
        $this->mock(ImapMailboxClient::class, function ($mock) use ($message): void {
            $mock->shouldReceive('unreadMessages')->once()->andReturn([$message]);
            $mock->shouldReceive('markAsRead')->with(42)->once()->andThrow(new RuntimeException('Flag failed'));
            $mock->shouldReceive('close')->once();
        });
        $this->actingAs($this->userWithRole('admin_global'));

        $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()
            ->assertJsonPath('success', false)->assertJsonPath('data.messages_processed', 0)
            ->assertJsonPath('data.documents_created', 2);

        $this->mailbox->messages = [$message];
        $this->app->instance(ImapMailboxClient::class, $this->mailbox);
        $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertOk()
            ->assertJsonPath('success', true)->assertJsonPath('data.documents_created', 0);
        $this->assertDatabaseCount('documents', 2);
    }

    private function message(string $body, string $secondAttachment = 'pdf-content'): ImapMessage
    {
        return new ImapMessage(
            uid: 42, messageId: 'mail-42@example.test', subject: 'Documentación de proyecto',
            body: $body, fromEmail: 'sap@example.test', fromName: 'SAP',
            attachments: [
                new ImapAttachment('2', '../../Documento.pdf', 'application/pdf', 'pdf-content'),
                new ImapAttachment('3', 'Otro.pdf', 'application/pdf', $secondAttachment),
            ],
        );
    }

    private function project(): Project
    {
        $status = ProjectStatus::create(['code' => 'FLOW-02', 'name' => 'Proyecto creado']);

        return Project::create([
            'code' => 'SC-IMAP-42', 'sap_id' => 'SAP-42', 'hubspot_id' => '4242',
            'name' => 'Proyecto de prueba', 'client_name' => 'Cliente de prueba', 'status_id' => $status->id,
        ]);
    }

    #[TestWith(['lider_cuadrilla'])]
    #[TestWith(['apoyo_tecnico'])]
    #[TestWith(['almacen'])]
    public function test_field_and_warehouse_roles_cannot_trigger_integrations(string $slug): void
    {
        $this->actingAs($this->userWithRole($slug))
            ->postJson('/api/v1/integrations/imap/trigger-sync')->assertForbidden();
        $this->assertDatabaseCount('projects', 0);
    }

    private function userWithRole(string $slug): User
    {
        $role = Role::create(['name' => $slug, 'slug' => $slug]);

        return User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
    }
}
