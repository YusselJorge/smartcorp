<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            'admin_global' => 'Administrador Global',
            'project_manager' => 'Project Manager',
            'encargado_proyecto' => 'Encargado de Proyecto',
            'lider_cuadrilla' => 'Líder de Cuadrilla',
            'apoyo_tecnico' => 'Apoyo Técnico / Técnico de Instalación en Campo',
            'almacen' => 'Almacén',
        ];

        foreach ($roles as $slug => $name) {
            Role::updateOrCreate(['slug' => $slug], ['name' => $name]);
        }
    }
}
