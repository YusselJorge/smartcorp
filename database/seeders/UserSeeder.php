<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $users = [
                ['name' => 'Darwin Bernal', 'email' => 'darwin.bernal@example.com', 'role' => 'project_manager'],
                ['name' => 'Alejandro Morelos', 'email' => 'alejandro.morelos@example.com', 'role' => 'encargado_proyecto'],
                ['name' => 'Responsable de Almacén', 'email' => 'almacen@example.com', 'role' => 'almacen'],
                ['name' => 'Administrador Global', 'email' => 'admin@example.com', 'role' => 'admin_global'],
            ];

            foreach ($users as $user) {
                User::firstOrCreate(['email' => $user['email']], [
                    'name' => $user['name'],
                    'role_id' => Role::where('slug', $user['role'])->firstOrFail()->id,
                    'password' => Hash::make('password'),
                    'email_verified_at' => now(),
                    'is_active' => true,
                ]);
            }
        });
    }
}
