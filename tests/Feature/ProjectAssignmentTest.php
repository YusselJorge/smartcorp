<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProjectAssignmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_authenticated_user_can_assign_an_active_project_lead(): void
    {
        $this->postJson('/api/v1/projects/1/assignments', ['user_id' => 1])
            ->assertUnauthorized();

        $directorRole = Role::create([
            'name' => 'Director de Operaciones',
            'slug' => 'director_operaciones',
        ]);
        $managerRole = Role::create([
            'name' => 'Encargado de Proyecto',
            'slug' => 'encargado_proyecto',
        ]);
        $director = User::factory()->create([
            'role_id' => $directorRole->id,
            'is_active' => true,
        ]);
        $manager = User::factory()->create([
            'role_id' => $managerRole->id,
            'is_active' => true,
        ]);
        $status = ProjectStatus::create([
            'code' => 'FLOW-02',
            'name' => 'Proyecto creado',
        ]);
        $project = Project::create([
            'code' => 'SC-ASSIGN-001',
            'name' => 'Proyecto para asignar',
            'client_name' => 'Cliente de prueba',
            'status_id' => $status->id,
        ]);

        $this->actingAs($director)
            ->postJson("/api/v1/projects/{$project->id}/assignments", [
                'user_id' => $manager->id,
            ])
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.project_id', $project->id)
            ->assertJsonPath('data.user_id', $manager->id)
            ->assertJsonPath('data.project_role', 'encargado_proyecto')
            ->assertJsonPath('data.assigned_by', $director->id)
            ->assertJsonPath('data.is_active', true);

        $this->assertDatabaseHas('project_assignments', [
            'project_id' => $project->id,
            'user_id' => $manager->id,
            'project_role' => 'encargado_proyecto',
            'assigned_by' => $director->id,
            'is_active' => true,
        ]);
    }
}
