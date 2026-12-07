<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProjectManagerPanelTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $slug): User
    {
        return User::factory()->hasAttached(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]), [], 'roles')->create();
    }

    private function project(): Project
    {
        return Project::create([
            'code' => fake()->unique()->bothify('SC-########'), 'name' => 'Obra', 'client_name' => 'Cliente',
            'status_id' => ProjectStatus::firstOrCreate(['code' => '05'], ['name' => 'En curso'])->id,
            'sap_id' => fake()->uuid(), 'hubspot_id' => fake()->uuid(),
        ]);
    }

    public function test_panel_returns_real_relations_catalog_and_permissions(): void
    {
        $pm = $this->user('project_manager');
        $field = $this->user('lider_cuadrilla');
        $inactive = $this->user('apoyo_tecnico');
        $inactive->update(['is_active' => false]);
        $project = $this->project();
        foreach (['NA', '01', '02', '03', '04', '06', '07', '08', '09', '10', '11', '12', '13', 'FLOW-02'] as $code) {
            ProjectStatus::create(['code' => $code, 'name' => $code]);
        }
        $project->assignments()->create(['user_id' => $field->id, 'project_role' => 'lider_cuadrilla', 'assigned_by' => $pm->id]);
        $project->tasks()->create(['title' => 'Instalación']);
        $project->nodeVerifications()->create(['verified_by' => $field->id, 'node_label' => 'A1', 'cable_meters' => 10, 'verified_at' => now(), 'status' => 'verificado']);
        $latest = $project->dailyReports()->create(['reporter_id' => $field->id, 'report_date' => '2026-12-05', 'work_hours' => 8, 'progress_increment' => 10]);
        $project->dailyReports()->create(['reporter_id' => $field->id, 'report_date' => '2026-12-01', 'work_hours' => 8, 'progress_increment' => 5]);
        $this->actingAs($pm)->withoutVite()->get('/proyectos')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('ProyectosPM')
                ->has('projects', 1)->has('statuses', 14)->has('fieldUsers', 1)
                ->where('fieldUsers.0.id', $field->id)
                ->where('projects.0.sap_id', $project->sap_id)
                ->where('projects.0.hubspot_id', $project->hubspot_id)
                ->where('projects.0.tasks_count', 1)->where('projects.0.verified_nodes_count', 1)
                ->where('projects.0.latest_daily_report.id', $latest->id)
                ->where('projects.0.assignments.0.user.roles.0.slug', 'lider_cuadrilla')
                ->where('permissions.can_assign_crew', true)
                ->where('permissions.can_assign_manager', false)
                ->where('permissions.can_create_project', false));
    }

    public function test_crew_assignment_is_idempotent_and_reactivates_the_same_record(): void
    {
        foreach (['project_manager', 'admin_global'] as $role) {
            $actor = $this->user($role);
            $field = $this->user('apoyo_tecnico');
            $project = $this->project();
            $url = "/proyectos/{$project->id}/cuadrilla";
            $data = ['user_id' => $field->id, 'project_role' => 'apoyo_tecnico'];
            $id = $this->actingAs($actor)->postJson($url, $data)->assertCreated()->json('data.id');
            $this->postJson($url, $data)->assertOk()->assertJsonPath('data.id', $id);
            $this->assertSame(1, $project->assignments()->count());
            $this->assertDatabaseHas('project_assignments', ['id' => $id, 'assigned_by' => $actor->id, 'is_active' => true]);
            $this->assertNotNull($project->assignments()->first()->assigned_at);
            $this->deleteJson($url.'/'.$id)->assertOk()->assertJsonPath('data.is_active', false);
            $this->postJson($url, $data)->assertOk()->assertJsonPath('data.id', $id)->assertJsonPath('data.is_active', true);
        }
    }

    public function test_crew_rejects_wrong_roles_inactive_users_and_cross_project_removal(): void
    {
        $pm = $this->user('project_manager');
        $field = $this->user('apoyo_tecnico');
        $project = $this->project();
        $url = "/proyectos/{$project->id}/cuadrilla";
        $this->actingAs($pm)->postJson($url, ['user_id' => $field->id, 'project_role' => 'lider_cuadrilla'])->assertUnprocessable();
        $this->postJson($url, ['user_id' => $field->id, 'project_role' => 'encargado_proyecto'])->assertUnprocessable();
        $assignment = $project->assignments()->create(['user_id' => $field->id, 'project_role' => 'apoyo_tecnico', 'assigned_by' => $pm->id]);
        $other = $this->project();
        $this->deleteJson("/proyectos/{$other->id}/cuadrilla/{$assignment->id}")->assertNotFound();
        $assignment->update(['project_role' => 'encargado_proyecto']);
        $this->deleteJson($url.'/'.$assignment->id)->assertForbidden();
        $field->update(['is_active' => false]);
        $this->postJson($url, ['user_id' => $field->id, 'project_role' => 'apoyo_tecnico'])->assertUnprocessable();
    }

    public function test_pm_cannot_create_projects_assign_managers_or_authorize_commercial_actions_even_with_extra_roles(): void
    {
        $pm = $this->user('project_manager');
        $project = $this->project();
        foreach ([[], ['director_operaciones', 'vendedor', 'admin_global']] as $extraRoles) {
            foreach ($extraRoles as $slug) {
                $pm->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]));
            }
            $this->actingAs($pm->fresh());
            foreach (['/api/v1/projects', '/projects', '/proyectos', "/api/v1/projects/{$project->id}/assignments", "/portal-vendedor/proyectos/{$project->id}/bom", '/portal-vendedor/hitos/1/facturacion', '/portal-vendedor/presupuestos/1/autorizar'] as $url) {
                $this->postJson($url)->assertForbidden();
            }
            $this->get('/proyectos/crear')->assertForbidden();
        }
        $this->assertDatabaseCount('projects', 1);
        $this->assertDatabaseCount('project_assignments', 0);
    }

    public function test_other_roles_and_guests_cannot_manage_crew(): void
    {
        $project = $this->project();
        $field = $this->user('lider_cuadrilla');
        $assignment = $project->assignments()->create(['user_id' => $field->id, 'project_role' => 'lider_cuadrilla', 'assigned_by' => $field->id]);
        $url = "/proyectos/{$project->id}/cuadrilla";
        $this->get('/proyectos')->assertRedirect('/login');
        $this->postJson($url)->assertUnauthorized();
        $this->deleteJson($url.'/'.$assignment->id)->assertUnauthorized();
        foreach (['director_operaciones', 'encargado_proyecto', 'vendedor', 'lider_cuadrilla'] as $role) {
            $this->actingAs($this->user($role))->postJson($url)->assertForbidden();
            $this->deleteJson($url.'/'.$assignment->id)->assertForbidden();
        }
    }
}
