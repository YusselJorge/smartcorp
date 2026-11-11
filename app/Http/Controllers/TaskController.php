<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    public function index(int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);

        return response()->json($project->tasks()->with('assignee:id,name')->oldest()->get());
    }

    public function store(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'assigned_to' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'priority' => ['nullable', Rule::in(['baja', 'media', 'alta', 'urgente'])],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $task = $project->tasks()->create([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'assigned_to' => $validated['assigned_to'],
            'status' => 'por_hacer',
            'priority' => $validated['priority'] ?? 'media',
            'due_date' => $validated['due_date'] ?? null,
            'created_by' => $request->user()->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Tarea creada correctamente.',
            'data' => $task->fresh()->load('assignee:id,name'),
        ], 201);
    }

    public function kanbanBoard(int $projectId): Response
    {
        $project = Project::query()
            ->with(['tasks' => fn ($query) => $query->with('assignee:id,name')->oldest()])
            ->findOrFail($projectId);

        $tasks = collect(Task::STATUSES)->mapWithKeys(fn (string $status): array => [
            $status => $project->tasks
                ->where('status', $status)
                ->values(),
        ]);

        return Inertia::render('KanbanBoard', [
            'project' => $project,
            'tasks' => $tasks,
        ]);
    }

    public function updateStatus(Request $request, int $taskId): JsonResponse|RedirectResponse
    {
        $task = Task::query()->findOrFail($taskId);
        $validator = Validator::make($request->all(), [
            'status' => ['required', 'string', Rule::in(Task::STATUSES)],
        ]);

        if ($validator->fails()) {
            if ($request->header('X-Inertia')) {
                return to_route('projects.kanban', ['id' => $task->project_id], 303)
                    ->withErrors($validator);
            }

            return response()->json([
                'message' => 'El estado seleccionado no es válido.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $validated = $validator->validated();

        $task->update(['status' => $validated['status'],
            'completed_at' => $validated['status'] === 'terminado' ? ($task->completed_at ?? now()) : null,
        ]);

        if ($request->header('X-Inertia')) {
            return to_route('projects.kanban', ['id' => $task->project_id], 303);
        }

        return response()->json([
            'success' => true,
            'message' => 'Estado de la tarea actualizado.',
            'data' => $task->fresh(),
        ]);
    }
}
