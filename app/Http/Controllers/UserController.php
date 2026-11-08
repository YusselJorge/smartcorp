<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function updateRole(Request $request, int $id): JsonResponse
    {
        abort_unless(
            $request->user()?->is_active && $request->user()?->role?->slug === 'admin_global',
            403,
            'Solo un administrador global activo puede actualizar roles.',
        );

        $user = User::findOrFail($id);
        $validated = $request->validate([
            'role_id' => ['required', 'integer', 'exists:roles,id'],
        ]);

        $user->update(['role_id' => $validated['role_id']]);

        return response()->json([
            'success' => true,
            'message' => 'Rol del usuario actualizado correctamente.',
            'data' => $user->load('role'),
        ]);
    }
}
