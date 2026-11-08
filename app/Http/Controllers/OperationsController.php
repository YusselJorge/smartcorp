<?php

namespace App\Http\Controllers;

use App\Models\DailyReport;
use App\Models\NodeVerification;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Throwable;

class OperationsController extends Controller
{
    public function storeNode(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        $validated = $request->validate([
            'node_label' => ['required', 'string', 'max:255'],
            'cable_meters' => ['required', 'numeric', 'between:-99999999.99,99999999.99'],
            'photo' => ['nullable', 'image', 'max:5120'],
        ]);

        $photoPath = null;

        if ($request->hasFile('photo')) {
            $photoPath = $request->file('photo')->store('nodes', 'public');

            abort_if($photoPath === false, 500, 'No se pudo guardar la evidencia fotográfica.');
        }

        try {
            $node = NodeVerification::create([
                'project_id' => $project->id,
                'node_label' => $validated['node_label'],
                'cable_meters' => $validated['cable_meters'],
                'photo_evidence_path' => $photoPath,
                'verified_by' => $request->user()->id,
                'status' => 'verificado',
                'verified_at' => now(),
            ]);
        } catch (Throwable $exception) {
            if ($photoPath !== null) {
                Storage::disk('public')->delete($photoPath);
            }

            throw $exception;
        }

        return response()->json([
            'success' => true,
            'message' => 'Verificación de nodo registrada correctamente.',
            'data' => $node->fresh()->load('verifier:id,name'),
        ], 201);
    }

    public function indexDailyReports(int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);

        return response()->json(
            $project->dailyReports()
                ->with(['reporter:id,name', 'auditor:id,name', 'approver:id,name'])
                ->orderByDesc('report_date')
                ->orderByDesc('id')
                ->get()
        );
    }

    public function storeDailyReport(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        $validated = $request->validate([
            'work_hours' => ['required', 'numeric', 'between:-999.99,999.99'],
            'progress_increment' => ['required', 'integer', 'between:-999,999'],
            'issues_encountered' => ['nullable', 'string'],
            'summary_activities' => ['required', 'string'],
            'report_date' => ['required', 'date'],
        ]);

        $report = DailyReport::create([
            'project_id' => $project->id,
            'reporter_id' => $request->user()->id,
            'report_date' => $validated['report_date'],
            'work_hours' => $validated['work_hours'],
            'progress_increment' => $validated['progress_increment'],
            'issues_encountered' => $validated['issues_encountered'] ?? null,
            'summary_activities' => $validated['summary_activities'],
            'status' => 'enviado',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Reporte diario registrado correctamente.',
            'data' => $report->fresh(),
        ], 201);
    }

    public function auditReport(Request $request, int $reportId): JsonResponse
    {
        $report = DailyReport::findOrFail($reportId);
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(DailyReport::AUDIT_STATUSES)],
        ]);

        $report->update([
            'status' => $validated['status'],
            'audited_by' => $request->user()->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Auditoría del reporte registrada correctamente.',
            'data' => $report->fresh(),
        ]);
    }
}
