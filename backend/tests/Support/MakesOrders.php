<?php

namespace Tests\Support;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Carbon\CarbonInterface;

trait MakesOrders
{
    /**
     * @param  list<array{0: Product, 1: int}>  $lines
     */
    protected function makeOrder(
        User $cashier,
        array $lines,
        string $method = 'cash',
        ?CarbonInterface $paidAt = null,
        string $status = 'completed',
    ): Order {
        $sub = 0.0;
        foreach ($lines as [$product, $qty]) {
            $sub += $product->price * $qty;
        }

        // Eloquent stores the wall-clock time of the Carbon it is given, so always hand it UTC
        // (the app timezone), exactly like the production code does with now().
        $paidAt = ($paidAt ?? now())->copy()->utc();

        $order = Order::create([
            'user_id' => $cashier->id,
            'payment_method' => $method,
            'status' => $status,
            'sub_total_price' => round($sub, 2),
            'tax_rate' => 10,
            'tax_amount' => round($sub * 0.1, 2),
            'total_price' => round($sub * 1.1, 2),
            'paid_at' => $status === 'completed' ? $paidAt : null,
        ]);

        foreach ($lines as [$product, $qty]) {
            OrderItem::create([
                'order_id' => $order->id,
                'product_id' => $product->id,
                'quantity' => $qty,
                'price_at_sale' => $product->price,
            ]);
        }

        return $order;
    }
}
