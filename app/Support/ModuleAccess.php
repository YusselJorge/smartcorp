<?php

namespace App\Support;

use App\Models\User;

class ModuleAccess
{
    public const MANAGERS = ['admin_global', 'director_operaciones', 'project_manager', 'encargado_proyecto'];

    public const FIELD = ['lider_cuadrilla', 'apoyo_tecnico', 'tecnico'];

    public static function allows(?User $user, string $module): bool
    {
        if (! $user || ! $user->is_active) {
            return false;
        }
        $roles = $user->role_slugs;
        if (in_array($module, ['document_workspace', 'imap'], true)) {
            return ! array_intersect($roles, ['project_manager', ...self::FIELD])
                && count(array_intersect($roles, ['admin_global', 'encargado_proyecto'])) > 0;
        }
        if ($module === 'sales' && in_array('project_manager', $roles, true)) {
            return false;
        }
        if (in_array('admin_global', $roles, true)) {
            return true;
        }
        $allowed = match ($module) {
            'configuration' => [],
            'team', 'close', 'integrations' => self::MANAGERS,
            'audit' => ['auditor_proyecto'],
            'sales' => ['vendedor', 'ejecutivo_comercial'],
            'warehouse_review' => ['almacen'],
            'warehouse' => [...self::MANAGERS, ...self::FIELD, 'almacen'],
            'field', 'onboarding', 'deliverables' => [...self::MANAGERS, ...self::FIELD],
            'projects', 'documents', 'reports' => [...self::MANAGERS, ...self::FIELD, 'vendedor', 'auditor_proyecto', 'almacen'],
            'dashboard', 'departments' => $roles,
            default => [],
        };

        return count(array_intersect($roles, $allowed)) > 0;
    }

    public static function permissions(?User $user): array
    {
        $modules = ['dashboard', 'projects', 'team', 'documents', 'reports', 'configuration', 'departments', 'warehouse', 'warehouse_review', 'field', 'audit', 'sales', 'onboarding', 'deliverables', 'close', 'integrations'];

        $modules[] = 'document_workspace';
        $modules[] = 'imap';

        return array_combine($modules, array_map(fn ($module) => self::allows($user, $module), $modules));
    }
}
