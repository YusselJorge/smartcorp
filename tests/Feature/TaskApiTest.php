<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class TaskApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_task_endpoints_reject_guests_without_changing_tasks(): void
    {
        $project = $this->project();
        $task = $project->tasks()->create(['title' => 'Preparar materiales', 'status' => 'por_hacer']);

        $this->getJson("/api/v1/projects/{$project->id}/tasks")->assertUnauthorized();
        $this->postJson("/api/v1/projects/{$project->id}/tasks", [])->assertUnauthorized();
        $this->patchJson("/api/v1/tasks/{$task->id}/status", ['status' => 'terminado'])
            ->assertUnauthorized();

        $this->assertDatabaseCount('tasks', 1);
        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'status' => 'por_hacer']);
    }

    public function test_index_returns_all_and_only_the_requested_projects_tasks(): void
    {
        $project = $this->project();
        $otherProject = $this->project('SC-TASK-002');
        $user = $this->user();
        $tasks = collect(['por_hacer', 'en_progreso', 'terminado'])->map(
            fn (string $status) => $project->tasks()->create([
                'title' => "Tarea {$status}",
                'status' => $status,
                'assigned_to' => $user->id,
            ]),
        );
        $otherTask = $otherProject->tasks()->create(['title' => 'Otro proyecto']);

        $response = $this->actingAs($user)->getJson("/api/v1/projects/{$project->id}/tasks");

        $response->assertOk()->assertJsonCount(3)
            ->assertJsonPath('0.assignee.id', $user->id)
            ->assertJsonPath('0.assignee.name', $user->name)
            ->assertJsonMissing(['title' => 'Otro proyecto']);
        $this->assertEqualsCanonicalizing($tasks->pluck('id')->all(), array_column($response->json(), 'id'));
    }

    public function test_index_returns_an_empty_array_for_a_project_without_tasks(): void
    {
        $project = $this->project();

        $this->actingAs($this->user())->getJson("/api/v1/projects/{$project->id}/tasks")
            ->assertOk()->assertExactJson([]);
    }

    public function test_store_creates_a_task_with_server_controlled_status_project_and_author(): void
    {
        $project = $this->project();
        $author = $this->user();
        $assignee = $this->crewMember($project);

        $response = $this->actingAs($author)->postJson("/api/v1/projects/{$project->id}/tasks", [
            'title' => 'Instalar cableado',
            'description' => 'Instalar cableado del primer piso.',
            'assigned_to' => $assignee->id,
            'project_id' => 999999,
            'created_by' => $assignee->id,
            'status' => 'terminado',
            'completed_at' => '2027-01-01 00:00:00',
        ]);

        $response->assertCreated()->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'por_hacer')
            ->assertJsonPath('data.project_id', $project->id)
            ->assertJsonPath('data.created_by', $author->id)
            ->assertJsonPath('data.assignee.id', $assignee->id);
        $this->assertDatabaseCount('tasks', 1);
        $this->assertDatabaseHas('tasks', [
            'id' => $response->json('data.id'),
            'project_id' => $project->id,
            'title' => 'Instalar cableado',
            'description' => 'Instalar cableado del primer piso.',
            'assigned_to' => $assignee->id,
            'created_by' => $author->id,
            'status' => 'por_hacer',
            'completed_at' => null,
        ]);
    }

    public function test_description_is_optional(): void
    {
        $project = $this->project();
        $user = $this->user();
        $assignee = $this->crewMember($project);

        $response = $this->actingAs($user)->postJson("/api/v1/projects/{$project->id}/tasks", [
            'title' => 'Preparar materiales',
            'assigned_to' => $assignee->id,
        ])->assertCreated()->assertJsonPath('data.description', null);

        $this->assertDatabaseHas('tasks', ['id' => $response->json('data.id'), 'description' => null]);
    }

    public function test_store_requires_title_and_assignee(): void
    {
        $project = $this->project();

        $this->actingAs($this->user())->postJson("/api/v1/projects/{$project->id}/tasks", [])
            ->assertUnprocessable()->assertJsonValidationErrors(['title', 'assigned_to']);

        $this->assertDatabaseCount('tasks', 0);
    }

    #[TestWith(['title', ['invalid']])]
    #[TestWith(['title', ''])]
    #[TestWith(['description', ['invalid']])]
    #[TestWith(['assigned_to', 999999])]
    #[TestWith(['assigned_to', 'invalid'])]
    public function test_invalid_task_fields_return_422_without_creating_tasks(string $field, mixed $value): void
    {
        $project = $this->project();
        $user = $this->user();
        $payload = ['title' => 'Preparar materiales', 'assigned_to' => $user->id];
        $payload[$field] = $value;

        $this->actingAs($user)->postJson("/api/v1/projects/{$project->id}/tasks", $payload)
            ->assertUnprocessable()->assertJsonValidationErrors($field);

        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_title_longer_than_255_characters_returns_422(): void
    {
        $project = $this->project();
        $user = $this->user();

        $this->actingAs($user)->postJson("/api/v1/projects/{$project->id}/tasks", [
            'title' => str_repeat('a', 256),
            'assigned_to' => $user->id,
        ])->assertUnprocessable()->assertJsonValidationErrors('title');

        $this->assertDatabaseCount('tasks', 0);
    }

    #[TestWith(['por_hacer'])]
    #[TestWith(['en_progreso'])]
    #[TestWith(['terminado'])]
    public function test_update_status_accepts_each_allowed_status_and_only_changes_status(string $status): void
    {
        $project = $this->project();
        $task = $project->tasks()->create(['title' => 'Preparar materiales', 'status' => 'en_progreso']);

        $this->actingAs($this->user())->patchJson("/api/v1/tasks/{$task->id}/status", [
            'status' => $status,
            'title' => 'Cambio no permitido',
            'project_id' => 999999,
        ])->assertOk()->assertJsonPath('data.status', $status);

        $this->assertDatabaseHas('tasks', [
            'id' => $task->id,
            'status' => $status,
            'title' => 'Preparar materiales',
            'project_id' => $project->id,
        ]);
    }

    #[TestWith([[]])]
    #[TestWith([['status' => null]])]
    #[TestWith([['status' => '']])]
    #[TestWith([['status' => 'cancelado']])]
    #[TestWith([['status' => 'TERMINADO']])]
    #[TestWith([['status' => ['terminado']]])]
    public function test_invalid_status_returns_422_without_changing_the_task(array $payload): void
    {
        $project = $this->project();
        $task = $project->tasks()->create(['title' => 'Preparar materiales', 'status' => 'por_hacer']);

        $this->actingAs($this->user())->patchJson("/api/v1/tasks/{$task->id}/status", $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('status');

        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'status' => 'por_hacer']);
    }

    public function test_missing_project_returns_404_for_listing_and_creation(): void
    {
        $user = $this->user();

        $this->actingAs($user)->getJson('/api/v1/projects/999999/tasks')->assertNotFound();
        $this->postJson('/api/v1/projects/999999/tasks', [
            'title' => 'Preparar materiales',
            'assigned_to' => $user->id,
        ])->assertNotFound();

        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_missing_task_returns_404_for_status_update(): void
    {
        $this->actingAs($this->user())->patchJson('/api/v1/tasks/999999/status', ['status' => 'terminado'])
            ->assertNotFound();

        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_inertia_status_change_redirects_to_the_board_with_persisted_tasks(): void
    {
        config(['sanctum.stateful' => ['localhost']]);
        $project = $this->project();
        $task = $project->tasks()->create(['title' => 'Preparar materiales', 'status' => 'por_hacer']);
        $boardUrl = "/proyectos/{$project->id}/kanban";

        $this->actingAs($this->user())
            ->withHeaders([
                'X-Inertia' => 'true',
                'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(Request::create($boardUrl)),
                'Origin' => 'http://localhost',
            ])
            ->patch("/api/v1/tasks/{$task->id}/status", ['status' => 'en_progreso'])
            ->assertStatus(303)
            ->assertRedirect($boardUrl);

        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'status' => 'en_progreso']);
        $this->withCookie(config('session.cookie'), session()->getId())
            ->get($boardUrl)->assertOk()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'KanbanBoard')
            ->assertJsonPath('props.tasks.0.id', $task->id)
            ->assertJsonPath('props.tasks.0.status', 'en_progreso');
    }

    public function test_inertia_validation_errors_return_to_the_board_without_changing_status(): void
    {
        config(['sanctum.stateful' => ['localhost']]);
        $project = $this->project();
        $task = $project->tasks()->create(['title' => 'Preparar materiales', 'status' => 'por_hacer']);
        $boardUrl = "/proyectos/{$project->id}/kanban";

        $this->actingAs($this->user())
            ->withHeaders([
                'X-Inertia' => 'true',
                'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(Request::create($boardUrl)),
                'Origin' => 'http://localhost',
            ])
            ->patch("/api/v1/tasks/{$task->id}/status", ['status' => 'cancelado'])
            ->assertStatus(303)
            ->assertRedirect($boardUrl)
            ->assertSessionHasErrors('status');

        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'status' => 'por_hacer']);
        $this->withCookie(config('session.cookie'), session()->getId())
            ->get($boardUrl)->assertOk()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'KanbanBoard')
            ->assertJsonStructure(['props' => ['errors' => ['status']]])
            ->assertJsonPath('props.tasks.0.status', 'por_hacer');
    }

    private function crewMember(Project $project): User
    {
        $role = Role::firstOrCreate(['slug' => 'apoyo_tecnico'], ['name' => 'Apoyo técnico']);
        $user = User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
        $project->assignments()->create(['user_id' => $user->id, 'assigned_by' => $user->id,
            'project_role' => 'apoyo_tecnico', 'is_active' => true]);

        return $user;
    }

    private function user(): User
    {
        $role = Role::firstOrCreate(['slug' => 'encargado_proyecto'], ['name' => 'Encargado de Proyecto']);

        $user = User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
        foreach (Project::all() as $project) {
            $project->assignments()->create(['user_id' => $user->id, 'project_role' => 'encargado_proyecto', 'assigned_by' => $user->id, 'is_active' => true]);
        }

        return $user;
    }

    private function project(string $code = 'SC-TASK-001'): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);

        return Project::create([
            'code' => $code,
            'name' => 'Proyecto Kanban',
            'client_name' => 'Cliente de prueba',
            'status_id' => $status->id,
        ]);
    }
}
