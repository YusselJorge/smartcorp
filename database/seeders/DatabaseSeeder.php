<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        DB::transaction(function () {
            $now = now();

            $departments = [
                'Dirección de Operaciones',
                'Dirección de Ingeniería',
                'Coordinación de Ejecución',
                'Coordinación de Soporte',
                'Área Comercial',
                'Área Administrativa SAP',
                'Almacén',
            ];

            foreach ($departments as $name) {
                DB::table('departments')->updateOrInsert(['name' => $name], function (bool $exists) use ($now) {
                    return $exists ? ['updated_at' => $now] : ['created_at' => $now, 'updated_at' => $now];
                });
            }

            $this->call(RoleSeeder::class);

            $roles = [
                'director_operaciones' => 'Director de Operaciones',
                'vendedor' => 'Vendedor / Ejecutivo Comercial',
                'auditor_proyecto' => 'Auditor del Proyecto',
            ];

            foreach ($roles as $slug => $name) {
                DB::table('roles')->updateOrInsert(['slug' => $slug], function (bool $exists) use ($name, $now) {
                    $values = ['name' => $name, 'updated_at' => $now];

                    return $exists ? $values : [...$values, 'created_at' => $now];
                });
            }

            $statuses = [
                'NA' => 'No Aplica',
                '01' => 'Por autorizar',
                '02' => 'Incompleto',
                '03' => 'Por agendar',
                '04' => 'Programado',
                '05' => 'En curso',
                '06' => 'En curso (no instalaciones)',
                '07' => 'Pausado / cliente',
                '08' => 'Pausado / Smart',
                '09' => 'Revisión',
                '10' => 'Listo para entregar',
                '11' => 'MT lista',
                '12' => 'Terminado',
                '13' => 'En curso (regreso)',
                'FLOW-02' => 'Proyecto creado',
                'FLOW-03' => 'Pendiente de alta en SAP',
            ];

            foreach ($statuses as $code => $name) {
                DB::table('project_statuses')->updateOrInsert(['code' => (string) $code], function (bool $exists) use ($name, $now) {
                    $values = ['name' => $name, 'updated_at' => $now];

                    return $exists ? $values : [...$values, 'created_at' => $now];
                });
            }

            DB::table('users')->updateOrInsert(['email' => 'admin@example.com'], function (bool $exists) use ($now) {
                $values = [
                    'name' => 'Administrador Global',
                    'department_id' => DB::table('departments')->where('name', 'Dirección de Operaciones')->value('id'),
                    'is_active' => true,
                    'updated_at' => $now,
                ];

                return $exists ? $values : [
                    ...$values,
                    'email_verified_at' => $now,
                    'password' => Hash::make('password'),
                    'created_at' => $now,
                ];
            });

            User::where('email', 'admin@example.com')->firstOrFail()->roles()->syncWithoutDetaching([
                Role::where('slug', 'admin_global')->firstOrFail()->id,
            ]);

            $this->call(UserSeeder::class);
        });
    }
}
