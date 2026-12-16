<?php

namespace App\Exceptions;

use RuntimeException;
use Symfony\Component\HttpFoundation\Response;

class InsufficientStockException extends RuntimeException
{
    /**
     * @param  list<array{product_id: int, product_name: string, requested: int, available: int}>  $shortages
     */
    public function __construct(public readonly array $shortages)
    {
        parent::__construct('Not enough stock for one or more products.');
    }

    public function render(): Response
    {
        return response()->json([
            'status' => 'error',
            'code' => 'INSUFFICIENT_STOCK',
            'message' => $this->getMessage(),
            'data' => ['items' => $this->shortages],
        ], 422);
    }
}
