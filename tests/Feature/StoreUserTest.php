<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class StoreUserTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $role = Role::firstOrCreate(['slug' => 'admin_global'], ['name' => 'Administrador']);
        $this->actingAs(User::factory()->hasAttached($role, [], 'roles')->create());
    }

    public function test_authenticated_user_can_create_an_active_user_with_hashed_password_and_roles(): void
    {
        $seller = Role::create(['name' => 'Vendedor', 'slug' => 'vendedor']);
        $manager = Role::create(['name' => 'Encargado', 'slug' => 'encargado_proyecto']);

        $response = $this->postJson('/api/v1/users', [
            ...$this->payload(),
            'is_active' => false,
            'role_slugs' => ['vendedor', 'encargado_proyecto', 'vendedor'],
        ])->assertCreated()
            ->assertJsonPath('message', 'Usuario creado exitosamente')
            ->assertJsonPath('user.name', 'Nuevo usuario')
            ->assertJsonPath('user.email', 'nuevo@example.com')
            ->assertJsonPath('user.is_active', true)
            ->assertJsonMissingPath('user.password')
            ->assertJsonMissingPath('user.remember_token');

        $user = User::findOrFail($response->json('user.id'));

        $this->assertTrue(Hash::check('password123', $user->password));
        $this->assertTrue($user->is_active);
        $this->assertEqualsCanonicalizing(['vendedor', 'encargado_proyecto'], $response->json('user.role_slugs'));
        $this->assertEqualsCanonicalizing([$seller->id, $manager->id], $user->roles()->pluck('roles.id')->all());
        $this->assertDatabaseCount('role_user', 3);
    }

    #[TestWith([[]])]
    #[TestWith([['role_slugs' => null]])]
    #[TestWith([['role_slugs' => []]])]
    public function test_roles_are_optional(array $extra): void
    {
        $this->postJson('/api/v1/users', [...$this->payload(), ...$extra])
            ->assertCreated()->assertJsonPath('user.role_slugs', []);

        $this->assertDatabaseCount('users', 2);
        $this->assertDatabaseCount('role_user', 1);
    }

    public function test_required_fields_are_validated(): void
    {
        $this->postJson('/api/v1/users', [])
            ->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'password']);

        $this->assertDatabaseCount('users', 1);
    }

    #[TestWith(['name', 123, 'name'])]
    #[TestWith(['email', 'invalid', 'email'])]
    #[TestWith(['password', 'short', 'password'])]
    #[TestWith(['role_slugs', 'vendedor', 'role_slugs'])]
    #[TestWith(['role_slugs', [123], 'role_slugs.0'])]
    #[TestWith(['role_slugs', ['inexistente'], 'role_slugs.0'])]
    public function test_invalid_input_does_not_create_a_user(string $field, mixed $value, string $errorKey): void
    {
        $this->postJson('/api/v1/users', [...$this->payload(), $field => $value])
            ->assertUnprocessable()->assertJsonValidationErrors($errorKey);

        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('role_user', 1);
    }

    public function test_duplicate_email_is_rejected(): void
    {
        User::factory()->create(['email' => 'nuevo@example.com']);

        $this->postJson('/api/v1/users', $this->payload())
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertDatabaseCount('users', 2);
    }

    private function payload(): array
    {
        return [
            'name' => 'Nuevo usuario',
            'email' => 'nuevo@example.com',
            'password' => 'password123',
        ];
    }
}
