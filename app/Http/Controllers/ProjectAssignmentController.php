<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\ProjectAssignment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProjectAssignmentController extends Controller
{
    public function store(Request $request, int $id): JsonResponse
    {
        $project = Project::query()->findOrFail($id);
        $validated = $request->validate([
            'user_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id')->where(fn ($query) => $query->where('is_active', true)),
            ],
        ]);

        $assignment = ProjectAssignment::create([
            'project_id' => $project->id,
            'user_id' => $validated['user_id'],
            'project_role' => 'encargado_proyecto',
            'assigned_by' => $request->user()->id,
            'assigned_at' => now(),
            'is_active' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Encargado asignado correctamente.',
            'data' => $assignment->load(['project', 'user', 'assigner']),
        ], 201);
    }
}
