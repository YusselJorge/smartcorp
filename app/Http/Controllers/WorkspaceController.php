<?php

namespace App\Http\Controllers;

use App\Models\Crew;
use App\Models\DailyReport;
use App\Models\Department;
use App\Models\MaterialRequest;
use App\Models\PendingDocument;
use App\Models\Project;
use App\Models\Role;
use App\Models\User;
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

    public function dashboard()
    {
        return Inertia::render('Dashboard', [
            'projects' => Project::with(['status', 'crews.leader'])->latest()->get(),
            'stats' => [
                'projects' => Project::count(), 'crews' => Crew::count(),
                'reports' => DailyReport::where('status', 'enviado')->count(),
                'materials' => MaterialRequest::where('status', 'pendiente')->count(),
            ],
        ]);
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
        $context = $this->context($request);
        $project = $context['project'];

        return Inertia::render('Incorporacion', [...$context,
            'documents' => $project?->documents()->latest()->get() ?? [],
            'crews' => $project?->crews()->with(['leader', 'members'])->latest()->get() ?? [],
            'tasks' => $project?->tasks()->with('assignee:id,name')->orderBy('due_date')->get() ?? [],
            'reports' => $project?->dailyReports()->with('reporter:id,name')->orderByDesc('report_date')->get() ?? [],
            'nodes' => $project?->nodeVerifications()->with('verifier:id,name')->latest()->get() ?? [],
        ]);
    }

    public function warehouse()
    {
        return Inertia::render('Almacen', [
            'requests' => MaterialRequest::with(['project', 'materialRequestItems'])->latest()->get(),
            'projects' => Project::orderBy('name')->get(['id', 'code', 'name']),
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
