<?php

namespace App\Http\Middleware;

use App\Support\ModuleAccess;
use Closure;
use Illuminate\Http\Request;

class EnsureModuleAccess
{
    public function handle(Request $request, Closure $next, string $module)
    {
        abort_unless(ModuleAccess::allows($request->user(), $module), 403, 'Tu cuenta no tiene acceso a este módulo.');

        return $next($request);
    }
}
