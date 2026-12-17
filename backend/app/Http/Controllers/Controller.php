<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Pagination\LengthAwarePaginator;

abstract class Controller
{
    /**
     * Success envelope: { status: "success", message, data }
     */
    protected function ok(array $data = [], string $message = 'OK', int $status = 200): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'message' => $message,
            'data' => (object) $data,
        ], $status);
    }

    /**
     * Error envelope: { status: "error", message, code?, data? }
     * (Laravel's own 422 validation response keeps its { message, errors } shape.)
     */
    protected function fail(string $message, int $status, ?string $code = null, array $data = []): JsonResponse
    {
        $body = ['status' => 'error', 'message' => $message];

        if ($code !== null) {
            $body['code'] = $code;
        }

        if ($data) {
            $body['data'] = $data;
        }

        return response()->json($body, $status);
    }

    /** @return array{current_page: int, last_page: int, per_page: int, total: int, from: int|null, to: int|null} */
    protected function pagination(LengthAwarePaginator $paginator): array
    {
        return [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'from' => $paginator->firstItem(),
            'to' => $paginator->lastItem(),
        ];
    }
}
