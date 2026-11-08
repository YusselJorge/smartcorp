<?php

namespace App\Http\Controllers;

use App\Jobs\ProcessIMAPEmailsJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class IMAPIntegrationController extends Controller
{
    public function triggerSync(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_unless(
            $user !== null && $user->is_active && $user->role()->where('slug', 'admin_global')->exists(),
            403,
            'Solo el administrador global activo puede sincronizar el buzón IMAP.',
        );

        ProcessIMAPEmailsJob::dispatch()->onConnection('redis');

        return response()->json([
            'success' => true,
            'message' => 'Proceso de sincronización IMAP iniciado: tarea encolada para ejecución en segundo plano.',
        ], 200);
    }
}
