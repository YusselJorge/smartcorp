<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserController extends Controller
{
    public function updateRole(Request $request, int $id): JsonResponse
    {
        abort_unless(
            $request->user()?->is_active && $request->user()->hasRole('admin_global'),
            403,
            'Solo un administrador global activo puede actualizar roles.',
        );

        $user = User::findOrFail($id);
        $validated = $request->validate([
            'role_ids' => ['present', 'array', 'list'],
            'role_ids.*' => ['required', 'integer', 'distinct', 'exists:roles,id'],
        ]);

        DB::transaction(function () use ($user, $validated): void {
            $user->roles()->sync($validated['role_ids']);
        });

        return response()->json([
            'success' => true,
            'message' => 'Roles del usuario actualizados correctamente.',
            'data' => $user->load('roles'),
        ]);
    }
}
