<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Task;
use App\Support\KanbanAccess;
use App\Support\ModuleAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    public function index(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        KanbanAccess::authorize($request->user(), $project);

        return response()->json($project->tasks()->with('assignee:id,name')->oldest()->get());
    }

    public function store(Request $request, int $projectId): JsonResponse
    {
        $project = Project::findOrFail($projectId);
        KanbanAccess::authorize($request->user(), $project);
        abort_unless(KanbanAccess::canAssign($request->user()), 403);
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'assigned_to' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'priority' => ['nullable', Rule::in(['baja', 'media', 'alta', 'urgente'])],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
        ]);
        $this->validateAssignee($project, $validated['assigned_to']);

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

    public function kanbanBoard(Request $request, ?Project $project = null): Response
    {
        $request->validate(['project_id' => ['nullable', 'integer', 'exists:projects,id']]);
        $projects = KanbanAccess::projects($request->user())->with('status')->orderBy('code')
            ->get(['id', 'code', 'name', 'client_name', 'status_id', 'is_locked']);
        $selectedId = $project?->id ?? $request->integer('project_id');
        $project = $selectedId ? $projects->firstWhere('id', $selectedId) : $projects->first();
        abort_if($selectedId && ! $project, 403);

        return Inertia::render('KanbanBoard', [
            'projects' => $projects,
            'project' => $project,
            'tasks' => $project?->tasks()->with('assignee:id,name')->whereIn('status', Task::STATUSES)
                ->orderByRaw("CASE priority WHEN 'urgente' THEN 0 WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END")
                ->orderByRaw('due_date ASC NULLS LAST')->orderBy('id')->get() ?? [],
            'crewMembers' => $project ? KanbanAccess::crew($project)->orderBy('name')->get(['id', 'name']) : [],
            'materialRequests' => $project?->materialRequests()->with('items')->latest('id')->limit(30)->get() ?? [],
            'permissions' => array_merge(ModuleAccess::permissions($request->user()), [
                'can_assign_tasks' => $project !== null && ! $project->is_locked && KanbanAccess::canAssign($request->user()),
                'can_create_tasks' => $project !== null && ! $project->is_locked && KanbanAccess::canAssign($request->user()),
                'can_request_materials' => $project !== null && ! $project->is_locked && KanbanAccess::canRequest($request->user()),
            ]),
        ]);
    }

    public function assign(Request $request, Project $project, Task $task): JsonResponse|RedirectResponse
    {
        KanbanAccess::authorize($request->user(), $project);
        abort_unless(KanbanAccess::canAssign($request->user()), 403);
        abort_unless($task->project_id === $project->id, 404);
        $data = $request->validate(['assigned_to' => ['required', 'integer', 'exists:users,id']]);
        $this->validateAssignee($project, $data['assigned_to']);
        $task->update(['assigned_to' => $data['assigned_to']]);

        return $this->taskResponse($request, $task);
    }

    public function status(Request $request, Project $project, Task $task): JsonResponse|RedirectResponse
    {
        KanbanAccess::authorize($request->user(), $project);
        abort_unless($task->project_id === $project->id, 404);

        return $this->updateStatus($request, $task->id);
    }

    private function validateAssignee(Project $project, int $userId): void
    {
        if (! KanbanAccess::crew($project)->whereKey($userId)->exists()) {
            throw ValidationException::withMessages(['assigned_to' => 'El responsable debe pertenecer a la cuadrilla activa de esta obra.']);
        }
    }

    public function updateStatus(Request $request, int $taskId): JsonResponse|RedirectResponse
    {
        $task = Task::query()->findOrFail($taskId);
        KanbanAccess::authorize($request->user(), $task->project);
        abort_unless(KanbanAccess::canAssign($request->user()) || $task->assigned_to === $request->user()->id, 403);
        $validator = Validator::make($request->all(), [
            'status' => ['required', 'string', Rule::in(Task::STATUSES)],
        ]);

        if ($validator->fails()) {
            if ($request->header('X-Inertia')) {
                return to_route('projects.kanban', ['project' => $task->project_id], 303)
                    ->withErrors($validator);
            }

            return response()->json([
                'message' => 'El estado seleccionado no es válido.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $validated = $validator->validated();

        $task = DB::transaction(function () use ($request, $taskId, $validated) {
            $task = Task::lockForUpdate()->findOrFail($taskId);
            if (! KanbanAccess::canAssign($request->user())) {
                abort_unless($task->assigned_to === $request->user()->id, 403);
                $next = ['por_hacer' => 'en_progreso', 'en_progreso' => 'terminado'];
                if ($validated['status'] !== $task->status && ($next[$task->status] ?? null) !== $validated['status']) {
                    throw ValidationException::withMessages(['status' => 'Solo puedes avanzar al siguiente estado de tu tarea.']);
                }
            }
            $task->update(['status' => $validated['status'],
                'completed_at' => $validated['status'] === 'terminado' ? ($task->completed_at ?? now()) : null,
            ]);

            return $task;
        });

        return $this->taskResponse($request, $task);
    }

    private function taskResponse(Request $request, Task $task): JsonResponse|RedirectResponse
    {
        if (! $request->expectsJson() || $request->header('X-Inertia')) {
            return to_route('projects.kanban', ['project' => $task->project_id], 303);
        }

        return response()->json([
            'success' => true,
            'message' => 'Estado de la tarea actualizado.',
            'data' => $task->fresh()->load('assignee:id,name'),
        ]);
    }
}
