<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\UserRoles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserController extends Controller
{
    public function destroy(Request $request, int $id): JsonResponse
    {
        abort_if($request->user()->id === $id, 422, 'No puedes eliminar tu propia cuenta desde este panel.');
        DB::transaction(function () use ($id) {
            // Conserva las autorías y referencias históricas de los registros operativos.
            $users = User::where('is_active', true)->orderBy('id')->lockForUpdate()->get();
            $user = $users->firstWhere('id', $id);
            abort_unless($user, 404);
            if ($user->hasRole('admin_global')) {
                abort_if($users->filter(fn ($candidate) => $candidate->hasRole('admin_global'))->count() <= 1,
                    422, 'Debe permanecer al menos un administrador activo.');
            }
            $user->forceFill(['is_active' => false, 'remember_token' => null])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
        });

        return response()->json(['message' => 'Usuario eliminado del directorio activo. Se conserva su historial.']);
    }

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

        $user = UserRoles::sync($request->user(), $id, $validated['role_ids']);

        return response()->json([
            'success' => true,
            'message' => 'Roles del usuario actualizados correctamente.',
            'data' => $user->load('roles'),
        ]);
    }
}
