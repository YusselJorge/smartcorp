<?php

namespace Database\Seeders;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class TaskSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $creator = User::query()->oldest('id')->first();

            if ($creator === null) {
                $role = Role::firstOrCreate(
                    ['slug' => 'admin_global'],
                    ['name' => 'Administrador Global'],
                );

                $creator = User::create([
                    'name' => 'Usuario Demo Kanban',
                    'email' => 'kanban.demo@smartcorp.local',
                    'password' => Hash::make(Str::random(64)),
                    'is_active' => true,
                ]);
                $creator->roles()->attach($role->id);
            }

            $project = Project::query()->find(1);

            if ($project === null) {
                $status = ProjectStatus::firstOrCreate(
                    ['code' => '05'],
                    ['name' => 'En curso'],
                );

                $project = Project::forceCreate([
                    'id' => 1,
                    'code' => 'SC-KANBAN-DEMO',
                    'name' => 'Instalación de red y CCTV',
                    'client_name' => 'Cliente de demostración Smart.corp',
                    'status_id' => $status->id,
                    'source' => 'manual_demo',
                ]);
            }

            $tasks = [
                [
                    'title' => 'Tendido de cable UTP',
                    'description' => 'Instalar el tendido principal de cableado categoría 6.',
                    'status' => 'por_hacer',
                    'priority' => 'alta',
                    'completed_at' => null,
                ],
                [
                    'title' => 'Fijación de racks',
                    'description' => 'Montar y nivelar los racks del cuarto de comunicaciones.',
                    'status' => 'en_progreso',
                    'priority' => 'alta',
                    'completed_at' => null,
                ],
                [
                    'title' => 'Levantamiento inicial',
                    'description' => 'Documentar recorridos, nodos y condiciones iniciales del sitio.',
                    'status' => 'terminado',
                    'priority' => 'media',
                    'completed_at' => now(),
                ],
            ];

            foreach ($tasks as $task) {
                Task::updateOrCreate(
                    [
                        'project_id' => 1,
                        'title' => $task['title'],
                    ],
                    [
                        ...$task,
                        'project_id' => 1,
                        'created_by' => $creator->id,
                    ],
                );
            }
        });
    }
}
