<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class HubSpotSyncEndpointTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['services.hubspot.token' => 'test-token']);
        Http::preventStrayRequests();
    }

    public function test_guest_cannot_trigger_sync(): void
    {
        $this->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertUnauthorized();

        $this->assertDatabaseCount('projects', 0);
        Http::assertNothingSent();
    }

    #[TestWith(['admin_global'])]
    #[TestWith(['project_manager'])]
    #[TestWith(['encargado_proyecto'])]
    public function test_authenticated_users_import_only_won_deals_by_internal_stage_id(string $slug): void
    {
        Http::fake([
            'api.hubapi.com/crm/v3/pipelines/deals' => Http::response($this->pipelines()),
            'api.hubapi.com/crm/v3/objects/deals*' => Http::response([
                'results' => [$this->deal('101'), $this->deal('102', 'open'), $this->deal('103', 'closedwon')],
            ]),
        ]);

        $this->actingAs($this->userWithRole($slug))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')
            ->assertOk()->assertJsonPath('success', true)->assertJsonPath('data.projects_created', 1);

        $this->assertDatabaseHas('projects', [
            'hubspot_id' => '101', 'code' => 'HS-101', 'name' => 'Instalación 101', 'source' => 'hubspot',
        ]);
        $this->assertDatabaseCount('projects', 1);
        $this->assertSame('FLOW-02', Project::sole()->status->code);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), '/objects/deals')
            && $request->hasHeader('Authorization', 'Bearer test-token')
            && $request['properties'] === 'dealname,hubspot_owner_id,dealstage,amount');
    }

    public function test_pagination_and_repeated_sync_do_not_duplicate_or_overwrite_projects(): void
    {
        Http::fake([
            'api.hubapi.com/crm/v3/pipelines/deals' => Http::response($this->pipelines()),
            'api.hubapi.com/crm/v3/objects/deals*' => fn (Request $request) => Http::response(
                isset($request['after'])
                    ? ['results' => [$this->deal('102')]]
                    : ['results' => [$this->deal('101')], 'paging' => ['next' => ['after' => 'page-2']]],
            ),
        ]);
        $this->actingAs($this->userWithRole('admin_global'));

        $this->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertOk()->assertJsonPath('data.projects_created', 2);
        Project::where('hubspot_id', '101')->update(['name' => 'Nombre editado']);
        $this->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertOk()->assertJsonPath('data.projects_created', 0);

        $this->assertDatabaseCount('projects', 2);
        $this->assertDatabaseHas('projects', ['hubspot_id' => '101', 'name' => 'Nombre editado']);
        $this->assertSame(1, ProjectStatus::where('code', 'FLOW-02')->count());
        Http::assertSent(fn (Request $request) => ($request['after'] ?? null) === 'page-2');
    }

    public function test_missing_token_returns_503_without_calling_hubspot(): void
    {
        config(['services.hubspot.token' => null]);

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertStatus(503)
            ->assertJsonPath('data.projects_created', 0);

        $this->assertDatabaseCount('projects', 0);
        Http::assertNothingSent();
    }

    public function test_missing_stage_is_reported_instead_of_importing_other_won_deals(): void
    {
        Http::fake(['api.hubapi.com/crm/v3/pipelines/deals' => Http::response(['results' => []])]);

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertUnprocessable()
            ->assertJsonPath('success', false)->assertJsonPath('data.projects_created', 0);

        $this->assertDatabaseCount('projects', 0);
        Http::assertSentCount(1);
    }

    #[TestWith([401])]
    #[TestWith([429])]
    #[TestWith([500])]
    public function test_remote_errors_return_502_without_creating_projects(int $status): void
    {
        Http::fake([
            'api.hubapi.com/crm/v3/pipelines/deals' => Http::response($this->pipelines()),
            'api.hubapi.com/crm/v3/objects/deals*' => Http::response(['message' => 'remote-detail'], $status),
        ]);

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertStatus(502)
            ->assertJsonPath('success', false)->assertDontSee('remote-detail');

        $this->assertDatabaseCount('projects', 0);
    }

    public function test_connection_failure_returns_502(): void
    {
        Http::fake(['api.hubapi.com/crm/v3/pipelines/deals' => Http::failedConnection()]);

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertStatus(502)
            ->assertJsonPath('data.projects_created', 0);

        $this->assertDatabaseCount('projects', 0);
    }

    public function test_malformed_success_response_is_not_reported_as_success(): void
    {
        Http::fake([
            'api.hubapi.com/crm/v3/pipelines/deals' => Http::response($this->pipelines()),
            'api.hubapi.com/crm/v3/objects/deals*' => Http::response(['unexpected' => []]),
        ]);

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertStatus(502)
            ->assertJsonPath('success', false);

        $this->assertDatabaseCount('projects', 0);
    }

    public function test_failure_on_a_later_page_reports_projects_already_created(): void
    {
        Http::fake([
            'api.hubapi.com/crm/v3/pipelines/deals' => Http::response($this->pipelines()),
            'api.hubapi.com/crm/v3/objects/deals*' => Http::sequence()
                ->push(['results' => [$this->deal('101')], 'paging' => ['next' => ['after' => 'page-2']]])
                ->push([], 500),
        ]);

        $this->actingAs($this->userWithRole('admin_global'))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertStatus(502)
            ->assertJsonPath('data.projects_created', 1);

        $this->assertDatabaseCount('projects', 1);
    }

    private function pipelines(): array
    {
        return ['results' => [['stages' => [
            ['id' => 'won-execution', 'label' => 'Ganado Ejecución'],
            ['id' => 'closedwon', 'label' => 'Otro ganado'],
        ]]]];
    }

    private function deal(string $id, string $stage = 'won-execution'): array
    {
        return ['id' => $id, 'properties' => ['dealname' => 'Instalación '.$id, 'dealstage' => $stage]];
    }

    #[TestWith(['lider_cuadrilla'])]
    #[TestWith(['apoyo_tecnico'])]
    #[TestWith(['almacen'])]
    public function test_field_and_warehouse_roles_cannot_trigger_integrations(string $slug): void
    {
        $this->actingAs($this->userWithRole($slug))
            ->postJson('/api/v1/integrations/hubspot/trigger-sync')->assertForbidden();
        $this->assertDatabaseCount('projects', 0);
    }

    private function userWithRole(string $slug): User
    {
        $role = Role::create(['name' => $slug, 'slug' => $slug]);

        return User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
    }
}
