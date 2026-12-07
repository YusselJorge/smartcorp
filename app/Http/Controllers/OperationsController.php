<?php

namespace App\Http\Controllers;

use App\Models\DailyReport;
use App\Models\MaterialRequest;
use App\Models\NodeVerification;
use App\Models\PendingDocument;
use App\Models\Project;
use App\Models\Role;
use App\Models\User;
use App\Rules\ShortEvidenceVideo;
use App\Support\KanbanAccess;
use App\Support\UserRoles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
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
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'phone' => ['nullable', 'string', 'max:30'],
            'role_slugs' => ['nullable', 'array'],
            'role_slugs.*' => ['string', 'exists:roles,slug'],
        ]);

        $user = DB::transaction(function () use ($validated): User {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => bcrypt($validated['password']),
                'is_active' => true,
                'department_id' => $validated['department_id'] ?? null,
                'phone' => $validated['phone'] ?? null,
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

        UserRoles::sync($request->user(), $userId, $roleIds->all());

        return response()->json(['message' => 'Roles actualizados correctamente']);
    }

    public function getMaterialRequests(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        if (! $request->user()->hasRole('almacen')) {
            KanbanAccess::authorize($request->user(), $project);
        }

        return response()->json(
            MaterialRequest::where('project_id', $projectId)
                ->with('materialRequestItems')
                ->orderByDesc('id')
                ->get()
        );
    }

    public function storeMaterialRequest(Request $request, int $projectId): JsonResponse|RedirectResponse
    {
        // Preserve the old warehouse payload while using the same authorization and transaction.
        if (is_array($request->input('items'))) {
            $request->merge(['items' => array_map(fn ($item) => is_array($item) ? [
                'item_name' => $item['item_name'] ?? $item['material_name'] ?? null,
                'quantity_requested' => $item['quantity_requested'] ?? $item['quantity'] ?? null,
                'part_number' => $item['part_number'] ?? null,
                'unit' => $item['unit'] ?? null,
            ] : $item, $request->input('items'))]);
        }

        return app(MaterialRequestController::class)->store($request, Project::findOrFail($projectId));
    }

    public function updateMaterialStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:surtido,rechazado'],
        ]);
        $materialRequest = DB::transaction(function () use ($id, $validated) {
            $material = MaterialRequest::lockForUpdate()->findOrFail($id);
            abort_unless(in_array($material->status, ['solicitado', 'autorizado'], true), 409, 'La solicitud ya fue atendida.');
            $material->update(['status' => $validated['status']]);

            return $material;
        });

        return response()->json([
            'success' => true,
            'data' => $materialRequest->fresh()->load(['project', 'materialRequestItems']),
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
        app(DocumentController::class)->projectAccess($request, $projectId);
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'due_date' => ['required', 'date_format:Y-m-d'],
            'responsible_user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
        ]);

        $document = PendingDocument::create([
            'project_id' => $project->id,
            'title' => $validated['title'],
            'due_date' => $validated['due_date'],
            'responsible_user_id' => $validated['responsible_user_id'],
            'created_by' => $request->user()->id,
            'status' => 'pendiente',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Requerimiento documental creado correctamente.',
            'data' => $document->fresh(),
        ], 201);
    }

    public function storeNode(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        // Conserva el nombre "photo" para los clientes anteriores.
        $evidenceField = $request->has('photo') && ! $request->has('evidence') ? 'photo' : 'evidence';
        $validated = $request->validate([
            'node_label' => ['required', 'string', 'max:255'],
            'cable_meters' => ['required', 'numeric', 'between:-99999999.99,99999999.99'],
            $evidenceField => $this->evidenceRules(),
        ]);

        $photoPath = $this->storeEvidence($request->file($evidenceField), $project->id);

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
            Storage::disk('public')->delete($photoPath);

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
                ->with(['reporter:id,name', 'auditor:id,name', 'approver:id,name', 'evidences'])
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
            'evidences' => ['required_without:evidence', 'array', 'min:1'],
            'evidences.*' => ['required', 'array:file,caption'],
            'evidences.*.file' => $this->evidenceRules(),
            'evidences.*.caption' => ['nullable', 'string', 'max:255'],
            'evidence' => ['prohibits:evidences', ...$this->evidenceRules('required_without:evidences')],
        ]);

        // Compatibilidad con el contrato anterior de una sola evidencia.
        $evidences = $validated['evidences'] ?? [['file' => $validated['evidence']]];
        $paths = [];

        try {
            $report = DB::transaction(function () use ($project, $request, $validated, $evidences, &$paths): DailyReport {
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

                foreach ($evidences as $evidence) {
                    $path = $this->storeEvidence($evidence['file'], $project->id);
                    $paths[] = $path;
                    $report->evidences()->create([
                        'photo_evidence_path' => $path,
                        'caption' => $evidence['caption'] ?? null,
                    ]);
                }

                return $report;
            });
        } catch (Throwable $exception) {
            if ($paths !== []) {
                Storage::disk('public')->delete($paths);
            }

            throw $exception;
        }

        return response()->json([
            'success' => true,
            'message' => 'Reporte diario registrado correctamente.',
            'data' => $report->fresh()->load('evidences'),
        ], 201);
    }

    private function evidenceRules(string $presence = 'required'): array
    {
        return [
            'bail', $presence, 'file',
            'mimes:jpeg,png,jpg,mp4,mov,avi',
            'extensions:jpeg,png,jpg,mp4,mov,avi',
            'max:76800',
            new ShortEvidenceVideo,
        ];
    }

    private function storeEvidence(UploadedFile $file, int $projectId): string
    {
        // La extensión ya fue validada; el UUID evita colisiones de nombres.
        $filename = Str::uuid().'.'.$file->getClientOriginalExtension();
        $path = Storage::disk('public')->putFileAs('evidences/'.$projectId, $file, $filename);

        abort_if($path === false, 500, 'No se pudo guardar la evidencia.');

        return $path;
    }
}
