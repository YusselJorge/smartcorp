<?php

namespace App\Http\Controllers;

use App\Models\Crew;
use App\Models\DailyReport;
use App\Models\MaterialRequest;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\User;
use App\Support\ModuleAccess;
use App\Support\ProjectLifecycle;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $canAssign = ProjectLifecycle::canAssignTriad($request->user());
        $users = fn (string $role) => User::where('is_active', true)
            ->whereHas('roles', fn (Builder $query) => $query->where('slug', $role))
            ->with('roles')->orderBy('name')->get(['id', 'name']);

        return Inertia::render('Dashboard', [
            'projects' => Project::with(['status', 'crews.leader', 'assignments' => fn ($query) => $query
                ->where('is_active', true)->with('user:id,name')])->latest()->get(),
            'stats' => [
                'projects' => Project::count(), 'crews' => Crew::count(),
                'reports' => DailyReport::where('status', 'enviado')->count(),
                'materials' => MaterialRequest::whereIn('status', ['solicitado', 'autorizado'])->count(),
            ],
            'encargados' => $users('encargado_proyecto'),
            'auditores' => $users('auditor_proyecto'),
            'can_assign_triad' => $canAssign,
            'permissions' => [...ModuleAccess::permissions($request->user()), 'can_assign_triad' => $canAssign],
        ]);
    }

    public function assignTriad(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        abort_unless(ProjectLifecycle::canAssignTriad($request->user()), 403, 'Solo Dirección de Operaciones o Administración Global puede asignar la tríada.');
        $data = $request->validate([
            'encargado_id' => ['required', 'integer', 'different:auditor_id', Rule::exists('users', 'id')->where('is_active', true)],
            'auditor_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'executing_area' => ['required', 'string', 'max:255'],
            'project_category' => ['required', 'string', 'max:50'],
            'client_category' => ['required', 'string', 'max:20'],
            'sap_code' => ['nullable', 'string', 'max:100', Rule::unique('projects', 'sap_code')->ignore($project->id)],
        ]);
        try {
            DB::transaction(function () use ($request, $project, $data): void {
                $locked = Project::lockForUpdate()->findOrFail($project->id);
                $locked->assertWritable();
                if (filled($locked->sap_code) && array_key_exists('sap_code', $data) && $data['sap_code'] !== $locked->sap_code) {
                    throw ValidationException::withMessages(['sap_code' => 'El folio SAP ya está vinculado y no puede reemplazarse.']);
                }
                foreach (['encargado_id' => 'encargado_proyecto', 'auditor_id' => 'auditor_proyecto'] as $key => $role) {
                    $user = User::whereKey($data[$key])->where('is_active', true)->lockForUpdate()->first();
                    if (! $user || ! $user->roles()->where('slug', $role)->exists()) {
                        throw ValidationException::withMessages([$key => 'Selecciona un usuario activo con el rol correspondiente.']);
                    }
                    $assignment = $locked->assignments()->where('user_id', $user->id)->where('project_role', $role)->first();
                    $locked->assignments()->where('project_role', $role)
                        ->when($assignment, fn ($query) => $query->where('id', '!=', $assignment->id))
                        ->update(['is_active' => false]);
                    if (! $assignment || ! $assignment->is_active) {
                        $assignment ??= $locked->assignments()->make(['user_id' => $user->id, 'project_role' => $role]);
                        $assignment->fill(['assigned_by' => $request->user()->id, 'assigned_at' => now(), 'is_active' => true])->save();
                    }
                }
                $locked->fill([
                    'executing_area' => $data['executing_area'],
                    'project_category' => $data['project_category'],
                    'client_category' => $data['client_category'],
                    'sap_code' => filled($locked->sap_code) ? $locked->sap_code : ($data['sap_code'] ?? null),
                ]);
                if (filled($locked->sap_code)) {
                    $status = ProjectStatus::where('code', '05')->first();
                    if (! $status) {
                        throw ValidationException::withMessages(['status' => 'No está configurado el estado 05 (En curso).']);
                    }
                    $locked->status_id = $status->id;
                }
                $locked->save();
            });
        } catch (UniqueConstraintViolationException $exception) {
            throw ValidationException::withMessages(['sap_code' => 'El folio SAP ya está vinculado a otro proyecto.']);
        }

        return $request->expectsJson() && ! $request->header('X-Inertia')
            ? response()->json(['data' => $project->fresh()->load(['status', 'assignments.user:id,name'])])
            : to_route('dashboard', [], 303)->with('success', 'Tríada y categorías guardadas.');
    }
}
