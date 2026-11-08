<?php

namespace App\Http\Controllers;

use App\Models\PendingDocument;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PendingDocumentController extends Controller
{
    public function store(Request $request, int $id): JsonResponse
    {
        $project = Project::findOrFail($id);
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'due_date' => ['required', 'date_format:Y-m-d'],
            'responsible_user_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        $pendingDocument = PendingDocument::create([
            'project_id' => $project->id,
            'title' => $validated['title'],
            'due_date' => $validated['due_date'],
            'responsible_user_id' => $validated['responsible_user_id'],
            'status' => 'pendiente',
            'created_by' => $request->user()->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Requerimiento documental creado correctamente.',
            'data' => $pendingDocument,
        ], 201);
    }
}
