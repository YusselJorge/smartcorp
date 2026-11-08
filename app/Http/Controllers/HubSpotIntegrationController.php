<?php

namespace App\Http\Controllers;

use App\Jobs\SyncHubSpotDealsJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HubSpotIntegrationController extends Controller
{
    public function triggerSync(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_unless(
            $user !== null && $user->is_active && $user->role()->where('slug', 'admin_global')->exists(),
            403,
            'Solo el administrador global activo puede sincronizar HubSpot.',
        );

        SyncHubSpotDealsJob::dispatch();

        return response()->json([
            'success' => true,
            'message' => 'Sincronización HubSpot encolada correctamente.',
        ], 200);
    }
}
