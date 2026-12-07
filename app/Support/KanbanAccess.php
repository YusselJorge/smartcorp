<?php

namespace App\Support;

use App\Models\Project;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class KanbanAccess
{
    public const MANAGERS = ['admin_global', 'project_manager', 'encargado_proyecto'];

    public const FIELD = ['lider_cuadrilla', 'apoyo_tecnico'];

    public static function projects(User $user): Builder
    {
        abort_unless($user->is_active && $user->roles()->whereIn('slug', [...self::MANAGERS, ...self::FIELD])->exists(), 403);

        return Project::query()->when(! $user->roles()->whereIn('slug', self::MANAGERS)->exists(),
            fn (Builder $query) => $query->whereHas('assignments', fn (Builder $assignments) => $assignments
                ->where('user_id', $user->id)->where('is_active', true)->whereIn('project_role', self::FIELD)));
    }

    public static function authorize(User $user, Project $project): void
    {
        abort_unless(self::projects($user)->whereKey($project->id)->exists(), 403);
    }

    public static function canAssign(User $user): bool
    {
        return $user->roles()->whereIn('slug', [...self::MANAGERS, 'lider_cuadrilla'])->exists();
    }

    public static function canRequest(User $user): bool
    {
        return $user->roles()->whereIn('slug', ['admin_global', 'encargado_proyecto', 'lider_cuadrilla'])->exists();
    }

    public static function crew(Project $project): Builder
    {
        return User::where('is_active', true)->whereHas('roles', fn (Builder $roles) => $roles->whereIn('slug', self::FIELD))
            ->whereIn('id', $project->assignments()->where('is_active', true)->whereIn('project_role', self::FIELD)->select('user_id'));
    }
}
