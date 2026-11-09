<?php

namespace App\Http\Controllers;

use App\Models\DailyReport;
use App\Models\MaterialRequest;
use App\Models\NodeVerification;
use App\Models\PendingDocument;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Throwable;

class OperationsController extends Controller
{
    public function storeUser(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users'],
            'password' => ['required', 'string', 'min:8'],
            'role_slugs' => ['nullable', 'array'],
            'role_slugs.*' => ['string', 'exists:roles,slug'],
        ]);

        $user = DB::transaction(function () use ($validated): User {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => bcrypt($validated['password']),
                'is_active' => true,
            ]);

            if (! empty($validated['role_slugs'])) {
                $roleIds = Role::whereIn('slug', $validated['role_slugs'])->pluck('id');
                $user->roles()->sync($roleIds);
            }

            return $user;
        });

        $user->append('role_slugs');

        return response()->json([
            'message' => 'Usuario creado exitosamente',
            'user' => $user,
        ], 201);
    }

    public function updateUserRoles(Request $request, int $userId): JsonResponse
    {
        $validated = $request->validate([
            'role_slugs' => ['required', 'array'],
            'role_slugs.*' => ['string', 'exists:roles,slug'],
        ]);

        $user = User::findOrFail($userId);
        $roleIds = Role::whereIn('slug', $validated['role_slugs'])->pluck('id');

        DB::transaction(function () use ($user, $roleIds): void {
            $user->roles()->sync($roleIds);
        });

        return response()->json(['message' => 'Roles actualizados correctamente']);
    }

    public function getMaterialRequests(int $projectId): JsonResponse
    {
        Project::findOrFail($projectId);

        return response()->json(
            MaterialRequest::where('project_id', $projectId)
                ->with('materialRequestItems')
                ->orderByDesc('id')
                ->get()
        );
    }

    public function updateMaterialStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:surtido,rechazado'],
        ]);
        $materialRequest = MaterialRequest::findOrFail($id);
        $materialRequest->update(['status' => $validated['status']]);

        return response()->json([
            'success' => true,
            'data' => $materialRequest->fresh()->load('materialRequestItems'),
        ]);
    }

    public function getPendingDocuments(int $projectId): JsonResponse
    {
        Project::findOrFail($projectId);

        return response()->json(
            PendingDocument::where('project_id', $projectId)
                ->with('responsibleUser:id,name')
                ->orderBy('due_date')
                ->orderBy('id')
                ->get()
        );
    }

    public function storePendingDocument(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'due_date' => ['required', 'date_format:Y-m-d'],
            'responsible_user_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        abort_unless(User::whereKey(1)->exists(), 409, 'El usuario de pruebas con ID 1 no existe.');

        $document = PendingDocument::create([
            'project_id' => $project->id,
            'title' => $validated['title'],
            'due_date' => $validated['due_date'],
            'responsible_user_id' => $validated['responsible_user_id'],
            'created_by' => 1,
            'status' => 'pendiente',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Requerimiento documental creado correctamente.',
            'data' => $document->fresh(),
        ], 201);
    }

    public function signConformity(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        $validated = $request->validate([
            'signature' => ['required', 'string', 'max:65535'],
        ]);

        // La firma se conserva temporalmente; el log registra solamente su huella.
        $signature = $validated['signature'];

        DB::transaction(function () use ($project, $signature): void {
            // El paso 13 del flujo no equivale necesariamente al ID 13 de la tabla.
            $status = ProjectStatus::firstOrCreate(
                ['code' => 'FLOW-13'],
                ['name' => 'Conformidad recibida']
            );

            $project->update(['status_id' => $status->id]);

            Log::info('Conformidad del cliente recibida.', [
                'project_id' => $project->id,
                'status_id' => $status->id,
                'signature_sha256' => hash('sha256', $signature),
                'signed_at' => now()->toIso8601String(),
            ]);
        });

        return response()->json([
            'success' => true,
            'message' => 'Conformidad recibida correctamente.',
            'data' => $project->fresh()->load('status'),
        ]);
    }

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
