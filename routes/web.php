<?php

use App\Http\Controllers\CrewController;
use App\Http\Controllers\DailyReportController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\MaterialRequestController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProjectAssignmentController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\SalesPortalController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\WorkspaceController;
use App\Models\DailyReport;
use App\Models\NodeVerification;
use App\Models\Project;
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
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::post('/dashboard/proyectos/{project}/asignar-triada', [DashboardController::class, 'assignTriad'])
        ->whereNumber('project')->name('dashboard.projects.assign_triad');
    Route::post('/proyectos/{project}/cerrar', [ProjectController::class, 'close'])
        ->whereNumber('project')->name('projects.close');

    // UI 1.2: Portal del Vendedor
    Route::middleware('module:sales')->group(function () {
        Route::get('/portal-vendedor', [SalesPortalController::class, 'index'])->name('ventas.portal');
        Route::post('/portal-vendedor/proyectos/{project}/bom', [SalesPortalController::class, 'authorizeBom'])
            ->name('ventas.bom.authorize');
        Route::post('/portal-vendedor/presupuestos/{id}/autorizar', [SalesPortalController::class, 'authorizeBudget'])
            ->whereNumber('id')->name('ventas.budget.authorize');
        Route::post('/portal-vendedor/hitos/{id}/facturacion', [SalesPortalController::class, 'authorizeBilling'])
            ->whereNumber('id')->name('ventas.billing.authorize');
    });

    // UI 2.1: Panel del Project Manager
    Route::get('/proyectos', [ProjectController::class, 'panel'])->name('proyectos.index');
    Route::post('/proyectos/{project}/cuadrilla', [ProjectAssignmentController::class, 'assignCrew'])
        ->whereNumber('project')->middleware('project.writable')->name('proyectos.crew.assign');
    Route::delete('/proyectos/{project}/cuadrilla/{assignment}', [ProjectAssignmentController::class, 'removeCrew'])
        ->whereNumber(['project', 'assignment'])->middleware('project.writable')->name('proyectos.crew.remove');
    Route::post('/proyectos', [ProjectController::class, 'store'])->name('proyectos.store');
    Route::post('/projects', [ProjectController::class, 'store']);
    Route::get('/proyectos/crear', [ProjectController::class, 'create'])->name('proyectos.create');

    // UI 2.2: Workspace Encargado de Proyecto
    Route::middleware('module:document_workspace')->group(function () {
        Route::get('/workspace/documentos', [DocumentController::class, 'index'])->name('documentos.index');
        Route::get('/workspace/encargado', [DocumentController::class, 'workspace'])->name('workspace.manager');
        Route::get('/workspace-encargado', fn (Request $request) => redirect()->route('workspace.manager', $request->only('project_id')))
            ->name('workspace.encargado');
        Route::patch('/workspace/documentos/{document}/clasificar', [DocumentController::class, 'classifyDocument'])->name('workspace.documents.classify');
        Route::post('/workspace/proyectos/{project}/documentos', [DocumentController::class, 'upload'])->name('workspace.documents.upload');
        Route::post('/workspace/proyectos/{project}/pendientes', [DocumentController::class, 'storePending'])->name('workspace.pending.store');
        Route::patch('/workspace/pendientes/{pendingDocument}/estado', [DocumentController::class, 'pendingStatus'])->name('workspace.pending.status');
        Route::post('/workspace/proyectos/{project}/tareas', [DocumentController::class, 'storeTask'])->middleware('project.writable')->name('workspace.tasks.store');
        Route::patch('/workspace/tareas/{task}/estado', [DocumentController::class, 'taskStatus'])->middleware('project.writable:task,task')->name('workspace.tasks.status');
        Route::patch('/workspace/proyectos/{project}/solicitar-auditoria', [DocumentController::class, 'requestAudit'])->middleware('project.writable')->name('workspace.projects.request_audit');
    });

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

    Route::get('/campo/kanban', [TaskController::class, 'kanbanBoard'])->name('campo.kanban');
    Route::get('/proyectos/{project}/kanban', [TaskController::class, 'kanbanBoard'])
        ->whereNumber('project')->name('projects.kanban');
    Route::patch('/proyectos/{project}/kanban/{task}/estado', [TaskController::class, 'status'])
        ->whereNumber(['project', 'task'])->middleware('project.writable')->name('projects.kanban.status');
    Route::patch('/proyectos/{project}/kanban/{task}/asignar', [TaskController::class, 'assign'])
        ->whereNumber(['project', 'task'])->middleware('project.writable')->name('projects.kanban.assign');
    Route::post('/proyectos/{project}/solicitudes-material', [MaterialRequestController::class, 'store'])
        ->whereNumber('project')->middleware('project.writable')->name('projects.material_requests.store');

    Route::get('/proyectos/{id}/operaciones', fn (int $id) => redirect()->route('incorporacion.index', ['project_id' => $id]))->whereNumber('id')->name('projects.operations');

    Route::get('/operaciones', fn () => redirect()->route('dashboard'))->name('operations.index');

    Route::get('/departamentos', [WorkspaceController::class, 'departments'])->name('departamentos');
    Route::get('/incorporacion', [ProjectController::class, 'onboarding'])->name('incorporacion.index');
    Route::get('/proyectos/{project}/onboarding', [ProjectController::class, 'onboarding'])
        ->whereNumber('project')->name('projects.onboarding');
    Route::get('/proyectos/{project}/onboarding/documentos/{document}', [ProjectController::class, 'downloadOnboardingDocument'])
        ->whereNumber(['project', 'document'])->name('projects.onboarding.documents.download');
    Route::get('/entregables', [WorkspaceController::class, 'deliverables'])->middleware('module:deliverables')->name('entregables');
    Route::get('/cierre-proyecto', [WorkspaceController::class, 'closing'])->middleware('module:close')->name('cierre.proyecto');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
