<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectAssignment;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_dashboard_receives_real_project_metrics(): void
    {
        $statusIds = [5, 6, 13, 7, 8, 2];

        foreach ($statusIds as $statusId) {
            ProjectStatus::forceCreate([
                'id' => $statusId,
                'code' => "TEST-{$statusId}",
                'name' => "Estado {$statusId}",
            ]);
        }

        $projects = collect($statusIds)->map(fn (int $statusId, int $index): Project => Project::create([
            'code' => "SC-METRIC-{$index}",
            'name' => "Proyecto métrica {$index}",
            'client_name' => 'Cliente de prueba',
            'status_id' => $statusId,
        ]));

        $role = Role::create([
            'name' => 'Encargado de Proyecto',
            'slug' => 'encargado_proyecto',
        ]);
        $user = User::factory()->create([
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        ProjectAssignment::create([
            'project_id' => $projects->first()->id,
            'user_id' => $user->id,
            'project_role' => 'encargado_proyecto',
            'assigned_by' => $user->id,
            'assigned_at' => now(),
            'is_active' => true,
        ]);

        $this->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Welcome')
                ->where('stats.total_obras', 6)
                ->where('stats.en_curso', 3)
                ->where('stats.pausadas', 2)
                ->where('stats.sin_encargado', 5)
            );
    }
}
