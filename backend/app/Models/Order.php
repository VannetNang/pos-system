<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    public const STATUS_PENDING = 'pending';
    public const STATUS_COMPLETED = 'completed';
    public const STATUS_CANCELLED = 'cancelled';

    public const METHOD_CASH = 'cash';
    public const METHOD_KHQR = 'khqr';

    protected $fillable = [
        'user_id',
        'payment_method',
        'status',
        'total_price',
        'sub_total_price',
        'tax_rate',
        'tax_amount',
        'total_khr',
        'exchange_rate',
        'cash_tendered',
        'change_due',
        'md5',
        'qr_payload',
        'expires_at',
        'paid_at',
    ];

    protected function casts(): array
    {
        return [
            'total_price' => 'float',
            'sub_total_price' => 'float',
            'tax_rate' => 'float',
            'tax_amount' => 'float',
            'total_khr' => 'integer',
            'exchange_rate' => 'float',
            'cash_tendered' => 'float',
            'change_due' => 'float',
            'expires_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'order_product', 'order_id', 'product_id')
            ->withTrashed()
            ->withPivot('quantity', 'price_at_sale')
            ->withTimestamps();
    }

    public function scopeCompleted(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_COMPLETED);
    }

    public function isPendingKhqr(): bool
    {
        return $this->payment_method === self::METHOD_KHQR
            && $this->status === self::STATUS_PENDING;
    }
}
