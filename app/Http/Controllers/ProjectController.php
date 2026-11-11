<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\ProjectStatus;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Throwable;

class ProjectController extends Controller
{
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
        $projects = Project::with(['status', 'creator'])->latest()->get();

        return response()->json($projects);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        //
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
