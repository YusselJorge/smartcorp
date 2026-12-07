<?php

use App\Http\Controllers\CrewController;
use App\Http\Controllers\DailyReportController;
use App\Http\Controllers\DeliverableController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\IntegrationController;
use App\Http\Controllers\NodeVerificationController;
use App\Http\Controllers\OperationsController;
use App\Http\Controllers\ProjectAssignmentController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('auth:sanctum')->group(function () {
    Route::post('/users', [OperationsController::class, 'storeUser'])->middleware('module:configuration');
    Route::delete('/users/{id}', [UserController::class, 'destroy'])->whereNumber('id')->middleware('module:configuration');
    Route::post('/crews', [CrewController::class, 'store'])->middleware('module:team');
    Route::patch('/crews/{id}/project', [CrewController::class, 'assignProject'])->whereNumber('id')->middleware('module:team');
    Route::post('/pending-documents/{id}/deliver', [DeliverableController::class, 'deliver'])->whereNumber('id')->middleware('module:deliverables');
    Route::get('/documents/{id}/download', [DeliverableController::class, 'download'])->whereNumber('id')->middleware('module:documents');
    Route::post('/projects/{projectId}/material-requests', [OperationsController::class, 'storeMaterialRequest'])->whereNumber('projectId')->middleware(['module:warehouse', 'project.writable:project,projectId']);
    Route::patch('/users/{userId}/roles', [OperationsController::class, 'updateUserRoles'])
        ->whereNumber('userId')->middleware('module:configuration');
    Route::get('/projects/{projectId}/material-requests', [OperationsController::class, 'getMaterialRequests'])
        ->whereNumber('projectId');
    Route::patch('/material-requests/{id}/status', [OperationsController::class, 'updateMaterialStatus'])
        ->whereNumber('id')->middleware(['module:warehouse_review', 'project.writable:material,id']);
    Route::get('/projects/{projectId}/pending-documents', [OperationsController::class, 'getPendingDocuments'])
        ->whereNumber('projectId');
    Route::post('/projects/{projectId}/pending-documents', [OperationsController::class, 'storePendingDocument'])
        ->whereNumber('projectId')->middleware('module:deliverables');
});

Route::prefix('v1')->middleware(['signed', 'throttle:30,1'])->group(function () {
    Route::get('/projects/{id}/client-portal', [ProjectController::class, 'showClientPortal'])
        ->whereNumber('id')->name('projects.client-portal');
    Route::match(['post', 'patch'], '/projects/{id}/conformity', [ProjectController::class, 'signConformity'])
        ->whereNumber('id')->middleware('project.writable:project,id')->name('projects.conformity.sign');
});

Route::prefix('v1')->middleware('auth:sanctum')->group(function () {
    Route::post('/projects/{id}/client-portal-link', [ProjectController::class, 'createClientPortalLink'])
        ->whereNumber('id')->name('projects.client-portal-link');
    Route::get('/projects/{id}/nodes', [NodeVerificationController::class, 'index'])
        ->whereNumber('id');
    Route::post('/projects/{projectId}/nodes', [OperationsController::class, 'storeNode'])
        ->whereNumber('projectId')->middleware(['module:field', 'project.writable:project,projectId']);
    Route::get('/projects/{id}/daily-reports', [OperationsController::class, 'indexDailyReports'])
        ->whereNumber('id');
    Route::post('/projects/{projectId}/daily-reports', [OperationsController::class, 'storeDailyReport'])
        ->whereNumber('projectId')->middleware(['module:field', 'project.writable:project,projectId']);
    Route::patch('/daily-reports/{id}/audit', [DailyReportController::class, 'audit'])
        ->whereNumber('id')->middleware(['module:audit', 'project.writable:report,id'])->name('daily-reports.audit');
    Route::patch('/nodes/{id}/audit', [NodeVerificationController::class, 'auditNode'])
        ->whereNumber('id')->middleware(['module:audit', 'project.writable:node,id'])->name('nodes.audit');
    Route::get('/daily-reports/{id}/export/pdf', [DailyReportController::class, 'exportPdf'])
        ->whereNumber('id')->name('daily-reports.export.pdf');
    Route::post('/daily-reports/{id}/share-link', [DailyReportController::class, 'createPdfShareLink'])
        ->whereNumber('id')->name('daily-reports.share-link');
    Route::get('/daily-reports/{id}/export/word', [DailyReportController::class, 'exportWord'])
        ->whereNumber('id')->name('daily-reports.export.word');

    Route::get('/projects/{id}/tasks', [TaskController::class, 'index'])
        ->whereNumber('id');
    Route::post('/projects/{id}/tasks', [TaskController::class, 'store'])
        ->whereNumber('id')->middleware('project.writable:project,id');
    Route::patch('/tasks/{id}/status', [TaskController::class, 'updateStatus'])
        ->whereNumber('id')
        ->middleware('project.writable:task,id')
        ->name('tasks.status.update');

    Route::get('/documents/unclassified', [DocumentController::class, 'unclassified'])->middleware('module:document_workspace');
    Route::patch('/documents/{id}/classify', [DocumentController::class, 'classify'])
        ->whereNumber('id');

    Route::patch('/users/{id}/role', [UserController::class, 'updateRole'])
        ->whereNumber('id')
        ->name('users.role.update');
    Route::get('/projects', [ProjectController::class, 'index']);
    Route::post('/projects', [ProjectController::class, 'store']);
    Route::post('/projects/{id}/assignments', [ProjectAssignmentController::class, 'store'])->middleware('project.writable:project,id');
    Route::post('/integrations/imap/trigger-sync', [IntegrationController::class, 'syncImap'])
        ->middleware(['module:imap', 'throttle:5,1']);
    Route::post('/integrations/hubspot/trigger-sync', [IntegrationController::class, 'syncHubspot'])
        ->middleware(['module:integrations', 'throttle:5,1']);
});
