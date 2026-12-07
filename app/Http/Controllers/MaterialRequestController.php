<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Support\KanbanAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MaterialRequestController extends Controller
{
    public function store(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        KanbanAccess::authorize($request->user(), $project);
        abort_unless(KanbanAccess::canRequest($request->user()), 403);
        $data = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.item_name' => ['required', 'string', 'max:255'],
            'items.*.part_number' => ['nullable', 'string', 'max:255'],
            'items.*.quantity_requested' => ['required', 'numeric', 'min:0.01', 'max:99999999.99', 'decimal:0,2'],
            'items.*.unit' => ['required', 'string', 'max:30'],
        ]);
        $material = DB::transaction(function () use ($request, $project, $data) {
            $material = $project->materialRequests()->create([
                'requester_id' => $request->user()->id, 'status' => 'solicitado',
            ]);
            foreach ($data['items'] as $item) {
                $material->items()->create([
                    'item_name' => $item['item_name'],
                    'part_number' => $item['part_number'] ?? null,
                    'quantity_requested' => $item['quantity_requested'],
                    'unit' => $item['unit'],
                ]);
            }

            return $material;
        });

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['data' => $material->load(['project:id,code,name', 'items', 'materialRequestItems'])], 201);
        }

        return to_route('projects.kanban', $project, 303)->with('success', 'Solicitud registrada.');
    }
}
