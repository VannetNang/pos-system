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
        $now = BusinessTime::now();
        $previousRanges = [
            'day' => BusinessTime::range($now->subDay()->startOfDay(), $now->subDay()->endOfDay()),
            'week' => BusinessTime::range($now->subWeek()->startOfWeek(), $now->subWeek()->endOfWeek()),
            'month' => BusinessTime::range($now->subMonthNoOverflow()->startOfMonth(), $now->subMonthNoOverflow()->endOfMonth()),
        ];

        foreach (['day', 'week', 'month'] as $period) {
            [$from, $to] = BusinessTime::periodRange($period);

            $row = Order::completed()
                ->whereBetween('paid_at', [$from, $to])
                ->selectRaw('count(*) as orders, coalesce(sum(total_price), 0) as revenue')
                ->first();

            $orders = (int) $row->orders;
            $revenue = round((float) $row->revenue, 2);

            [$prevFrom, $prevTo] = $previousRanges[$period];
            $previousRow = Order::completed()
                ->whereBetween('paid_at', [$prevFrom, $prevTo])
                ->selectRaw('count(*) as orders, coalesce(sum(total_price), 0) as revenue')
                ->first();
            $previousOrders = (int) $previousRow->orders;
            $previousRevenue = round((float) $previousRow->revenue, 2);

            $periods[$period] = [
                'from' => BusinessTime::toBusiness($from)->toIso8601String(),
                'to' => BusinessTime::toBusiness($to)->toIso8601String(),
                'revenue' => $revenue,
                'orders' => $orders,
                'average_order_value' => $orders > 0 ? round($revenue / $orders, 2) : 0.0,
                'previous' => [
                    'revenue' => $previousRevenue,
                    'orders' => $previousOrders,
                    'average_order_value' => $previousOrders > 0 ? round($previousRevenue / $previousOrders, 2) : 0.0,
                ],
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
                'out_of_stock_products' => Product::where('stock_quantity', '<=', 0)->count(),
                'inventory_value' => round((float) $inventoryValue, 2),
                'low_stock_threshold' => (int) config('pos.low_stock_threshold'),
            ],
        ];
    }

    /**
     * Payment split, sales by business hour (0-23) and category revenue share.
     *
     * @param  'day'|'week'|'month'|'all'  $period
     * @return array<string, mixed>
     */
    public function insights(string $period): array
    {
        $range = BusinessTime::periodRange($period);
        $applyRange = function ($query, string $column = 'paid_at') use ($range) {
            if ($range !== null) {
                $query->whereBetween($column, [$range[0], $range[1]]);
            }

            return $query;
        };

        // Payment split
        $payment = [
            Order::METHOD_CASH => ['orders' => 0, 'revenue' => 0.0],
            Order::METHOD_KHQR => ['orders' => 0, 'revenue' => 0.0],
        ];
        $paymentRows = $applyRange(
            DB::table('orders')
                ->where('status', Order::STATUS_COMPLETED)
                ->groupBy('payment_method')
                ->selectRaw('payment_method, count(*) as orders, coalesce(sum(total_price), 0) as revenue')
        )->get();

        foreach ($paymentRows as $row) {
            if (isset($payment[$row->payment_method])) {
                $payment[$row->payment_method] = [
                    'orders' => (int) $row->orders,
                    'revenue' => round((float) $row->revenue, 2),
                ];
            }
        }

        // Sales by business hour (Asia/Phnom_Penh)
        $hourBuckets = [];
        for ($hour = 0; $hour < 24; $hour++) {
            $hourBuckets[sprintf('%02d', $hour)] = [
                'hour' => sprintf('%02d', $hour),
                'orders' => 0,
                'revenue' => 0.0,
            ];
        }

        $orderRows = $applyRange(
            DB::table('orders')
                ->where('status', Order::STATUS_COMPLETED)
                ->select(['total_price', 'paid_at'])
        )->get();

        foreach ($orderRows as $order) {
            $key = BusinessTime::toBusiness(CarbonImmutable::parse($order->paid_at))->format('H');

            if (isset($hourBuckets[$key])) {
                $hourBuckets[$key]['orders']++;
                $hourBuckets[$key]['revenue'] += (float) $order->total_price;
            }
        }

        $byHour = array_values(array_map(function (array $bucket) {
            $bucket['revenue'] = round($bucket['revenue'], 2);

            return $bucket;
        }, $hourBuckets));

        // Category revenue share (all categories, including zero-sale ones)
        $categorySales = $applyRange(
            DB::table('order_product as op')
                ->join('orders as o', 'o.id', '=', 'op.order_id')
                ->join('products as p', 'p.id', '=', 'op.product_id')
                ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
                ->where('o.status', Order::STATUS_COMPLETED)
                ->groupBy('c.id', 'c.name')
                ->selectRaw("c.id as category_id, coalesce(c.name, 'Uncategorized') as name, sum(op.quantity * op.price_at_sale) as revenue, count(distinct o.id) as orders"),
            'o.paid_at'
        )->get();

        $salesByCategory = $categorySales->keyBy(fn ($row) => $row->category_id === null ? 'none' : 'id:' . $row->category_id);
        $categories = [];

        foreach (DB::table('categories')->orderBy('name')->get(['id', 'name']) as $category) {
            $row = $salesByCategory->get('id:' . $category->id);
            $categories[] = [
                'category_id' => (int) $category->id,
                'name' => $category->name,
                'revenue' => round((float) ($row->revenue ?? 0), 2),
                'orders' => (int) ($row->orders ?? 0),
            ];
        }

        $uncategorized = $salesByCategory->get('none');
        if ($uncategorized !== null) {
            $categories[] = [
                'category_id' => null,
                'name' => 'Uncategorized',
                'revenue' => round((float) $uncategorized->revenue, 2),
                'orders' => (int) $uncategorized->orders,
            ];
        }

        usort($categories, fn ($a, $b) => [$b['revenue'], $a['name']] <=> [$a['revenue'], $b['name']]);

        return [
            'period' => $period,
            'payment_split' => $payment,
            'sales_by_hour' => $byHour,
            'category_share' => $categories,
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

    /**
     * Every account with its completed-order totals in the selected period,
     * plus the global staff counts for the Staff Management KPI cards.
     *
     * @param  'week'|'month'|'all'  $period
     * @return array<string, mixed>
     */
    public function staffPerformance(string $period): array
    {
        $range = BusinessTime::periodRange($period);

        $orders = DB::table('orders as o')
            ->where('o.status', Order::STATUS_COMPLETED)
            ->when($range !== null, fn ($q) => $q->whereBetween('o.paid_at', [$range[0], $range[1]]))
            ->groupBy('o.user_id')
            ->selectRaw('o.user_id, count(*) as orders, coalesce(sum(o.total_price), 0) as revenue')
            ->get()
            ->keyBy('user_id');

        $staff = User::query()
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'role', 'is_active'])
            ->map(function (User $user) use ($orders) {
                $row = $orders->get($user->id);
                $count = (int) ($row->orders ?? 0);
                $revenue = round((float) ($row->revenue ?? 0), 2);

                return [
                    'user_id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'is_active' => (bool) $user->is_active,
                    'orders' => $count,
                    'revenue' => $revenue,
                    'average_order_value' => $count > 0 ? round($revenue / $count, 2) : 0.0,
                ];
            })
            ->values()
            ->all();

        return [
            'range' => $period,
            'staff' => $staff,
            'counts' => [
                'total' => User::count(),
                'active' => User::where('is_active', true)->count(),
                'cashiers' => User::where('role', 'staff')->count(),
                'admins' => User::where('role', 'admin')->count(),
            ],
        ];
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
