<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Support\BusinessTime;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Read-only reporting over COMPLETED orders. "Paid at" is the order date.
 */
class AnalyticsService
{
    /** @return array<string, mixed> */
    public function summary(): array
    {
        $periods = [];

        foreach (['day', 'week', 'month'] as $period) {
            [$from, $to] = BusinessTime::periodRange($period);

            $row = Order::completed()
                ->whereBetween('paid_at', [$from, $to])
                ->selectRaw('count(*) as orders, coalesce(sum(total_price), 0) as revenue')
                ->first();

            $orders = (int) $row->orders;
            $revenue = round((float) $row->revenue, 2);

            $periods[$period] = [
                'from' => BusinessTime::toBusiness($from)->toIso8601String(),
                'to' => BusinessTime::toBusiness($to)->toIso8601String(),
                'revenue' => $revenue,
                'orders' => $orders,
                'average_order_value' => $orders > 0 ? round($revenue / $orders, 2) : 0.0,
            ];
        }

        $lifetime = Order::completed()
            ->selectRaw('count(*) as orders, coalesce(sum(total_price), 0) as revenue')
            ->first();

        $inventoryValue = Product::query()
            ->selectRaw('coalesce(sum(price * stock_quantity), 0) as value')
            ->value('value');

        return [
            'timezone' => BusinessTime::timezone(),
            'periods' => $periods,
            'totals' => [
                'revenue' => round((float) $lifetime->revenue, 2),
                'orders' => (int) $lifetime->orders,
                'staff' => User::where('role', 'staff')->active()->count(),
                'products' => Product::count(),
                'low_stock_products' => Product::lowStock()->count(),
                'inventory_value' => round((float) $inventoryValue, 2),
                'low_stock_threshold' => (int) config('pos.low_stock_threshold'),
            ],
        ];
    }

    /**
     * Revenue and order count per business day, zero-filled.
     *
     * @return list<array{date: string, revenue: float, orders: int}>
     */
    public function salesSeries(CarbonImmutable $from, CarbonImmutable $to): array
    {
        [$start, $end] = BusinessTime::range($from->startOfDay(), $to->endOfDay());

        $buckets = [];
        for ($day = $from->startOfDay(); $day->lte($to); $day = $day->addDay()) {
            $buckets[$day->format('Y-m-d')] = ['date' => $day->format('Y-m-d'), 'revenue' => 0.0, 'orders' => 0];
        }

        Order::completed()
            ->whereBetween('paid_at', [$start, $end])
            ->get(['id', 'total_price', 'paid_at'])
            ->each(function (Order $order) use (&$buckets) {
                $key = BusinessTime::toBusiness($order->paid_at)->format('Y-m-d');

                if (isset($buckets[$key])) {
                    $buckets[$key]['revenue'] += $order->total_price;
                    $buckets[$key]['orders']++;
                }
            });

        return array_values(array_map(function (array $b) {
            $b['revenue'] = round($b['revenue'], 2);

            return $b;
        }, $buckets));
    }

    /** @return list<array<string, mixed>> */
    public function topProducts(string $period, int $limit): array
    {
        return $this->soldLines($period)
            ->groupBy('p.id', 'p.name', 'p.image_url')
            ->selectRaw('p.id as product_id, p.name, p.image_url, sum(op.quantity) as quantity_sold, sum(op.quantity * op.price_at_sale) as revenue')
            ->orderByDesc('quantity_sold')
            ->orderBy('p.id')
            ->limit($limit)
            ->get()
            ->map(fn ($r) => [
                'product_id' => (int) $r->product_id,
                'name' => $r->name,
                'image_url' => $r->image_url,
                'quantity_sold' => (int) $r->quantity_sold,
                'revenue' => round((float) $r->revenue, 2),
            ])
            ->all();
    }

    /** @return list<array<string, mixed>> */
    public function topCategories(string $period, int $limit): array
    {
        return $this->soldLines($period)
            ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
            ->groupBy('c.id', 'c.name')
            ->selectRaw("c.id as category_id, coalesce(c.name, 'Uncategorized') as name, sum(op.quantity) as quantity_sold, sum(op.quantity * op.price_at_sale) as revenue")
            ->orderByDesc('quantity_sold')
            ->orderBy('c.id')
            ->limit($limit)
            ->get()
            ->map(fn ($r) => [
                'category_id' => $r->category_id !== null ? (int) $r->category_id : null,
                'name' => $r->name,
                'quantity_sold' => (int) $r->quantity_sold,
                'revenue' => round((float) $r->revenue, 2),
            ])
            ->all();
    }

    /** @return list<array<string, mixed>> */
    public function topStaff(string $period, int $limit): array
    {
        $query = DB::table('orders as o')
            ->join('users as u', 'u.id', '=', 'o.user_id')
            ->where('o.status', Order::STATUS_COMPLETED);

        $this->applyPeriod($query, 'o.paid_at', $period);

        return $query
            ->groupBy('u.id', 'u.name', 'u.email')
            ->selectRaw('u.id as user_id, u.name, u.email, count(o.id) as orders, sum(o.total_price) as revenue')
            ->orderByDesc('revenue')
            ->orderBy('u.id')
            ->limit($limit)
            ->get()
            ->map(fn ($r) => [
                'user_id' => (int) $r->user_id,
                'name' => $r->name,
                'email' => $r->email,
                'orders' => (int) $r->orders,
                'revenue' => round((float) $r->revenue, 2),
            ])
            ->all();
    }

    /** @return Collection<int, Product> */
    public function lowStock(int $threshold, int $limit): Collection
    {
        return Product::with('category')
            ->lowStock($threshold)
            ->orderBy('stock_quantity')
            ->orderBy('id')
            ->limit($limit)
            ->get();
    }

    // ------------------------------------------------------------------

    /** Completed order lines joined to products (soft-deleted ones included). */
    private function soldLines(string $period): Builder
    {
        $query = DB::table('order_product as op')
            ->join('orders as o', 'o.id', '=', 'op.order_id')
            ->join('products as p', 'p.id', '=', 'op.product_id')
            ->where('o.status', Order::STATUS_COMPLETED);

        $this->applyPeriod($query, 'o.paid_at', $period);

        return $query;
    }

    private function applyPeriod(Builder $query, string $column, string $period): void
    {
        $range = BusinessTime::periodRange($period);

        if ($range !== null) {
            $query->whereBetween($column, [$range[0], $range[1]]);
        }
    }
}
