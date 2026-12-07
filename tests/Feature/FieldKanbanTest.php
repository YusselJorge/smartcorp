<?php

namespace Tests\Feature;

use App\Models\MaterialRequestItem;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class FieldKanbanTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role): User
    {
        return User::factory()->hasAttached(
            Role::firstOrCreate(['slug' => $role], ['name' => $role]), [], 'roles'
        )->create(['is_active' => true]);
    }

    private function project(string $code = 'FIELD-01'): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => '05'], ['name' => 'En curso']);

        return Project::create(['code' => $code, 'name' => 'Obra', 'client_name' => 'Cliente', 'status_id' => $status->id]);
    }

    private function attach(Project $project, User $user, string $role = 'apoyo_tecnico', bool $active = true): void
    {
        $project->assignments()->create(['user_id' => $user->id, 'project_role' => $role,
            'assigned_by' => $user->id, 'assigned_at' => now(), 'is_active' => $active]);
    }

    private function materials(): array
    {
        return ['items' => [
            ['item_name' => 'Cable', 'part_number' => 'CAT6', 'quantity_requested' => 12.5, 'unit' => 'm'],
            ['item_name' => 'Conector', 'quantity_requested' => 4, 'unit' => 'pza'],
        ], 'status' => 'surtido', 'requester_id' => 999999, 'project_id' => 999999];
    }

    #[TestWith(['lider_cuadrilla', true, true])]
    #[TestWith(['apoyo_tecnico', false, false])]
    #[TestWith(['encargado_proyecto', true, true])]
    #[TestWith(['project_manager', true, false])]
    #[TestWith(['admin_global', true, true])]
    public function test_role_permissions_are_enforced_on_web_and_legacy_api(string $role, bool $canAssign, bool $canRequest): void
    {
        $user = $this->user($role);
        $project = $this->project();
        $this->attach($project, $user, $role);
        $crew = $this->user('apoyo_tecnico');
        $this->attach($project, $crew);
        $task = $project->tasks()->create(['title' => 'Instalar', 'status' => 'por_hacer']);
        $this->actingAs($user)->withoutVite()->get('/campo/kanban')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('KanbanBoard')
                ->where('permissions.can_assign_tasks', $canAssign)
                ->where('permissions.can_create_tasks', $canAssign)
                ->where('permissions.can_request_materials', $canRequest));
        $this->patchJson("/proyectos/{$project->id}/kanban/{$task->id}/asignar", ['assigned_to' => $crew->id])
            ->assertStatus($canAssign ? 200 : 403);
        $this->postJson("/api/v1/projects/{$project->id}/tasks", ['title' => 'Nueva', 'assigned_to' => $crew->id])
            ->assertStatus($canAssign ? 201 : 403);
        foreach (["/proyectos/{$project->id}/solicitudes-material", "/api/v1/projects/{$project->id}/material-requests"] as $url) {
            $this->postJson($url, $this->materials())->assertStatus($canRequest ? 201 : 403);
        }
        if ($canRequest) {
            $this->assertDatabaseHas('material_requests', ['project_id' => $project->id, 'requester_id' => $user->id, 'status' => 'solicitado']);
            $this->assertDatabaseHas('material_request_items', ['item_name' => 'Cable', 'quantity_requested' => 12.5, 'part_number' => 'CAT6']);
            $this->assertDatabaseCount('material_request_items', 4);
        } else {
            $this->assertDatabaseCount('material_requests', 0);
        }
    }

    public function test_field_scope_excludes_unassigned_and_inactive_projects_and_rejects_cross_project_tasks(): void
    {
        $leader = $this->user('lider_cuadrilla');
        $project = $this->project();
        $other = $this->project('OTHER');
        $this->attach($project, $leader, 'lider_cuadrilla');
        $this->attach($other, $leader, 'lider_cuadrilla', false);
        $task = $other->tasks()->create(['title' => 'Otra obra']);
        $this->actingAs($leader)->withoutVite()->get('/campo/kanban')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('projects', 1)->where('project.id', $project->id));
        $this->get("/campo/kanban?project_id={$other->id}")->assertForbidden();
        $this->get("/proyectos/{$other->id}/kanban")->assertForbidden();
        $this->getJson("/api/v1/projects/{$other->id}/tasks")->assertForbidden();
        $this->getJson("/api/v1/projects/{$other->id}/material-requests")->assertForbidden();
        $this->patchJson("/api/v1/tasks/{$task->id}/status", ['status' => 'terminado'])->assertForbidden();
        $this->postJson("/proyectos/{$other->id}/solicitudes-material", $this->materials())->assertForbidden();
        $this->patchJson("/proyectos/{$project->id}/kanban/{$task->id}/estado", ['status' => 'terminado'])->assertNotFound();
        $this->patchJson("/proyectos/{$project->id}/kanban/{$task->id}/asignar", ['assigned_to' => $leader->id])->assertNotFound();
    }

    public function test_support_can_only_advance_own_tasks_and_records_completion(): void
    {
        $user = $this->user('apoyo_tecnico');
        $project = $this->project();
        $this->attach($project, $user);
        $own = $project->tasks()->create(['title' => 'Propia', 'assigned_to' => $user->id, 'status' => 'por_hacer']);
        $other = $project->tasks()->create(['title' => 'Ajena', 'status' => 'por_hacer']);
        $this->actingAs($user);
        $this->patchJson("/api/v1/tasks/{$other->id}/status", ['status' => 'en_progreso'])->assertForbidden();
        $url = "/proyectos/{$project->id}/kanban/{$own->id}/estado";
        $this->patchJson($url, ['status' => 'terminado'])->assertUnprocessable();
        $this->patchJson($url, ['status' => 'en_progreso'])->assertOk();
        $this->patchJson($url, ['status' => 'por_hacer'])->assertUnprocessable();
        $this->patchJson($url, ['status' => 'terminado'])->assertOk();
        $completed = $own->fresh()->completed_at;
        $this->assertNotNull($completed);
        $this->travel(2)->minutes();
        $this->patchJson($url, ['status' => 'terminado'])->assertOk();
        $this->assertTrue($completed->equalTo($own->fresh()->completed_at));
    }

    public function test_board_uses_real_ordered_tasks_active_crew_and_project_materials(): void
    {
        $project = $this->project();
        $other = $this->project('OTHER');
        $active = $this->user('apoyo_tecnico');
        $inactive = $this->user('lider_cuadrilla');
        $inactive->update(['is_active' => false]);
        $this->attach($project, $active);
        $this->attach($project, $inactive, 'lider_cuadrilla');
        $this->attach($project, $this->user('apoyo_tecnico'), 'apoyo_tecnico', false);
        $low = $project->tasks()->create(['title' => 'Baja', 'priority' => 'baja']);
        $late = $project->tasks()->create(['title' => 'Alta sin fecha', 'priority' => 'alta']);
        $high = $project->tasks()->create(['title' => 'Alta con fecha', 'priority' => 'alta', 'due_date' => now(), 'assigned_to' => $active->id]);
        $urgent = $project->tasks()->create(['title' => 'Urgente', 'priority' => 'urgente']);
        $other->tasks()->create(['title' => 'No mostrar']);
        $material = $project->materialRequests()->create(['status' => 'surtido']);
        $material->items()->create(['item_name' => 'Cable', 'quantity_requested' => 1, 'unit' => 'm']);
        $other->materialRequests()->create();
        $this->actingAs($this->user('project_manager'))->withoutVite()->get("/proyectos/{$project->id}/kanban")
            ->assertOk()->assertInertia(fn (Assert $page) => $page->has('projects', 2)
            ->where('project.status.code', '05')->has('crewMembers', 1)->where('crewMembers.0.id', $active->id)
            ->where('tasks', fn ($tasks) => $tasks->pluck('id')->all() === [$urgent->id, $high->id, $late->id, $low->id])
            ->where('tasks.1.assignee.name', $active->name)
            ->has('materialRequests', 1)->where('materialRequests.0.items.0.item_name', 'Cable'));
    }

    public function test_assignment_rejects_noncrew_inactive_or_nonfield_users(): void
    {
        $project = $this->project();
        $task = $project->tasks()->create(['title' => 'Asignar']);
        $outside = $this->user('apoyo_tecnico');
        $inactive = $this->user('apoyo_tecnico');
        $inactive->update(['is_active' => false]);
        $manager = $this->user('project_manager');
        $this->attach($project, $inactive);
        $this->attach($project, $manager, 'project_manager');
        $this->actingAs($this->user('admin_global'));
        foreach ([$outside, $inactive, $manager] as $user) {
            $this->patchJson("/proyectos/{$project->id}/kanban/{$task->id}/asignar", ['assigned_to' => $user->id])
                ->assertUnprocessable()->assertJsonValidationErrors('assigned_to');
        }
        $this->assertNull($task->fresh()->assigned_to);
    }

    public function test_invalid_material_items_do_not_leave_partial_requests_and_server_failures_roll_back(): void
    {
        $project = $this->project();
        $this->actingAs($this->user('admin_global'));
        $payload = $this->materials();
        $payload['items'][1]['quantity_requested'] = 0;
        $url = "/proyectos/{$project->id}/solicitudes-material";
        $this->postJson($url, $payload)->assertUnprocessable()->assertJsonValidationErrors('items.1.quantity_requested');
        $this->assertDatabaseCount('material_requests', 0);
        $event = 'eloquent.creating: '.MaterialRequestItem::class;
        Event::listen($event, function (MaterialRequestItem $item) {
            if ($item->item_name === 'Conector') {
                throw new \RuntimeException('Test failure on second item');
            }
        });
        try {
            $this->postJson($url, $this->materials())->assertStatus(500);
        } finally {
            Event::forget($event);
        }
        $this->assertDatabaseCount('material_requests', 0);
        $this->assertDatabaseCount('material_request_items', 0);
    }

    public function test_guests_and_other_roles_cannot_access_the_board_and_empty_projects_render(): void
    {
        $project = $this->project();
        $task = $project->tasks()->create(['title' => 'Tarea']);
        $this->get('/campo/kanban')->assertRedirect('/login');
        $this->get("/proyectos/{$project->id}/kanban")->assertRedirect('/login');
        $this->patchJson("/proyectos/{$project->id}/kanban/{$task->id}/estado", ['status' => 'terminado'])->assertUnauthorized();
        $this->patchJson("/proyectos/{$project->id}/kanban/{$task->id}/asignar", ['assigned_to' => 1])->assertUnauthorized();
        $this->postJson("/proyectos/{$project->id}/solicitudes-material", $this->materials())->assertUnauthorized();
        $this->actingAs($this->user('vendedor'))->get('/campo/kanban')->assertForbidden();
        $this->actingAs($this->user('apoyo_tecnico'))->withoutVite()->get('/campo/kanban')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('project', null)->has('projects', 0)->has('tasks', 0));
    }

    public function test_web_writes_redirect_to_inertia_board(): void
    {
        $project = $this->project();
        $user = $this->user('lider_cuadrilla');
        $this->attach($project, $user, 'lider_cuadrilla');
        $task = $project->tasks()->create(['title' => 'Tarea']);
        $board = "/proyectos/{$project->id}/kanban";
        $this->actingAs($user)->patch($board."/{$task->id}/asignar", ['assigned_to' => $user->id])->assertStatus(303)->assertRedirect($board);
        $this->patch($board."/{$task->id}/estado", ['status' => 'en_progreso'])->assertStatus(303)->assertRedirect($board);
        $this->post("/proyectos/{$project->id}/solicitudes-material", $this->materials())->assertStatus(303)->assertRedirect($board);
    }

    public function test_migration_preserves_historical_requests_and_items(): void
    {
        $project = $this->project();
        $migration = require database_path('migrations/2026_12_07_020809_consolidate_field_material_requests.php');
        $migration->down();
        $id = DB::table('material_requests')->insertGetId(['project_id' => $project->id, 'status' => 'pendiente']);
        DB::table('material_request_items')->insert(['material_request_id' => $id,
            'material_name' => 'Cable histórico', 'quantity' => 12.25, 'unit' => 'm']);
        $migration->up();
        $this->assertDatabaseHas('material_requests', ['id' => $id, 'status' => 'solicitado', 'requester_id' => null]);
        $this->assertDatabaseHas('material_request_items', ['material_request_id' => $id,
            'item_name' => 'Cable histórico', 'quantity_requested' => 12.25, 'part_number' => null]);
        $migration->down();
        $this->assertDatabaseHas('material_request_items', ['material_request_id' => $id,
            'material_name' => 'Cable histórico', 'quantity' => 12.25]);
        $migration->up();
    }
}
