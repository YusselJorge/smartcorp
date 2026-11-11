<?php

namespace App\Http\Controllers;

use App\Models\NodeVerification;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class NodeVerificationController extends Controller
{
    public function index(int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);

        return response()->json($project->nodeVerifications()->with(['verifier:id,name', 'auditor:id,name'])->orderBy('id')->get());
    }

    public function auditNode(Request $request, int $id): JsonResponse
    {
        abort_unless(
            $request->user()->hasRole('auditor_proyecto') || $request->user()->hasRole('admin_global'),
            403,
            'No tienes permiso para auditar nodos.'
        );

        $node = NodeVerification::findOrFail($id);
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(NodeVerification::AUDIT_STATUSES)],
            'auditor_comments' => ['nullable', 'string'],
        ]);

        $node->update([
            ...$validated,
            'audited_by' => $request->user()->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Auditoría del nodo registrada correctamente.',
            'data' => $node->fresh()->load(['verifier:id,name', 'auditor:id,name']),
        ]);
    }
}
