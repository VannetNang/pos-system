<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Order */
class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isKhqr = $this->payment_method === 'khqr';

        return [
            'id' => $this->id,
            'status' => $this->status,
            'payment_method' => $this->payment_method,
            'sub_total_price' => $this->sub_total_price,
            'tax_rate' => $this->tax_rate,
            'tax_amount' => $this->tax_amount,
            'total_price' => $this->total_price,
            'total_khr' => $this->total_khr,
            'exchange_rate' => $this->exchange_rate,
            'cash_tendered' => $this->cash_tendered,
            'change_due' => $this->change_due,
            // QR details are only useful while the order is waiting for payment
            'md5' => $isKhqr ? $this->md5 : null,
            'qr_payload' => $this->isPendingKhqr() ? $this->qr_payload : null,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'cashier' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
            ]),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'product_id' => $item->product_id,
                'name' => $item->product?->name,
                'image_url' => $item->product?->image_url,
                'quantity' => $item->quantity,
                'price_at_sale' => $item->price_at_sale,
                'line_total' => round($item->quantity * $item->price_at_sale, 2),
            ])->values()),
        ];
    }
}
