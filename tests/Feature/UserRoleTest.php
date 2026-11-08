<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UserRoleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed([RoleSeeder::class, UserSeeder::class]);
    }

    public function test_seeders_create_official_roles_and_distinct_demo_users_without_duplicates(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $admin->update(['password' => 'changed-password']);

        $this->seed([RoleSeeder::class, UserSeeder::class]);

        $this->assertEqualsCanonicalizing([
            'admin_global', 'project_manager', 'encargado_proyecto',
            'lider_cuadrilla', 'apoyo_tecnico', 'almacen',
        ], Role::pluck('slug')->all());
        $this->assertDatabaseCount('users', 4);
        $this->assertSame(4, User::pluck('role_id')->unique()->count());
        $this->assertTrue(Hash::check('changed-password', $admin->fresh()->password));
    }

    public function test_welcome_receives_users_with_roles_without_passwords(): void
    {
        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Welcome')
            ->has('users', 4)
            ->has('roles', 6)
            ->has('users.0.role.slug')
            ->missing('users.0.password')
            ->missing('users.0.remember_token'));
    }

    public function test_admin_can_update_only_the_requested_role(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();
        $role = Role::where('slug', 'lider_cuadrilla')->firstOrFail();

        $this->actingAs($admin)->patchJson("/api/v1/users/{$user->id}/role", [
            'role_id' => $role->id,
            'name' => 'Unexpected name',
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.role.id', $role->id)
            ->assertJsonPath('data.role_id', $role->id)
            ->assertJsonMissingPath('data.password');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'role_id' => $role->id,
            'name' => 'Darwin Bernal',
            'is_active' => true,
        ]);
    }

    public function test_invalid_roles_are_rejected_without_changing_the_user(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();

        foreach ([[], ['role_id' => null], ['role_id' => 'invalid'], ['role_id' => 999999]] as $payload) {
            $this->actingAs($admin)->patchJson("/api/v1/users/{$user->id}/role", $payload)
                ->assertUnprocessable()->assertJsonValidationErrors('role_id');
        }

        $this->assertSame($user->role_id, $user->fresh()->role_id);
    }

    public function test_unknown_user_returns_not_found(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();

        $this->actingAs($admin)->patchJson('/api/v1/users/999999/role', [
            'role_id' => $admin->role_id,
        ])->assertNotFound();
    }

    public function test_guests_cannot_update_roles(): void
    {
        $user = User::firstOrFail();

        $this->patchJson("/api/v1/users/{$user->id}/role", [
            'role_id' => $user->role_id,
        ])->assertUnauthorized();
    }

    public function test_non_admins_cannot_promote_themselves(): void
    {
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();
        $adminRole = Role::where('slug', 'admin_global')->firstOrFail();

        $this->actingAs($user)->patchJson("/api/v1/users/{$user->id}/role", [
            'role_id' => $adminRole->id,
        ])->assertForbidden();

        $this->assertSame($user->role_id, $user->fresh()->role_id);
    }

    public function test_inactive_admins_cannot_update_roles(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $admin->update(['is_active' => false]);

        $this->actingAs($admin)->patchJson("/api/v1/users/{$admin->id}/role", [
            'role_id' => $admin->role_id,
        ])->assertForbidden();
    }
}
