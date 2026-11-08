<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\JsonResponse;

class NodeVerificationController extends Controller
{
    public function index(int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);

        return response()->json($project->nodeVerifications()->with('verifier:id,name')->orderBy('id')->get());
    }
}
