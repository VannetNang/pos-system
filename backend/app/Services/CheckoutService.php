<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Exceptions\PaymentGatewayException;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Services\Bakong\BakongGateway;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Prices and finalises orders from the client-side cart.
 * The client only sends product ids + quantities: prices, tax and totals are
 * always computed here.
 */
class CheckoutService
{
    public function __construct(
        private readonly OrderCalculationService $calculator,
        private readonly BakongGateway $bakong,
    ) {
    }

    /** Validation rules for the `items` payload shared by quote / cash / khqr. */
    public static function itemRules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => [
                'required',
                'integer',
                Rule::exists('products', 'id')->whereNull('deleted_at'),
            ],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],
        ];
    }

    /**
     * Price a cart without creating anything.
     *
     * @param  list<array{product_id: int|string, quantity: int|string}>  $items
     * @return array{lines: Collection<int, array{product: Product, quantity: int}>, totals: array}
     */
    public function quote(array $items): array
    {
        $lines = $this->resolveLines($items);

        return [
            'lines' => $lines,
            'totals' => $this->calculator->fromLines($this->priceLines($lines)),
        ];
    }

    /** Cash sale: the order is paid and completed immediately. */
    public function cash(User $user, array $items, float $cashTendered): Order
    {
        return DB::transaction(function () use ($user, $items, $cashTendered) {
            $lines = $this->resolveLines($items, lock: true);
            $totals = $this->calculator->fromLines($this->priceLines($lines));

            $tenderedCents = (int) round($cashTendered * 100);
            $totalCents = (int) round($totals['total'] * 100);

            if ($tenderedCents < $totalCents) {
                throw ValidationException::withMessages([
                    'cash_tendered' => ['Cash tendered is less than the total due.'],
                ]);
            }

            $order = Order::create($this->orderAttributes($user, Order::METHOD_CASH, $totals) + [
                'status' => Order::STATUS_COMPLETED,
                'cash_tendered' => $tenderedCents / 100,
                'change_due' => ($tenderedCents - $totalCents) / 100,
                'paid_at' => now(),
            ]);

            $this->attachItems($order, $lines);
            $this->reserveStock($lines);

            return $order;
        });
    }

    /**
     * Start a KHQR sale: creates a PENDING order (stock is only taken once it is
     * paid) and a dynamic QR whose bill number is the order id, so every order
     * has its own md5.
     */
    public function startKhqr(User $user, array $items): Order
    {
        // A cashier only has one QR on screen: retire older pending ones. If one
        // of them was actually paid we must not throw that sale away.
        Order::where('user_id', $user->id)
            ->where('payment_method', Order::METHOD_KHQR)
            ->where('status', Order::STATUS_PENDING)
            ->get()
            ->each(function (Order $previous) {
                $previous = $this->refreshKhqr($previous);

                if ($previous->status === Order::STATUS_PENDING) {
                    $previous->update(['status' => Order::STATUS_CANCELLED]);
                }
            });

        return DB::transaction(function () use ($user, $items) {
            $lines = $this->resolveLines($items);
            $totals = $this->calculator->fromLines($this->priceLines($lines));

            if ($totals['total_khr'] <= 0) {
                throw ValidationException::withMessages([
                    'items' => ['The order total must be greater than zero to pay with KHQR.'],
                ]);
            }

            $order = Order::create($this->orderAttributes($user, Order::METHOD_KHQR, $totals) + [
                'status' => Order::STATUS_PENDING,
                'expires_at' => now()->addSeconds((int) config('pos.qr_ttl_seconds')),
            ]);

            $this->attachItems($order, $lines);

            try {
                $qr = $this->bakong->generateQr($totals['total_khr'], 'ORD-' . $order->id);
            } catch (Throwable $e) {
                report($e);

                throw new PaymentGatewayException($e->getMessage(), 0, $e);
            }

            $order->update([
                'md5' => $qr['md5'],
                'qr_payload' => $qr['qr'],
            ]);

            return $order;
        });
    }

    /**
     * Ask Bakong about a pending KHQR order and settle it if it was paid.
     * Safe to call as often as you like: completed/cancelled orders are returned
     * untouched and a paid order is only finalised once.
     */
    public function refreshKhqr(Order $order): Order
    {
        if (! $order->isPendingKhqr() || ! $order->md5) {
            return $order;
        }

        try {
            $paid = $this->bakong->isPaid($order->md5);
        } catch (Throwable $e) {
            // Bakong being down must not break the polling loop: stay pending.
            report($e);
            $paid = false;
        }

        if ($paid) {
            return $this->markPaid($order);
        }

        if ($order->expires_at && $order->expires_at->isPast()) {
            $order->update(['status' => Order::STATUS_CANCELLED]);
        }

        return $order->refresh();
    }

    public function cancelKhqr(Order $order): Order
    {
        if ($order->isPendingKhqr()) {
            $order->update(['status' => Order::STATUS_CANCELLED]);
        }

        return $order;
    }

    // ------------------------------------------------------------------

    private function markPaid(Order $order): Order
    {
        DB::transaction(function () use ($order) {
            // Atomic claim: only one concurrent poll can flip pending -> completed.
            $claimed = Order::whereKey($order->id)
                ->where('status', Order::STATUS_PENDING)
                ->update([
                    'status' => Order::STATUS_COMPLETED,
                    'paid_at' => now(),
                    'updated_at' => now(),
                ]);

            if ($claimed !== 1) {
                return;
            }

            // The customer has already paid, so never fail here: take stock down
            // to zero at most instead of going negative.
            foreach ($order->items()->get() as $item) {
                $qty = (int) $item->quantity;

                DB::table('products')
                    ->where('id', $item->product_id)
                    ->update([
                        'stock_quantity' => DB::raw(
                            "CASE WHEN stock_quantity >= {$qty} THEN stock_quantity - {$qty} ELSE 0 END"
                        ),
                    ]);
            }
        });

        return $order->refresh();
    }

    /**
     * @param  list<array{product_id: int|string, quantity: int|string}>  $items
     * @return Collection<int, array{product: Product, quantity: int}>
     */
    private function resolveLines(array $items, bool $lock = false): Collection
    {
        $merged = [];

        foreach ($items as $item) {
            $id = (int) $item['product_id'];
            $merged[$id] = ($merged[$id] ?? 0) + (int) $item['quantity'];
        }

        $query = Product::whereIn('id', array_keys($merged));

        if ($lock) {
            $query->lockForUpdate();
        }

        $products = $query->get()->keyBy('id');
        $lines = collect();
        $shortages = [];

        foreach ($merged as $id => $quantity) {
            $product = $products->get($id);

            if (! $product) {
                throw ValidationException::withMessages([
                    'items' => ["Product {$id} is no longer available."],
                ]);
            }

            if ($product->stock_quantity < $quantity) {
                $shortages[] = [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'requested' => $quantity,
                    'available' => max(0, $product->stock_quantity),
                ];
            }

            $lines->push(['product' => $product, 'quantity' => $quantity]);
        }

        if ($shortages) {
            throw new InsufficientStockException($shortages);
        }

        return $lines;
    }

    /** @return Collection<int, array{price: float, quantity: int}> */
    private function priceLines(Collection $lines): Collection
    {
        return $lines->map(fn (array $line) => [
            'price' => $line['product']->price,
            'quantity' => $line['quantity'],
        ]);
    }

    private function orderAttributes(User $user, string $method, array $totals): array
    {
        return [
            'user_id' => $user->id,
            'payment_method' => $method,
            'sub_total_price' => $totals['sub_total'],
            'tax_rate' => $totals['tax_rate'],
            'tax_amount' => $totals['tax_amount'],
            'total_price' => $totals['total'],
            'total_khr' => $totals['total_khr'],
            'exchange_rate' => $totals['exchange_rate'],
        ];
    }

    private function attachItems(Order $order, Collection $lines): void
    {
        foreach ($lines as $line) {
            OrderItem::create([
                'order_id' => $order->id,
                'product_id' => $line['product']->id,
                'quantity' => $line['quantity'],
                // price snapshot: later price edits never change old receipts
                'price_at_sale' => $line['product']->price,
            ]);
        }
    }

    /**
     * Take stock with a guarded UPDATE so two cashiers selling the last item at
     * the same moment cannot oversell, on any database.
     */
    private function reserveStock(Collection $lines): void
    {
        foreach ($lines as $line) {
            $affected = Product::whereKey($line['product']->id)
                ->where('stock_quantity', '>=', $line['quantity'])
                ->decrement('stock_quantity', $line['quantity']);

            if ($affected === 0) {
                $available = (int) Product::whereKey($line['product']->id)->value('stock_quantity');

                Log::info('Checkout lost a stock race', ['product_id' => $line['product']->id]);

                throw new InsufficientStockException([[
                    'product_id' => $line['product']->id,
                    'product_name' => $line['product']->name,
                    'requested' => $line['quantity'],
                    'available' => max(0, $available),
                ]]);
            }
        }
    }
}
