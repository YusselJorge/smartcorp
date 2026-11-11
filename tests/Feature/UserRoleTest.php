<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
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
        $this->assertSame(4, User::with('roles')->get()->flatMap->roles->pluck('id')->unique()->count());
        $this->assertTrue(Hash::check('changed-password', $admin->fresh()->password));
    }

    public function test_configuration_receives_users_with_roles_without_passwords(): void
    {
        $this->actingAs(User::where('email', 'admin@example.com')->firstOrFail())->withoutVite()->get('/configuracion')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Configuracion')
            ->has('users', 4)
            ->has('roles', 6)
            ->has('users.0.roles.0.slug')
            ->missing('users.0.password')
            ->missing('users.0.remember_token'));
    }

    public function test_operational_team_receives_all_assigned_roles(): void
    {
        $user = User::where('email', 'alejandro.morelos@example.com')->firstOrFail();
        $user->roles()->attach(Role::where('slug', 'almacen')->firstOrFail()->id);

        $this->actingAs(User::where('email', 'admin@example.com')->firstOrFail())->withoutVite()->get('/equipo')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('EquipoOperativo')
            ->has('users', 4)
            ->where('users', fn ($users) => count($users->firstWhere('id', $user->id)['roles']) === 2)
            ->where('auth.user.roles', ['admin_global'])
            ->missing('users.0.password'));
    }

    public function test_admin_can_update_only_the_requested_role(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();
        $role = Role::where('slug', 'lider_cuadrilla')->firstOrFail();

        $this->actingAs($admin)->patchJson("/api/v1/users/{$user->id}/role", [
            'role_ids' => [$role->id],
            'name' => 'Unexpected name',
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.roles.0.id', $role->id)
            ->assertJsonPath('data.role_slugs', ['lider_cuadrilla'])
            ->assertJsonMissingPath('data.password');

        $this->assertSame([$role->id], $user->roles()->pluck('roles.id')->all());
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'Darwin Bernal',
            'is_active' => true,
        ]);
    }

    public function test_invalid_roles_are_rejected_without_changing_the_user(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();

        foreach ([[], ['role_ids' => null], ['role_ids' => 'invalid'], ['role_ids' => 999999]] as $payload) {
            $this->actingAs($admin)->patchJson("/api/v1/users/{$user->id}/role", $payload)
                ->assertUnprocessable()->assertJsonValidationErrors('role_ids');
        }

        $this->assertSame(['project_manager'], $user->fresh()->role_slugs);
    }

    public function test_admin_can_replace_multiple_roles_and_remove_all_roles(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();
        $roleIds = Role::whereIn('slug', ['lider_cuadrilla', 'almacen'])->pluck('id')->all();

        $this->actingAs($admin)->patchJson("/api/v1/users/{$user->id}/role", ['role_ids' => $roleIds])
            ->assertOk()->assertJsonCount(2, 'data.roles');

        $this->assertEqualsCanonicalizing($roleIds, $user->roles()->pluck('roles.id')->all());

        $this->patchJson("/api/v1/users/{$user->id}/role", ['role_ids' => []])
            ->assertOk()->assertJsonPath('data.role_slugs', []);

        $this->assertDatabaseMissing('role_user', ['user_id' => $user->id]);
    }

    #[DataProvider('invalidRoleIds')]
    public function test_invalid_role_entries_leave_existing_assignments_unchanged(array $roleIds, string $errorKey): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();

        $this->actingAs($admin)->patchJson("/api/v1/users/{$user->id}/role", ['role_ids' => $roleIds])
            ->assertUnprocessable()->assertJsonValidationErrors($errorKey);

        $this->assertSame(['project_manager'], $user->fresh()->role_slugs);
    }

    public static function invalidRoleIds(): array
    {
        return [
            'null entry' => [[null], 'role_ids.0'],
            'non-integer entry' => [['invalid'], 'role_ids.0'],
            'unknown role' => [[999999], 'role_ids.0'],
            'associative array' => [['role' => 1], 'role_ids'],
        ];
    }

    public function test_duplicate_existing_roles_are_rejected(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();
        $roleId = Role::where('slug', 'almacen')->firstOrFail()->id;

        $this->actingAs($admin)->patchJson("/api/v1/users/{$user->id}/role", ['role_ids' => [$roleId, $roleId]])
            ->assertUnprocessable()->assertJsonValidationErrors(['role_ids.0', 'role_ids.1']);

        $this->assertSame(['project_manager'], $user->fresh()->role_slugs);
    }

    public function test_admin_permission_is_recognized_among_multiple_roles(): void
    {
        $admin = User::where('email', 'darwin.bernal@example.com')->firstOrFail();
        $admin->roles()->attach(Role::where('slug', 'admin_global')->firstOrFail()->id);
        $user = User::where('email', 'almacen@example.com')->firstOrFail();

        $this->actingAs($admin)->patchJson("/api/v1/users/{$user->id}/role", ['role_ids' => []])
            ->assertOk()->assertJsonPath('data.role_slugs', []);
    }

    public function test_reseeding_preserves_assigned_roles(): void
    {
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();
        $roleIds = Role::whereIn('slug', ['lider_cuadrilla', 'almacen'])->pluck('id')->all();
        $user->roles()->sync($roleIds);

        $this->seed(UserSeeder::class);

        $this->assertEqualsCanonicalizing($roleIds, $user->roles()->pluck('roles.id')->all());
    }

    public function test_unknown_user_returns_not_found(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();

        $this->actingAs($admin)->patchJson('/api/v1/users/999999/role', [
            'role_ids' => $admin->roles->modelKeys(),
        ])->assertNotFound();
    }

    public function test_guests_cannot_update_roles(): void
    {
        $user = User::firstOrFail();

        $this->patchJson("/api/v1/users/{$user->id}/role", [
            'role_ids' => $user->roles->modelKeys(),
        ])->assertUnauthorized();
    }

    public function test_non_admins_cannot_promote_themselves(): void
    {
        $user = User::where('email', 'darwin.bernal@example.com')->firstOrFail();
        $adminRole = Role::where('slug', 'admin_global')->firstOrFail();

        $this->actingAs($user)->patchJson("/api/v1/users/{$user->id}/role", [
            'role_ids' => [$adminRole->id],
        ])->assertForbidden();

        $this->assertSame(['project_manager'], $user->fresh()->role_slugs);
    }

    public function test_inactive_admins_cannot_update_roles(): void
    {
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $admin->update(['is_active' => false]);

        $this->actingAs($admin)->patchJson("/api/v1/users/{$admin->id}/role", [
            'role_ids' => $admin->roles->modelKeys(),
        ])->assertUnauthorized();
    }
}
