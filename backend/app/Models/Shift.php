<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Shift extends Model
{
    public const STATUS_OPEN = 'open';
    public const STATUS_CLOSED = 'closed';

    protected $fillable = [
        'user_id',
        'opened_at',
        'closed_at',
        'opening_cash_usd',
        'opening_cash_khr',
        'expected_cash_usd',
        'actual_cash_usd',
        'variance_usd',
        'total_orders',
        'total_sales_usd',
        'total_khqr_usd',
        'notes',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
            'opening_cash_usd' => 'float',
            'opening_cash_khr' => 'float',
            'expected_cash_usd' => 'float',
            'actual_cash_usd' => 'float',
            'variance_usd' => 'float',
            'total_orders' => 'integer',
            'total_sales_usd' => 'float',
            'total_khqr_usd' => 'float',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
