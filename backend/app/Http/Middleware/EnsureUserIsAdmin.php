<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->isAdmin()) {
            return response()->json([
                'status' => 'error',
                'message' => 'You do not have administrative permissions to perform this action.',
            ], 403);
        }

        return $next($request);
    }
}
