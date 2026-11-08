<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        $stats = [
            'total_obras' => Project::query()->count(),
            'en_curso' => Project::query()->whereIn('status_id', [5, 6, 13])->count(),
            'pausadas' => Project::query()->whereIn('status_id', [7, 8])->count(),
            'sin_encargado' => Project::query()
                ->whereDoesntHave('assignments', fn ($query) => $query
                    ->where('project_role', 'encargado_proyecto'))
                ->count(),
        ];

        return Inertia::render('Welcome', ['stats' => $stats]);
    }
}
