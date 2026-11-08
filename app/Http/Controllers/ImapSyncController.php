<?php

namespace App\Http\Controllers;

use App\Services\Imap\ImapProjectImporter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class ImapSyncController extends Controller
{
    public function __invoke(Request $request, ImapProjectImporter $importer): JsonResponse
    {
        $user = $request->user();

        abort_unless(
            $user !== null && $user->is_active && $user->role()->where('slug', 'admin_global')->exists(),
            403,
            'Solo el administrador global puede sincronizar el buzón IMAP.',
        );

        try {
            $summary = $importer->sync();
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'success' => false,
                'message' => 'No se pudo completar la sincronización IMAP.',
                'error' => $exception->getMessage(),
            ], 502);
        }

        return response()->json([
            'success' => $summary['failures'] === [],
            'message' => $summary['failures'] === []
                ? 'Sincronización IMAP completada.'
                : 'La sincronización terminó con algunos correos sin procesar.',
            'data' => $summary,
        ]);
    }
}
