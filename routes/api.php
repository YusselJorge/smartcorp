<?php

use App\Http\Controllers\DocumentController;
use App\Http\Controllers\IntegrationController;
use App\Http\Controllers\NodeVerificationController;
use App\Http\Controllers\OperationsController;
use App\Http\Controllers\ProjectAssignmentController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

// Endpoints temporalmente públicos para las pruebas globales de operaciones.
Route::prefix('v1')->group(function () {
    Route::post('/users', [OperationsController::class, 'storeUser']);
    Route::patch('/users/{userId}/roles', [OperationsController::class, 'updateUserRoles'])
        ->whereNumber('userId');
    Route::get('/projects/{projectId}/material-requests', [OperationsController::class, 'getMaterialRequests'])
        ->whereNumber('projectId');
    Route::patch('/material-requests/{id}/status', [OperationsController::class, 'updateMaterialStatus'])
        ->whereNumber('id');
    Route::get('/projects/{projectId}/pending-documents', [OperationsController::class, 'getPendingDocuments'])
        ->whereNumber('projectId');
    Route::post('/projects/{projectId}/pending-documents', [OperationsController::class, 'storePendingDocument'])
        ->whereNumber('projectId');
    Route::patch('/projects/{projectId}/conformity', [OperationsController::class, 'signConformity'])
        ->whereNumber('projectId');
});

Route::prefix('v1')->middleware('auth:sanctum')->group(function () {
    Route::get('/projects/{id}/nodes', [NodeVerificationController::class, 'index'])
        ->whereNumber('id');
    Route::post('/projects/{projectId}/nodes', [OperationsController::class, 'storeNode'])
        ->whereNumber('projectId');
    Route::get('/projects/{id}/daily-reports', [OperationsController::class, 'indexDailyReports'])
        ->whereNumber('id');
    Route::post('/projects/{projectId}/daily-reports', [OperationsController::class, 'storeDailyReport'])
        ->whereNumber('projectId');
    Route::patch('/daily-reports/{reportId}/audit', [OperationsController::class, 'auditReport'])
        ->whereNumber('reportId');

    Route::get('/projects/{id}/tasks', [TaskController::class, 'index'])
        ->whereNumber('id');
    Route::post('/projects/{id}/tasks', [TaskController::class, 'store'])
        ->whereNumber('id');
    Route::patch('/tasks/{id}/status', [TaskController::class, 'updateStatus'])
        ->whereNumber('id')
        ->name('tasks.status.update');

    Route::get('/documents/unclassified', [DocumentController::class, 'unclassified']);
    Route::patch('/documents/{id}/classify', [DocumentController::class, 'classify'])
        ->whereNumber('id');

    Route::patch('/users/{id}/role', [UserController::class, 'updateRole'])
        ->whereNumber('id')
        ->name('users.role.update');
    Route::get('/projects', [ProjectController::class, 'index']);
    Route::post('/projects/{id}/assignments', [ProjectAssignmentController::class, 'store']);
    Route::post('/integrations/imap/trigger-sync', [IntegrationController::class, 'syncImap'])
        ->middleware('throttle:5,1');
    Route::post('/integrations/hubspot/trigger-sync', [IntegrationController::class, 'syncHubspot'])
        ->middleware('throttle:5,1');
});
