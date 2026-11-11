<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class UpdateUserRolesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $role = Role::firstOrCreate(['slug' => 'admin_global'], ['name' => 'Administrador']);
        $this->admin = User::factory()->hasAttached($role, [], 'roles')->create();
    }

    public function test_authenticated_user_can_sync_roles_by_slug_without_changing_other_users_or_attributes(): void
    {
        $user = User::factory()->create(['name' => 'Usuario de pruebas']);
        $otherUser = User::factory()->create();
        $seller = Role::create(['name' => 'Vendedor', 'slug' => 'vendedor']);
        $manager = Role::create(['name' => 'Encargado de Proyecto', 'slug' => 'encargado_proyecto']);

        $this->actingAs($this->admin)->patchJson("/api/v1/users/{$user->id}/roles", [
            'role_slugs' => ['vendedor', 'encargado_proyecto'],
            'name' => 'Nombre no autorizado',
        ])->assertOk()->assertExactJson(['message' => 'Roles actualizados correctamente']);

        $this->assertEqualsCanonicalizing([$seller->id, $manager->id], $user->roles()->pluck('roles.id')->all());
        $this->assertSame('Usuario de pruebas', $user->fresh()->name);
        $this->assertSame(['tecnico'], $otherUser->fresh()->role_slugs);

        $this->actingAs($this->admin)->patchJson("/api/v1/users/{$user->id}/roles", [
            'role_slugs' => ['vendedor', 'vendedor'],
        ])->assertOk();

        $this->assertSame([$seller->id], $user->roles()->pluck('roles.id')->all());
    }

    #[TestWith([[], 'role_slugs'])]
    #[TestWith([['role_slugs' => null], 'role_slugs'])]
    #[TestWith([['role_slugs' => []], 'role_slugs'])]
    #[TestWith([['role_slugs' => 'tecnico'], 'role_slugs'])]
    #[TestWith([['role_slugs' => [123]], 'role_slugs.0'])]
    #[TestWith([['role_slugs' => [null]], 'role_slugs.0'])]
    #[TestWith([['role_slugs' => ['tecnico', 'inexistente']], 'role_slugs.1'])]
    public function test_invalid_slugs_return_422_without_changing_assignments(array $payload, string $errorKey): void
    {
        $user = User::factory()->create();

        $this->actingAs($this->admin)->patchJson("/api/v1/users/{$user->id}/roles", $payload)
            ->assertUnprocessable()->assertJsonValidationErrors($errorKey);

        $this->assertSame(['tecnico'], $user->fresh()->role_slugs);
    }

    #[TestWith(['999999'])]
    #[TestWith(['invalid'])]
    public function test_missing_or_non_numeric_user_returns_404(string $userId): void
    {
        $user = User::factory()->create();

        $this->actingAs($this->admin)->patchJson("/api/v1/users/{$userId}/roles", ['role_slugs' => ['tecnico']])
            ->assertNotFound();

        $this->assertSame(['tecnico'], $user->fresh()->role_slugs);
    }
}
