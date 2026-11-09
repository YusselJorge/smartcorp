<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\TaskSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

class MultipleUserRolesTest extends TestCase
{
    use RefreshDatabase;

    public function test_users_can_have_multiple_roles_and_serialize_their_slugs(): void
    {
        $user = $this->createUser();
        $admin = Role::create(['name' => 'Administrador', 'slug' => 'admin_global']);
        $manager = Role::create(['name' => 'Project Manager', 'slug' => 'project_manager']);

        $user->roles()->attach([$admin->id, $manager->id]);

        $this->assertTrue($user->hasRole('admin_global'));
        $this->assertTrue($user->hasRole('project_manager'));
        $this->assertFalse($user->hasRole('almacen'));
        $this->assertEqualsCanonicalizing(['admin_global', 'project_manager'], $user->toArray()['role_slugs']);
        $this->assertArrayNotHasKey('password', $user->toArray());
        $this->assertSame([$user->id], $admin->users()->pluck('users.id')->all());
        $this->assertNotNull($user->roles->first()->pivot->created_at);
    }

    public function test_users_without_roles_return_empty_slugs(): void
    {
        $user = $this->createUser();

        $this->assertFalse($user->hasRole('admin_global'));
        $this->assertSame([], $user->toArray()['role_slugs']);
    }

    public function test_migration_preserves_existing_assignments_and_can_restore_them(): void
    {
        $user = $this->createUser();
        $role = Role::create(['name' => 'Administrador', 'slug' => 'admin_global']);
        $user->roles()->attach($role->id);
        $removeColumn = require database_path('migrations/2026_11_09_015553_remove_role_id_from_users_table.php');
        $createPivot = require database_path('migrations/2026_11_09_015544_create_role_user_table.php');
        $removeColumn->down();
        $createPivot->down();

        $createPivot->up();
        $removeColumn->up();

        $this->assertFalse(Schema::hasColumn('users', 'role_id'));
        $this->assertDatabaseHas('role_user', ['user_id' => $user->id, 'role_id' => $role->id]);
        $this->assertNotNull(DB::table('role_user')->value('created_at'));
        $this->assertNotNull(DB::table('role_user')->value('updated_at'));

        $removeColumn->down();

        $this->assertDatabaseHas('users', ['id' => $user->id, 'role_id' => $role->id]);
    }

    #[DataProvider('incompatibleRoleCounts')]
    public function test_rollback_refuses_users_who_cannot_fit_the_original_schema(int $roleCount): void
    {
        $user = $this->createUser();
        for ($index = 0; $index < $roleCount; $index++) {
            $role = Role::create(['name' => 'Role '.$index, 'slug' => 'role_'.$index]);
            $user->roles()->attach($role->id);
        }
        $migration = require database_path('migrations/2026_11_09_015553_remove_role_id_from_users_table.php');

        try {
            $migration->down();
            $this->fail('Rollback must refuse incompatible role assignments.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Cannot restore users.role_id: every user must have exactly one role.', $exception->getMessage());
        }

        $this->assertFalse(Schema::hasColumn('users', 'role_id'));
        $this->assertSame($roleCount, $user->roles()->count());
    }

    public static function incompatibleRoleCounts(): array
    {
        return ['no roles' => [0], 'multiple roles' => [2]];
    }

    public function test_duplicate_role_assignments_are_rejected(): void
    {
        $user = $this->createUser();
        $role = Role::create(['name' => 'Administrador', 'slug' => 'admin_global']);
        $user->roles()->attach($role->id);

        $this->expectException(QueryException::class);

        $user->roles()->attach($role->id);
    }

    public function test_deleting_users_or_roles_removes_their_assignments(): void
    {
        $user = $this->createUser();
        $admin = Role::create(['name' => 'Administrador', 'slug' => 'admin_global']);
        $manager = Role::create(['name' => 'Project Manager', 'slug' => 'project_manager']);
        $user->roles()->attach([$admin->id, $manager->id]);

        $admin->delete();

        $this->assertDatabaseMissing('role_user', ['role_id' => $admin->id]);
        $this->assertDatabaseHas('role_user', ['user_id' => $user->id, 'role_id' => $manager->id]);

        $user->delete();

        $this->assertDatabaseMissing('role_user', ['user_id' => $user->id]);
        $this->assertModelExists($manager);
    }

    public function test_database_seeder_keeps_multiple_roles_when_rerun(): void
    {
        $this->seed(DatabaseSeeder::class);
        $admin = User::where('email', 'admin@example.com')->firstOrFail();
        $admin->roles()->attach(Role::where('slug', 'almacen')->firstOrFail()->id);

        $this->seed(DatabaseSeeder::class);

        $this->assertDatabaseCount('users', 4);
        $this->assertEqualsCanonicalizing(['admin_global', 'almacen'], $admin->fresh()->role_slugs);
        $this->assertDatabaseCount('role_user', 5);
    }

    public function test_task_seeder_assigns_the_demo_creator_role(): void
    {
        $this->seed(TaskSeeder::class);

        $this->assertSame(['admin_global'], User::where('email', 'kanban.demo@smartcorp.local')->firstOrFail()->role_slugs);
        $this->assertDatabaseCount('tasks', 3);
    }

    private function createUser(): User
    {
        return User::create([
            'name' => 'Multiple Roles User',
            'email' => 'multiple-roles@example.com',
            'password' => 'password',
        ]);
    }
}
