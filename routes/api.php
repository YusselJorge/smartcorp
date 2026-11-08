<?php

use App\Http\Controllers\DocumentController;
use App\Http\Controllers\HubSpotIntegrationController;
use App\Http\Controllers\IMAPIntegrationController;
use App\Http\Controllers\NodeVerificationController;
use App\Http\Controllers\OperationsController;
use App\Http\Controllers\PendingDocumentController;
use App\Http\Controllers\ProjectAssignmentController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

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
    Route::post('/projects/{id}/pending-documents', [PendingDocumentController::class, 'store'])
        ->whereNumber('id');
    Route::post('/projects/{id}/assignments', [ProjectAssignmentController::class, 'store']);
    Route::post('/integrations/imap/trigger-sync', [IMAPIntegrationController::class, 'triggerSync'])
        ->middleware('throttle:5,1');
    Route::post('/integrations/hubspot/trigger-sync', [HubSpotIntegrationController::class, 'triggerSync'])
        ->middleware('throttle:5,1');
});
