<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProjectController;
use App\Models\Project;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/operaciones-globales', function () {
    return Inertia::render('GlobalOperationsPanel');
})->name('operaciones.globales');

// RUTA CORREGIDA PARA EL PANEL DEL PROJECT MANAGER
Route::get('/proyectos', function () {
    return Inertia::render('ProyectosPM');
})->name('proyectos.index');

// RUTAS ACTUALIZADAS PARA EL MENÚ LATERAL
Route::get('/equipo', function () {
    $users = User::with('roles', 'department')->where('is_active', true)->orderBy('name')->get();
    $roles = Role::all();
    $projects = Project::with('status')->orderByDesc('id')->get();

    return Inertia::render('EquipoOperativo', [
        'users' => $users,
        'roles' => $roles,
        'projects' => $projects,
    ]);
})->name('equipo.index');

Route::get('/workspace/documentos', [DocumentController::class, 'index'])
    ->name('documentos.index');

Route::get('/reportes', function () {
    return Inertia::render('Reportes');
})->name('reportes.index');

Route::get('/reporte-diario', function () {
    $project = Project::first();
    return Inertia::render('ReporteDiario', [
        'project' => $project,
    ]);
})->name('reportes.diario');

Route::get('/auditoria', function () {
    $reports = DailyReport::with(['project', 'reporter:id,name', 'auditor:id,name', 'evidences'])
        ->orderByDesc('id')
        ->get();

    return Inertia::render('Auditoria', [
        'reports' => $reports,
    ]);
})->name('auditoria.index');

Route::get('/configuracion', function () {
    $users = User::with('roles')->where('is_active', true)->orderBy('name')->get();
    $roles = Role::all();

    return Inertia::render('Configuracion', [
        'users' => $users,
        'roles' => $roles,
    ]);
})->name('configuracion.index');
// FIN DE RUTAS ACTUALIZADAS

Route::get('/workspace/encargado', [DocumentController::class, 'workspace'])
    ->name('workspace.manager');

Route::get('/workspace-encargado', function () {
    return Inertia::render('ProjectManagerWorkspace');
})->name('workspace.encargado');

Route::get('/proyectos/{id}/kanban', function (int $id) {
    $project = Project::findOrFail($id);
    $tasks = Task::where('project_id', $id)->get();
    $tasks->load('assignee:id,name');

    return Inertia::render('KanbanBoard', [
        'project' => $project,
        'tasks' => $tasks,
        'assignees' => User::with('roles')->where('is_active', true)->orderBy('name')->get(['id', 'name']),
    ]);
})->whereNumber('id')->name('projects.kanban');

Route::get('/proyectos/{id}/nodos', function (int $id) {
    $project = Project::with('status')->findOrFail($id);
    $nodes = $project->nodeVerifications()->with('verifier:id,name')->orderByDesc('id')->get();

    return Inertia::render('NodeVerification', [
        'project' => $project,
        'initialNodes' => $nodes,
    ]);
})->whereNumber('id')->name('projects.nodes');

Route::get('/verificacion-nodos', function () {
    $project = Project::with('status')->first() ?? (object) [
        'id' => 1,
        'code' => 'SC-2026-001',
        'name' => 'Implementación CCTV y Fibra Óptica Querétaro',
    ];
    $nodes = $project instanceof Project
        ? $project->nodeVerifications()->with('verifier:id,name')->orderByDesc('id')->get()
        : [];

    return Inertia::render('NodeVerification', [
        'project' => $project,
        'initialNodes' => $nodes,
    ]);
})->name('nodes.index');

Route::get('/proyectos/{id}/operaciones', function (int $id) {
    $project = Project::with('status')->findOrFail($id);
    $projects = Project::with('status')->orderBy('name')->get();
    $nodes = $project->nodeVerifications()->with('verifier:id,name')->orderByDesc('id')->get();
    $dailyReports = $project->dailyReports()->with(['reporter:id,name', 'auditor:id,name'])->orderByDesc('report_date')->orderByDesc('id')->get();

    return Inertia::render('GlobalOperationsPanel', [
        'project' => $project,
        'projects' => $projects,
        'nodes' => $nodes,
        'dailyReports' => $dailyReports,
    ]);
})->whereNumber('id')->name('projects.operations');

Route::get('/operaciones', function () {
    $project = Project::with('status')->first() ?? (object) [
        'id' => 1,
        'code' => 'SC-2026-001',
        'name' => 'Implementación CCTV y Fibra Óptica Querétaro',
    ];
    $projects = Project::with('status')->orderBy('name')->get();
    $nodes = $project instanceof Project
        ? $project->nodeVerifications()->with('verifier:id,name')->orderByDesc('id')->get()
        : [];
    $dailyReports = $project instanceof Project
        ? $project->dailyReports()->with(['reporter:id,name', 'auditor:id,name'])->orderByDesc('report_date')->orderByDesc('id')->get()
        : [];

    return Inertia::render('GlobalOperationsPanel', [
        'project' => $project,
        'projects' => $projects,
        'nodes' => $nodes,
        'dailyReports' => $dailyReports,
    ]);
})->name('operations.index');

Route::get('/', function () {
    $users = User::with('roles')->get();
    $roles = Role::all();

    return Inertia::render('Welcome', ['users' => $users, 'roles' => $roles]);
})->name('home');

// RUTA CORREGIDA PARA EL SALPICADERO (DASHBOARD DIRECTOR)
Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->name('dashboard');

// RUTA AÑADIDA PARA ALMACÉN (NIVEL 4)
Route::get('/almacen', function () {
    return Inertia::render('Almacen');
})->name('almacen');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

Route::get('/proyectos/{id}/reporte-diario', function (int $id) {
    return Inertia::render('ReporteDiario', [
        'proyecto_id' => $id
    ]);
})->whereNumber('id')->name('projects.daily_report');

Route::get('/auditoria', function () {
    return Inertia\Inertia::render('Auditoria');
})->name('auditoria');

Route::get('/portal-cliente', function () {
    $project = Project::with(['status', 'conformity'])->first() ?? (object) [
        'id' => 1,
        'code' => 'SC-2026-001',
        'name' => 'Implementación CCTV y Control de Acceso Torre A',
        'client_name' => 'Grupo Alfa S.A. de C.V.',
        'end_date' => '2026-11-10',
    ];
    return Inertia\Inertia::render('PortalCliente', [
        'project' => $project,
    ]);
})->name('portal.cliente');

Route::get('/proyectos/{id}/conformidad', function (int $id) {
    $project = Project::with(['status', 'conformity'])->findOrFail($id);
    return Inertia\Inertia::render('PortalCliente', [
        'project' => $project,
    ]);
})->whereNumber('id')->name('projects.conformity.portal');

require __DIR__.'/auth.php';
