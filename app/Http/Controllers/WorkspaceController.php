<?php

namespace App\Http\Controllers;

use App\Models\Crew;
use App\Models\Department;
use App\Models\MaterialRequest;
use App\Models\PendingDocument;
use App\Models\Project;
use App\Models\Role;
use App\Models\User;
use App\Support\KanbanAccess;
use App\Support\ModuleAccess;
use App\Support\ProjectLifecycle;
use Illuminate\Http\Request;
use Inertia\Inertia;

class WorkspaceController extends Controller
{
    private function context(Request $request): array
    {
        $projects = Project::with('status')->orderBy('name')->get();
        $request->validate(['project_id' => ['nullable', 'integer', 'exists:projects,id']]);
        $project = $request->filled('project_id') ? $projects->firstWhere('id', (int) $request->project_id) : $projects->first();

        return ['projects' => $projects, 'project' => $project];
    }

    public function dashboard(Request $request)
    {
        return app(DashboardController::class)->index($request);
    }

    public function team()
    {
        return Inertia::render('EquipoOperativo', [
            'users' => User::with(['roles', 'department'])->where('is_active', true)->orderBy('name')->get(),
            'crews' => Crew::with(['leader', 'members', 'project.status'])->latest()->get(),
            'projects' => Project::with('status')->orderBy('name')->get(),
            'departments' => Department::orderBy('name')->get(),
        ]);
    }

    public function configuration()
    {
        return Inertia::render('Configuracion', [
            'users' => User::with(['roles', 'department'])->where('is_active', true)->orderBy('name')->get(),
            'roles' => Role::orderBy('name')->get(), 'departments' => Department::orderBy('name')->get(),
        ]);
    }

    public function departments()
    {
        return Inertia::render('Departamentos', ['departments' => Department::with([
            'users' => fn ($query) => $query->where('is_active', true)->with('roles')->orderBy('name'),
        ])->orderBy('name')->get()]);
    }

    public function onboarding(Request $request)
    {
        return app(ProjectController::class)->onboarding($request);
    }

    public function warehouse(Request $request)
    {
        $projects = Project::query();
        if ($request->user()->roles()->whereIn('slug', KanbanAccess::FIELD)->exists()
            && ! $request->user()->roles()->whereIn('slug', [...KanbanAccess::MANAGERS, 'almacen'])->exists()) {
            $projects = KanbanAccess::projects($request->user());
        }
        $projects = $projects->orderBy('name')->get(['id', 'code', 'name']);

        return Inertia::render('Almacen', [
            'requests' => MaterialRequest::whereIn('project_id', $projects->pluck('id'))
                ->with(['project:id,code,name', 'materialRequestItems'])->latest()->get(),
            'projects' => $projects,
            'permissions' => array_merge(ModuleAccess::permissions($request->user()), [
                'can_request_materials' => KanbanAccess::canRequest($request->user()),
            ]),
        ]);
    }

    public function deliverables(Request $request)
    {
        $context = $this->context($request);

        return Inertia::render('Entregables', [...$context,
            'deliverables' => $context['project'] ? PendingDocument::with(['responsibleUser:id,name', 'deliveredDocument'])
                ->where('project_id', $context['project']->id)->latest()->get() : [],
            'users' => User::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function closing(Request $request)
    {
        $context = $this->context($request);

        return Inertia::render('CierreProyecto', [...$context,
            'can_close_project' => $context['project'] && ProjectLifecycle::canClose($request->user(), $context['project']),
            'closureRequirements' => $context['project'] ? ProjectLifecycle::requirements($context['project']) : [],
            'conformity' => $context['project']?->conformity,
            'latestReport' => $context['project']?->dailyReports()->where('status', 'aprobado')->whereNotNull('audited_by')->latest('report_date')->first(),
        ]);
    }

    public function nodes(Request $request)
    {
        $context = $this->context($request);

        return Inertia::render('FieldWorkspace', [...$context, 'mode' => 'nodes',
            'nodes' => $context['project']?->nodeVerifications()->with('verifier:id,name')->latest()->get() ?? [],
        ]);
    }

    public function reports(Request $request)
    {
        return Inertia::render('FieldWorkspace', [...$this->context($request), 'mode' => 'reports']);
    }
}
