<?php

namespace App\Support;

use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class UserRoles
{
    public static function sync(User $actor, int $userId, array $roleIds): User
    {
        return DB::transaction(function () use ($actor, $userId, $roleIds) {
            // Serializa cambios de permisos y bajas para preservar un administrador activo.
            $active = User::where('is_active', true)->orderBy('id')->lockForUpdate()->get();
            $user = User::findOrFail($userId);
            $keepsAdmin = Role::whereIn('id', $roleIds)->where('slug', 'admin_global')->exists();
            if ($user->is_active && $user->hasRole('admin_global') && ! $keepsAdmin) {
                abort_if($actor->id === $user->id, 422, 'No puedes quitarte tu propio acceso de administrador.');
                abort_if($active->filter(fn ($candidate) => $candidate->hasRole('admin_global'))->count() <= 1,
                    422, 'Debe permanecer al menos un administrador activo.');
            }
            $user->roles()->sync($roleIds);

            return $user->load('roles');
        });
    }
}
