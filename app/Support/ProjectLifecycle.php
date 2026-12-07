<?php

namespace App\Support;

use App\Models\Project;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Storage;

class ProjectLifecycle
{
    public static function canAssignTriad(User $user): bool
    {
        return $user->is_active && ! $user->hasRole('project_manager')
            && $user->roles()->whereIn('slug', ['director_operaciones', 'admin_global'])->exists();
    }

    public static function canClose(User $user, Project $project): bool
    {
        if (! $user->is_active) {
            return false;
        }
        if ($user->roles()->whereIn('slug', ['director_operaciones', 'admin_global'])->exists()) {
            return true;
        }

        return $user->hasRole('encargado_proyecto') && $project->assignments()
            ->where('user_id', $user->id)->where('project_role', 'encargado_proyecto')->where('is_active', true)->exists();
    }

    public static function approvedByAuditor(Builder $query): void
    {
        $query->where('status', 'aprobado')->whereHas('auditor.roles',
            fn (Builder $roles) => $roles->where('slug', 'auditor_proyecto'));
    }

    public static function requirements(Project $project): array
    {
        $report = $project->dailyReports();
        self::approvedByAuditor($report->getQuery());
        $nodes = $project->nodeVerifications();
        self::approvedByAuditor($nodes->getQuery());
        $conformity = $project->conformity;
        $signature = $conformity && filled($conformity->signature_image_path)
            && Storage::disk('local')->exists($conformity->signature_image_path)
                ? Storage::disk('local')->get($conformity->signature_image_path) : null;
        $signed = $conformity && $conformity->signed_at && filled($conformity->signature_image_path)
            && filled($conformity->signature_sha256)
            && is_string($signature) && hash_equals($conformity->signature_sha256, hash('sha256', $signature));

        return [
            'auditor_approved' => $report->exists() || $nodes->exists(),
            'client_signed' => (bool) $signed,
        ];
    }
}
