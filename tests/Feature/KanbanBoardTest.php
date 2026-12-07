<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class KanbanBoardTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_board_receives_project_tasks_and_allows_valid_status_updates(): void
    {
        $role = Role::create([
            'name' => 'Project Manager',
            'slug' => 'project_manager',
        ]);
        $user = User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => true]);
        User::factory()->hasAttached($role, [], 'roles')->create(['is_active' => false]);
        $status = ProjectStatus::create([
            'code' => '05',
            'name' => 'En curso',
        ]);
        $project = Project::create([
            'code' => 'SC-KANBAN-001',
            'name' => 'Proyecto Kanban',
            'client_name' => 'Cliente de prueba',
            'status_id' => $status->id,
        ]);
        $firstTask = Task::create([
            'project_id' => $project->id,
            'title' => 'Preparar materiales',
            'assigned_to' => $user->id,
            'status' => 'por_hacer',
            'created_by' => $user->id,
        ]);
        Task::create([
            'project_id' => $project->id,
            'title' => 'Instalar nodos',
            'status' => 'por_hacer',
            'created_by' => $user->id,
        ]);
        Task::create([
            'project_id' => $project->id,
            'title' => 'Certificar cableado',
            'status' => 'en_progreso',
            'created_by' => $user->id,
        ]);
        Task::create([
            'project_id' => $project->id,
            'title' => 'Entregar memoria técnica',
            'status' => 'terminado',
            'created_by' => $user->id,
        ]);

        $otherProject = Project::create([
            'code' => 'SC-KANBAN-002',
            'name' => 'Otro proyecto',
            'client_name' => 'Otro cliente',
            'status_id' => $status->id,
        ]);
        $otherProject->tasks()->create(['title' => 'Tarea de otro proyecto', 'status' => 'por_hacer']);

        $kanbanUrl = "/proyectos/{$project->id}/kanban";
        $this->actingAs($user)->withoutVite()->get($kanbanUrl)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('KanbanBoard')
                ->where('project.id', $project->id)
                ->has('crewMembers', 0)
                ->where('permissions.can_assign_tasks', true)
                ->where('permissions.can_request_materials', false)
                ->where('tasks', fn ($tasks) => $tasks->firstWhere('id', $firstTask->id)['assignee']['name'] === $user->name)
                ->has('tasks', 4)
                ->where('tasks', fn ($tasks) => $tasks->every(fn ($task) => $task['project_id'] === $project->id))
            );

        $statusUrl = "/api/v1/tasks/{$firstTask->id}/status";
        $this->actingAs($user);
        $this->patchJson($statusUrl, ['status' => 'cancelado'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->patchJson($statusUrl, ['status' => 'en_progreso'])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'en_progreso');

        $this->assertDatabaseHas('tasks', [
            'id' => $firstTask->id,
            'status' => 'en_progreso',
        ]);
    }

    public function test_missing_project_returns_404(): void
    {
        $this->actingAs(User::factory()->create())->get('/proyectos/999999/kanban')->assertNotFound();
    }
}
