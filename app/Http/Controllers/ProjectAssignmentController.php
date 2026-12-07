<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\ProjectAssignment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProjectAssignmentController extends Controller
{
    public function store(Request $request, int $id): JsonResponse
    {
        abort_unless(
            $request->user()->is_active
                && ! $request->user()->hasRole('project_manager')
                && $request->user()->hasRole('director_operaciones'),
            403, 'Solo el Director de Operaciones puede asignar encargados.',
        );
        $project = Project::query()->findOrFail($id);
        $validated = $request->validate([
            'user_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id')->where(fn ($query) => $query->where('is_active', true)),
            ],
        ]);

        $assignment = ProjectAssignment::create([
            'project_id' => $project->id,
            'user_id' => $validated['user_id'],
            'project_role' => 'encargado_proyecto',
            'assigned_by' => $request->user()->id,
            'assigned_at' => now(),
            'is_active' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Encargado asignado correctamente.',
            'data' => $assignment->load(['project', 'user', 'assigner']),
        ], 201);
    }

    public function assignCrew(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        $this->authorizeCrew($request);
        $data = $request->validate([
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'project_role' => ['required', Rule::in(['lider_cuadrilla', 'apoyo_tecnico'])],
        ]);
        $assignment = DB::transaction(function () use ($request, $project, $data): ProjectAssignment {
            Project::whereKey($project->id)->lockForUpdate()->firstOrFail();
            $member = User::whereKey($data['user_id'])->where('is_active', true)->lockForUpdate()->first();
            if (! $member || ! $member->roles()->where('slug', $data['project_role'])->exists()) {
                throw ValidationException::withMessages([
                    'user_id' => 'Selecciona un usuario activo que tenga el rol de campo solicitado.',
                ]);
            }
            $assignment = $project->assignments()->firstOrNew($data);
            if (! $assignment->exists || ! $assignment->is_active) {
                $assignment->fill([
                    'assigned_by' => $request->user()->id,
                    'assigned_at' => now(),
                    'is_active' => true,
                ])->save();
            }

            return $assignment;
        });

        return $request->expectsJson()
            ? response()->json(['data' => $assignment->load('user.roles')], $assignment->wasRecentlyCreated ? 201 : 200)
            : back()->with('success', 'Integrante asignado a la cuadrilla.');
    }

    public function removeCrew(Request $request, Project $project, ProjectAssignment $assignment): JsonResponse|RedirectResponse
    {
        $this->authorizeCrew($request);
        abort_unless($assignment->project_id === $project->id, 404);
        abort_unless(in_array($assignment->project_role, ['lider_cuadrilla', 'apoyo_tecnico'], true), 403);
        DB::transaction(function () use ($project, $assignment): void {
            Project::whereKey($project->id)->lockForUpdate()->firstOrFail();
            $project->assignments()->whereKey($assignment->id)->update(['is_active' => false]);
        });

        return $request->expectsJson()
            ? response()->json(['data' => $assignment->fresh()])
            : back()->with('success', 'Integrante desasignado de la cuadrilla.');
    }

    private function authorizeCrew(Request $request): void
    {
        abort_unless($request->user()->is_active
            && $request->user()->roles()->whereIn('slug', ['project_manager', 'admin_global'])->exists(),
            403, 'Solo Project Manager o Administrador Global pueden asignar cuadrillas.');
    }
}
