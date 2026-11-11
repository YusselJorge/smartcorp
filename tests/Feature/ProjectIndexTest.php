<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProjectIndexTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_list_projects(): void
    {
        $this->getJson('/api/v1/projects')->assertUnauthorized();
    }

    public function test_projects_include_status_and_creator_in_newest_first_order(): void
    {
        $user = $this->createUser();
        $status = ProjectStatus::create([
            'code' => '05',
            'name' => 'En curso',
            'color_hex' => '#00A896',
        ]);

        $older = Project::create([
            'code' => 'SC-OLDER',
            'name' => 'Proyecto anterior',
            'client_name' => 'Cliente',
            'status_id' => $status->id,
            'created_by' => $user->id,
        ]);
        $older->forceFill(['created_at' => now()->subDay()])->save();

        $newer = Project::create([
            'code' => 'SC-NEWER',
            'name' => 'Proyecto reciente',
            'client_name' => 'Cliente',
            'status_id' => $status->id,
            'created_by' => $user->id,
        ]);

        $this->actingAs($user)->getJson('/api/v1/projects')
            ->assertOk()->assertJsonCount(2)
            ->assertJsonPath('0.id', $newer->id)
            ->assertJsonPath('1.id', $older->id)
            ->assertJsonPath('0.status.id', $status->id)
            ->assertJsonPath('0.creator.id', $user->id)
            ->assertJsonMissingPath('0.creator.password');
    }

    public function test_an_empty_list_is_returned_when_there_are_no_projects(): void
    {
        $this->actingAs($this->createUser())->getJson('/api/v1/projects')
            ->assertOk()->assertExactJson([]);
    }

    public function test_projects_page_renders_the_component_used_by_inertia(): void
    {
        $this->actingAs($this->createUser())->withoutVite()->get('/proyectos')
            ->assertOk()->assertInertia(fn (Assert $page) => $page->component('ProyectosPM'));
    }

    private function createUser(): User
    {
        $role = Role::create(['name' => 'Administrador', 'slug' => 'admin_global']);

        return User::factory()->hasAttached($role, [], 'roles')->create();
    }
}
