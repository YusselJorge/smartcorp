<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\PendingDocument;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Task;
use App\Models\User;
use App\Support\ModuleAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class DocumentController extends Controller
{
    public function index(Request $request): Response
    {
        $documents = $this->inbox($request)->get();

        return Inertia::render('DocumentWorkspace', [
            'documents' => $documents,
            'projects' => $this->projectsFor($request)->orderBy('name')->get(['id', 'code', 'name']),
        ]);
    }

    public function workspace(Request $request): Response
    {
        $projects = $this->projectsFor($request)->with('status')->orderBy('name')->get();
        $request->validate(['project_id' => ['nullable', 'integer']]);
        $selected = $request->filled('project_id')
            ? $projects->firstWhere('id', (int) $request->project_id) : $projects->first();
        abort_if($request->filled('project_id') && ! $selected, 403);

        return Inertia::render('ProjectManagerWorkspace', [
            'projects' => $projects,
            'selectedProject' => $selected,
            'unclassifiedDocuments' => $this->inbox($request)->get(),
            'projectDocuments' => $selected?->documents()->where('classification', '!=', 'no_clasificado')->latest()->get() ?? [],
            'pendingDocuments' => $selected?->pendingDocuments()->with(['responsibleUser:id,name', 'deliveredDocument'])->orderBy('due_date')->orderBy('id')->get() ?? [],
            'tasks' => $selected?->tasks()->with('assignee:id,name')->whereIn('status', Task::STATUSES)->orderBy('id')->get() ?? [],
            'assignableUsers' => User::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function unclassified(Request $request): JsonResponse
    {
        return response()->json($this->inbox($request)->get());
    }

    public function classify(Request $request, int $id): JsonResponse
    {
        $this->projectsFor($request);
        $document = Document::findOrFail($id);
        if (! $request->has('project_id') && $document->project_id) {
            $request->merge(['project_id' => $document->project_id]);
        }
        $this->classifyDocument($request, $document);

        return response()->json(['success' => true, 'data' => $document->fresh()]);
    }

    public function classifyDocument(Request $request, Document $document): JsonResponse|RedirectResponse
    {
        $this->projectsFor($request);
        if ($document->project_id) {
            $this->projectAccess($request, $document->project_id);
        }
        $validated = $request->validate([
            'project_id' => ['required', 'integer', 'exists:projects,id'],
            'classification' => ['required', Rule::in(Document::CLASSIFICATIONS)],
        ]);
        $this->projectAccess($request, $validated['project_id']);
        $document->update([
            ...$validated, 'classified_by' => $request->user()->id, 'classified_at' => now(),
        ]);

        return $this->result($request, $document->fresh());
    }

    public function upload(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        $this->projectAccess($request, $project->id);
        $data = $request->validate([
            'file' => ['required', 'file', 'mimes:pdf,doc,docx,xls,xlsx,jpg,jpeg,png,txt', 'max:20480'],
            'classification' => ['required', Rule::in(Document::CLASSIFICATIONS)],
        ]);
        $file = $request->file('file');
        $path = $file->store('documents', 'public');
        abort_if($path === false, 500, 'No se pudo guardar el archivo.');
        try {
            $document = $project->documents()->create([
                'file_name' => $file->getClientOriginalName(), 'file_path' => $path,
                'file_size_bytes' => $file->getSize(), 'mime_type' => $file->getMimeType(),
                'source' => 'manual_upload', 'classification' => $data['classification'],
                'classified_by' => $request->user()->id, 'classified_at' => now(),
            ]);
        } catch (Throwable $error) {
            Storage::disk('public')->delete($path);
            throw $error;
        }

        return $this->result($request, $document, 201);
    }

    public function storePending(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        $this->projectAccess($request, $project->id);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'due_date' => ['required', 'date_format:Y-m-d'],
            'responsible_user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
        ]);

        return $this->result($request, PendingDocument::create([
            ...$data, 'project_id' => $project->id, 'created_by' => $request->user()->id, 'status' => 'pendiente',
        ]), 201);
    }

    public function pendingStatus(Request $request, PendingDocument $pendingDocument): JsonResponse|RedirectResponse
    {
        $this->projectAccess($request, $pendingDocument->project_id);
        $data = $request->validate([
            'status' => ['required', Rule::in(['pendiente', 'entregado', 'rechazado'])],
            'delivered_document_id' => ['nullable', 'integer', Rule::exists('documents', 'id')->where('project_id', $pendingDocument->project_id)],
        ]);
        $pendingDocument->update($data);

        return $this->result($request, $pendingDocument->fresh()->load(['responsibleUser:id,name', 'deliveredDocument']));
    }

    public function storeTask(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        $this->projectAccess($request, $project->id);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'], 'description' => ['nullable', 'string'],
            'priority' => ['required', Rule::in(['baja', 'media', 'alta', 'urgente'])],
            'assigned_to' => ['nullable', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
        ]);

        return $this->result($request, $project->tasks()->create([
            ...$data, 'created_by' => $request->user()->id, 'status' => 'por_hacer',
        ]), 201);
    }

    public function taskStatus(Request $request, Task $task): JsonResponse|RedirectResponse
    {
        $this->projectAccess($request, $task->project_id);
        $data = $request->validate(['status' => ['required', Rule::in(Task::STATUSES)]]);
        $task->update([...$data, 'completed_at' => $data['status'] === 'terminado' ? ($task->completed_at ?? now()) : null]);

        return $this->result($request, $task->fresh());
    }

    public function requestAudit(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        $this->projectAccess($request, $project->id);
        DB::transaction(function () use ($project): void {
            $locked = Project::whereKey($project->id)->lockForUpdate()->firstOrFail();
            abort_unless($locked->dailyReports()->exists() || $locked->nodeVerifications()->whereNotNull('photo_evidence_path')->exists(), 422, 'Registra un reporte o evidencia antes de solicitar auditoría.');
            $status = ProjectStatus::where('code', '09')->firstOrFail();
            $locked->update(['status_id' => $status->id]);
        });

        return $this->result($request, $project->fresh()->load('status'));
    }

    private function projectsFor(Request $request): Builder
    {
        abort_unless(ModuleAccess::allows($request->user(), 'document_workspace'), 403);

        return Project::query()->when(! $request->user()->hasRole('admin_global'), fn (Builder $query) => $query
            ->whereHas('assignments', fn (Builder $assignments) => $assignments
                ->where('user_id', $request->user()->id)->where('project_role', 'encargado_proyecto')->where('is_active', true)));
    }

    public function projectAccess(Request $request, int $id): void
    {
        abort_unless($this->projectsFor($request)->whereKey($id)->exists(), 403);
    }

    private function inbox(Request $request): Builder
    {
        $projects = $this->projectsFor($request)->select('projects.id');

        return Document::with('project')->where('classification', 'no_clasificado')
            ->whereIn('source', ['imap_email', 'hubspot_crm'])
            ->when(! $request->user()->hasRole('admin_global'), fn (Builder $query) => $query
                ->where(fn (Builder $documents) => $documents->whereNull('project_id')->orWhereIn('project_id', $projects)))
            ->latest();
    }

    private function result(Request $request, mixed $data, int $status = 200): JsonResponse|RedirectResponse
    {
        return $request->expectsJson()
            ? response()->json(['success' => true, 'data' => $data], $status)
            : back()->with('success', 'Cambios guardados correctamente.');
    }
}
