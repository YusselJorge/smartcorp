<?php

use App\Http\Controllers\CrewController;
use App\Http\Controllers\DailyReportController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\WorkspaceController;
use App\Models\DailyReport;
use App\Models\NodeVerification;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// RUTAS PRINCIPALES DEL SISTEMA (NIVELES 1 AL 5)

Route::get('/', function (Request $request) {
    if (! $request->user()) {
        return Inertia::render('Home');
    }

    return redirect()->route('dashboard');
})->name('home');

Route::get('/shared/pdf/{id}', [DailyReportController::class, 'exportPdf'])
    ->whereNumber('id')->middleware(['signed', 'throttle:30,1'])
    ->name('daily-reports.shared.pdf');

Route::get('/proyectos/{id}/conformidad', [ProjectController::class, 'showClientPortalPage'])
    ->whereNumber('id')->middleware(['signed', 'throttle:30,1'])
    ->name('projects.conformity.portal');

Route::get('/portal-cliente', fn () => Inertia::render('PortalCliente'))->name('portal.cliente');
Route::get('/conformidad-cliente', fn () => Inertia::render('PortalCliente'))->name('conformidad.cliente');

Route::middleware('auth')->group(function () {
    // UI 1.1: Dashboard Director
    Route::get('/dashboard', [WorkspaceController::class, 'dashboard'])->name('dashboard');

    // UI 2.1: Panel del Project Manager
    Route::get('/proyectos', function () {
        return Inertia::render('ProyectosPM');
    })->name('proyectos.index');

    // UI 2.2: Workspace Encargado de Proyecto
    Route::get('/workspace/documentos', [DocumentController::class, 'index'])->name('documentos.index');
    Route::get('/workspace/encargado', [DocumentController::class, 'workspace'])->name('workspace.manager');
    Route::get('/workspace-encargado', function () {
        return Inertia::render('ProjectManagerWorkspace');
    })->name('workspace.encargado');

    // UI 3.2: PWA Líder de Cuadrilla (Reporte Diario)
    Route::get('/proyectos/{id}/reporte-diario', function (int $id) {
        $project = Project::findOrFail($id);

        return Inertia::render('ReporteDiario', [
            'project' => $project,
            'proyecto_id' => $id,
        ]);
    })->whereNumber('id')->middleware('module:field')->name('projects.daily_report');

    // UI 3.3: PWA Apoyo Técnico (Nodos)
    Route::get('/proyectos/{id}/nodos', function (int $id) {
        $project = Project::with('status')->findOrFail($id);
        $nodes = $project->nodeVerifications()->with('verifier:id,name')->orderByDesc('id')->get();

        return Inertia::render('NodeVerification', [
            'project' => $project,
            'initialNodes' => $nodes,
        ]);
    })->whereNumber('id')->middleware('module:field')->name('projects.nodes');

    Route::get('/verificacion-nodos', [WorkspaceController::class, 'nodes'])->middleware('module:field')->name('nodes.index');

    // UI 4.1: Almacén
    Route::get('/almacen', [WorkspaceController::class, 'warehouse'])->middleware('module:warehouse')->name('almacen');

    // UI 5.1: Administración Global y Directorio
    Route::get('/configuracion-global', function () {
        return Inertia::render('ConfiguracionGlobal');
    })->middleware('module:configuration')->name('configuracion.global');

    Route::get('/equipo', [WorkspaceController::class, 'team'])->middleware('module:team')->name('equipo.index');

    Route::post('/equipo', [CrewController::class, 'store'])->middleware('module:team')->name('equipo.store');

    Route::get('/configuracion', [WorkspaceController::class, 'configuration'])->middleware('module:configuration')->name('configuracion.index');

    // UI 9.1: Módulo de Auditoría
    Route::get('/auditoria', function () {
        $reports = DailyReport::with(['project', 'reporter:id,name', 'auditor:id,name', 'evidences'])
            ->orderByDesc('id')
            ->get();

        return Inertia::render('Auditoria', ['reports' => $reports, 'nodes' => NodeVerification::with(['project', 'verifier:id,name', 'auditor:id,name'])->latest()->get()]);
    })->middleware('module:audit')->name('auditoria.index');

    // OTROS MÓDULOS SECUNDARIOS (Reportes, Kanban, Operaciones)
    Route::get('/operaciones-globales', fn () => redirect()->route('dashboard'))->name('operaciones.globales');

    Route::get('/reportes', function () {
        return Inertia::render('Reportes', ['reports' => DailyReport::with(['project', 'reporter:id,name', 'evidences'])->latest('report_date')->get()]);
    })->name('reportes.index');

    Route::get('/reporte-diario', [WorkspaceController::class, 'reports'])->middleware('module:field')->name('reportes.diario');

    Route::get('/proyectos/{id}/kanban', function (int $id) {
        $project = Project::findOrFail($id);
        $tasks = Task::where('project_id', $id)->get();
        $tasks->load('assignee:id,name');

        return Inertia::render('KanbanBoard', [
            'project' => $project, 'tasks' => $tasks,
            'assignees' => User::with('roles')->where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    })->whereNumber('id')->name('projects.kanban');

    Route::get('/proyectos/{id}/operaciones', fn (int $id) => redirect()->route('incorporacion', ['project_id' => $id]))->whereNumber('id')->name('projects.operations');

    Route::get('/operaciones', fn () => redirect()->route('dashboard'))->name('operations.index');

    Route::get('/departamentos', [WorkspaceController::class, 'departments'])->name('departamentos');
    Route::get('/incorporacion', [WorkspaceController::class, 'onboarding'])->middleware('module:onboarding')->name('incorporacion');
    Route::get('/entregables', [WorkspaceController::class, 'deliverables'])->middleware('module:deliverables')->name('entregables');
    Route::get('/cierre-proyecto', [WorkspaceController::class, 'closing'])->middleware('module:close')->name('cierre.proyecto');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
