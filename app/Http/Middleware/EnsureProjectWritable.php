<?php

namespace App\Http\Middleware;

use App\Models\DailyReport;
use App\Models\MaterialRequest;
use App\Models\NodeVerification;
use App\Models\Project;
use App\Models\Task;
use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class EnsureProjectWritable
{
    public function handle(Request $request, Closure $next, string $kind = 'project', string $parameter = 'project'): Response
    {
        $record = $request->route($parameter);
        if ($kind !== 'project') {
            $model = match ($kind) {
                'task' => Task::class,
                'report' => DailyReport::class,
                'node' => NodeVerification::class,
                'material' => MaterialRequest::class,
            };
            $record = $record instanceof Model ? $record : $model::findOrFail($record);
            $projectId = $record->project_id;
        } else {
            $projectId = $record instanceof Project ? $record->id : $record;
        }

        // Serialize operational writes and closure on the same project row.
        DB::beginTransaction();
        try {
            Project::lockForUpdate()->findOrFail($projectId)->assertWritable();
            $response = $next($request);
            if ($response->getStatusCode() >= 400) {
                DB::rollBack();
            } else {
                DB::commit();
            }

            return $response;
        } catch (Throwable $exception) {
            DB::rollBack();
            throw $exception;
        }
    }
}
