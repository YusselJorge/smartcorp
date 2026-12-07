<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Task;
use App\Models\User;
use App\Support\ModuleAccess;
use App\Support\ProjectLifecycle;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ProjectController extends Controller
{
    public function close(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        abort_unless(ProjectLifecycle::canClose($request->user(), $project), 403, 'No tienes permiso para cerrar este proyecto.');
        $changed = DB::transaction(function () use ($request, $project): bool {
            $locked = Project::lockForUpdate()->findOrFail($project->id);
            abort_unless(ProjectLifecycle::canClose($request->user(), $locked), 403, 'No tienes permiso para cerrar este proyecto.');
            if ($locked->is_locked) {
                return false;
            }
            $requirements = ProjectLifecycle::requirements($locked);
            $errors = [];
            if (! $requirements['auditor_approved']) {
                $errors['audit'] = 'Se requiere al menos un reporte o verificación aprobado por un Auditor de Proyecto.';
            }
            if (! $requirements['client_signed']) {
                $errors['conformity'] = 'Se requiere la conformidad del cliente con su firma digital válida y disponible.';
            }
            if ($errors) {
                throw ValidationException::withMessages($errors);
            }
            $status = ProjectStatus::where('code', '12')->first();
            if (! $status) {
                throw ValidationException::withMessages(['status' => 'No está configurado el estado 12 (Terminado).']);
            }
            $locked->update(['is_locked' => true, 'status_id' => $status->id, 'closed_at' => now()]);

            return true;
        });
        $project = $project->fresh()->load('status');
        if ($changed) {
            // Controlled integration mode: record the requested transition, without claiming remote delivery.
            Log::info('hubspot.project_close_requested', [
                'project_id' => $project->id, 'hubspot_id' => $project->hubspot_id,
                'target_stage' => 'Ganado Terminado', 'mode' => 'log',
                'closed_by' => $request->user()->id, 'closed_at' => $project->closed_at->toIso8601String(),
            ]);
        }

        return $request->expectsJson() && ! $request->header('X-Inertia')
            ? response()->json(['data' => $project, 'message' => 'Proyecto cerrado y protegido en modo solo lectura.'])
            : to_route('cierre.proyecto', ['project_id' => $project->id], 303)->with('success', 'Proyecto cerrado y protegido en modo solo lectura.');
    }

    private const TECHNICAL_CLASSIFICATIONS = ['tecnico_ingenieria', 'operativo_instalaciones'];

    private function onboardingProjects(Request $request): Builder
    {
        $user = $request->user();
        abort_unless($user && $user->is_active, 403);

        return Project::query()->when(
            ! $user->roles()->whereIn('slug', ['admin_global', 'project_manager', 'encargado_proyecto'])->exists(),
            fn (Builder $query) => $query->whereHas('assignments', fn (Builder $assignments) => $assignments
                ->where('user_id', $user->id)->where('is_active', true)),
        );
    }

    public function onboarding(Request $request, ?Project $project = null): InertiaResponse
    {
        $query = $this->onboardingProjects($request);
        $projects = (clone $query)->with('status')->orderBy('name')->orderBy('id')
            ->get(['id', 'code', 'name', 'status_id']);
        $request->validate(['project_id' => ['nullable', 'integer', 'min:1']]);
        $id = $project?->getKey() ?? $request->input('project_id') ?? $projects->first()?->id;
        $selected = null;
        if ($id !== null) {
            $selected = (clone $query)->whereKey($id)->first();
            abort_unless($selected, 403, 'No tienes acceso a esta obra.');
            $selected = $selected->load([
                'status',
                'assignments' => fn (HasMany $assignments) => $assignments->where('is_active', true)->with('user:id,name', 'user.roles'),
            ]);
        }
        $counts = $selected?->tasks()->select('status')->selectRaw('COUNT(*) AS total')->groupBy('status')->pluck('total', 'status') ?? collect();
        $documents = $selected?->documents()->whereIn('classification', self::TECHNICAL_CLASSIFICATIONS)->latest()->get() ?? collect();
        $reports = $selected?->dailyReports()->where('report_date', '>=', now()->subDays(7)->toDateString())
            ->where('report_date', '<=', now()->toDateString())
            ->with(['reporter:id,name', 'evidences'])->orderByDesc('report_date')->orderByDesc('id')->get() ?? collect();
        foreach ($reports as $report) {
            foreach ($report->evidences as $evidence) {
                $evidence->setAttribute('url', Storage::disk('public')->url($evidence->photo_evidence_path));
            }
        }

        return Inertia::render('OnboardingExpress', [
            'projects' => $projects,
            'project' => $selected ? [
                ...$selected->only(['id', 'code', 'sap_id', 'hubspot_id', 'name', 'client_name', 'address', 'latitude', 'longitude', 'status_id', 'progress_percentage', 'start_date', 'end_date']),
                'status' => $selected->status,
                'assignments' => $selected->assignments,
            ] : null,
            'technicalDocuments' => $documents->map(fn (Document $document) => [
                ...$document->only(['id', 'project_id', 'file_name', 'file_size_bytes', 'mime_type', 'classification', 'source', 'created_at']),
                'download_url' => route('projects.onboarding.documents.download', ['project' => $selected->id, 'document' => $document->id]),
            ]),
            'kanbanSummary' => [
                'counts' => collect(Task::STATUSES)->mapWithKeys(fn (string $status) => [$status => (int) ($counts[$status] ?? 0)]),
                'tasks' => $selected?->tasks()->where(fn (Builder $tasks) => $tasks->where('priority', 'alta')->orWhere('status', 'en_progreso'))
                    ->with('assignee:id,name')->orderBy('due_date')->orderBy('id')->get() ?? [],
            ],
            'pendingDocuments' => $selected?->pendingDocuments()->where('status', 'pendiente')
                ->with('responsibleUser:id,name')->orderBy('due_date')->orderBy('id')
                ->get(['id', 'project_id', 'title', 'due_date', 'responsible_user_id', 'status']) ?? [],
            'weeklyReports' => $reports,
            'recentNodes' => $selected?->nodeVerifications()->with('verifier:id,name')
                ->orderByDesc('verified_at')->orderByDesc('id')->limit(20)->get() ?? [],
        ]);
    }

    public function downloadOnboardingDocument(Request $request, Project $project, int $document): StreamedResponse
    {
        abort_unless($this->onboardingProjects($request)->whereKey($project->id)->exists(), 403);
        $record = $project->documents()->whereIn('classification', self::TECHNICAL_CLASSIFICATIONS)->findOrFail($document);
        $disk = Storage::disk($record->source === 'manual_upload' ? 'public' : 'local');
        abort_unless($disk->exists($record->file_path), 404, 'Archivo no disponible.');

        return $disk->download($record->file_path, $record->file_name);
    }

    public function panel(Request $request): InertiaResponse
    {
        $user = $request->user();

        return Inertia::render('ProyectosPM', [
            'projects' => $this->panelProjects()->latest()->get(),
            'statuses' => ProjectStatus::whereIn('code', [
                'NA', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13',
            ])->orderBy('code')->get(),
            'fieldUsers' => User::where('is_active', true)
                ->whereHas('roles', fn (Builder $query) => $query->whereIn('slug', ['lider_cuadrilla', 'apoyo_tecnico']))
                ->with('roles')->orderBy('name')->get(['id', 'name']),
            'permissions' => [
                ...ModuleAccess::permissions($user),
                'can_assign_crew' => $user->is_active && $user->roles()->whereIn('slug', ['project_manager', 'admin_global'])->exists(),
                'can_assign_manager' => $user->is_active && ! $user->hasRole('project_manager') && $user->hasRole('director_operaciones'),
                'can_create_project' => false,
            ],
        ]);
    }

    private function panelProjects(): Builder
    {
        return Project::with(['status', 'creator', 'assignments.user.roles', 'latestDailyReport.reporter'])
            ->withCount([
                'tasks',
                'nodeVerifications as verified_nodes_count' => fn (Builder $query) => $query->whereIn('status', ['verificado', 'aprobado']),
            ]);
    }

    public function createClientPortalLink(Request $request, int $id): JsonResponse
    {
        abort_unless($request->user()->roles()->whereIn('slug', [
            'admin_global', 'director_operaciones', 'project_manager', 'encargado_proyecto',
        ])->exists(), 403, 'No tienes permiso para generar el enlace del cliente.');

        Project::findOrFail($id);
        $expiresAt = now()->addDays(7);

        return response()->json([
            'portal_url' => URL::temporarySignedRoute('projects.client-portal', $expiresAt, ['id' => $id]),
            'portal_page_url' => URL::temporarySignedRoute('projects.conformity.portal', $expiresAt, ['id' => $id]),
            'expires_at' => $expiresAt->toIso8601String(),
        ]);
    }

    public function showClientPortal(Request $request, int $id): JsonResponse
    {
        return response()->json($this->clientPortalData($request, $id));
    }

    public function showClientPortalPage(Request $request, int $id): InertiaResponse
    {
        return Inertia::render('PortalCliente', $this->clientPortalData($request, $id));
    }

    private function clientPortalData(Request $request, int $id): array
    {
        $project = Project::with(['status', 'conformity'])->findOrFail($id);
        $report = $project->dailyReports()
            ->where('status', 'aprobado')->whereNotNull('audited_by')
            ->with(['reporter:id,name', 'evidences'])
            ->orderByDesc('report_date')->orderByDesc('id')->first();
        $expiresAt = CarbonImmutable::createFromTimestamp(
            (int) $request->query('expires', now()->addDays(7)->timestamp)
        );

        return [
            'project' => [
                ...$project->only(['id', 'code', 'name', 'client_name', 'address', 'progress_percentage', 'start_date', 'end_date']),
                'status' => $project->status?->only(['id', 'code', 'name']),
            ],
            'latest_validated_report' => $report ? [
                ...$report->only(['id', 'report_date', 'work_hours', 'progress_increment', 'summary_activities', 'status']),
                'reporter' => $report->reporter?->only(['name']),
                'pdf_url' => URL::temporarySignedRoute('daily-reports.shared.pdf', $expiresAt, ['id' => $report->id]),
                'evidences' => $report->evidences->map(fn ($evidence): array => [
                    'id' => $evidence->id,
                    'caption' => $evidence->caption,
                    'url' => url(Storage::disk('public')->url($evidence->photo_evidence_path)),
                ]),
            ] : null,
            'conformity' => $project->conformity?->only(['id', 'daily_report_id', 'client_comments', 'signed_at']),
            'sign_url' => $project->conformity ? null : URL::temporarySignedRoute('projects.conformity.sign', $expiresAt, ['id' => $id]),
        ];
    }

    public function signConformity(Request $request, int $id): JsonResponse
    {
        Project::findOrFail($id);
        $validated = $request->validate([
            'client_comments' => ['nullable', 'string'],
            'signature_image' => ['required', 'file', 'image', 'mimes:jpeg,png,jpg', 'max:5120'],
        ]);
        $signature = $request->file('signature_image');
        $signatureHash = hash_file('sha256', $signature->getRealPath());
        abort_if($signatureHash === false, 500, 'No se pudo procesar la firma.');
        $path = null;

        try {
            $project = DB::transaction(function () use ($id, $validated, $signature, $signatureHash, &$path): Project {
                $project = Project::lockForUpdate()->findOrFail($id);
                abort_if($project->conformity()->exists(), 409, 'El proyecto ya tiene una conformidad registrada.');

                $report = $project->dailyReports()
                    ->where('status', 'aprobado')->whereNotNull('audited_by')
                    ->orderByDesc('report_date')->orderByDesc('id')->first();
                $status = ProjectStatus::firstOrCreate(
                    ['code' => 'FLOW-13'],
                    ['name' => 'Conformidad recibida']
                );

                $storedPath = Storage::disk('local')->putFileAs(
                    'conformities/'.$project->id,
                    $signature,
                    Str::uuid().'.'.$signature->extension()
                );
                abort_if($storedPath === false, 500, 'No se pudo guardar la firma.');
                $path = $storedPath;

                $project->conformity()->create([
                    'daily_report_id' => $report?->id,
                    'client_comments' => $validated['client_comments'] ?? null,
                    'signature_image_path' => $path,
                    'signature_sha256' => $signatureHash,
                    'signed_at' => now(),
                ]);
                $project->update(['status_id' => $status->id]);

                return $project;
            });
        } catch (Throwable $exception) {
            if ($path !== null) {
                Storage::disk('local')->delete($path);
            }

            throw $exception;
        }

        $project->load(['status', 'conformity']);
        Log::info('Conformidad del cliente recibida.', [
            'project_id' => $project->id,
            'status_id' => $project->status_id,
            'signature_sha256' => $signatureHash,
            'signed_at' => $project->conformity->signed_at->toIso8601String(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Conformidad recibida correctamente.',
            'data' => [
                'id' => $project->id,
                'code' => $project->code,
                'status_id' => $project->status_id,
                'status' => $project->status->only(['id', 'code', 'name']),
                'conformity' => $project->conformity->only(['id', 'daily_report_id', 'client_comments', 'signed_at']),
            ],
        ]);
    }

    /**
     * Display a listing of the resource.
     */
    public function index(): JsonResponse
    {
        $projects = $this->panelProjects()->latest()->get();

        return response()->json($projects);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(): never
    {
        abort(403, 'Los proyectos se crean mediante las integraciones autorizadas.');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request): never
    {
        abort(403, 'Los proyectos se crean mediante las integraciones autorizadas.');
    }

    /**
     * Display the specified resource.
     */
    public function show(Project $project)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Project $project)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Project $project)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Project $project)
    {
        //
    }
}
