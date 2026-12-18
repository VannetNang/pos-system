<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Services\AnalyticsService;
use App\Support\BusinessTime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Admin dashboard data. Everything is computed from COMPLETED orders.
 * Routes are behind the `admin` middleware.
 */
class AnalyticsController extends Controller
{
    public function __construct(private readonly AnalyticsService $analytics)
    {
    }

    /** GET /admin/analytics/summary: KPI cards (day/week/month + all-time totals). */
    public function summary(): JsonResponse
    {
        return $this->ok($this->analytics->summary(), 'Analytics summary retrieved successfully.');
    }

    /** GET /admin/analytics/sales-series?from=Y-m-d&to=Y-m-d (default: last 30 days, max 366). */
    public function salesSeries(Request $request): JsonResponse
    {
        $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
        ]);

        $to = BusinessTime::parseDate($request->input('to'));
        $from = $request->filled('from')
            ? BusinessTime::parseDate($request->input('from'))
            : $to->subDays(29);

        if ($from->diffInDays($to) > 365) {
            return $this->fail('The date range cannot be longer than 366 days.', 422, 'RANGE_TOO_LARGE');
        }

        return $this->ok([
            'timezone' => BusinessTime::timezone(),
            'from' => $from->format('Y-m-d'),
            'to' => $to->format('Y-m-d'),
            'series' => $this->analytics->salesSeries($from, $to),
        ], 'Sales series retrieved successfully.');
    }

    /** GET /admin/analytics/top-products?period=day|week|month|all&limit=5 */
    public function topProducts(Request $request): JsonResponse
    {
        [$period, $limit] = $this->periodAndLimit($request, 5);

        return $this->ok([
            'period' => $period,
            'products' => $this->analytics->topProducts($period, $limit),
        ], 'Top products retrieved successfully.');
    }

    /** GET /admin/analytics/top-categories?period=&limit= */
    public function topCategories(Request $request): JsonResponse
    {
        [$period, $limit] = $this->periodAndLimit($request, 5);

        return $this->ok([
            'period' => $period,
            'categories' => $this->analytics->topCategories($period, $limit),
        ], 'Top categories retrieved successfully.');
    }

    /** GET /admin/analytics/top-staff?period=&limit=3 */
    public function topStaff(Request $request): JsonResponse
    {
        [$period, $limit] = $this->periodAndLimit($request, 3);

        return $this->ok([
            'period' => $period,
            'staff' => $this->analytics->topStaff($period, $limit),
        ], 'Top staff retrieved successfully.');
    }

    /** GET /admin/analytics/insights?period=day|week|month|all */
    public function insights(Request $request): JsonResponse
    {
        $request->validate([
            'period' => ['nullable', 'in:day,week,month,all'],
        ]);

        return $this->ok(
            $this->analytics->insights($request->input('period', 'day')),
            'Insights retrieved successfully.'
        );
    }

    /** GET /admin/analytics/staff-performance?range=week|month|all */
    public function staffPerformance(Request $request): JsonResponse
    {
        $request->validate([
            'range' => ['nullable', 'in:week,month,all'],
        ]);

        return $this->ok(
            $this->analytics->staffPerformance($request->input('range', 'month')),
            'Staff performance retrieved successfully.'
        );
    }

    /** GET /admin/analytics/low-stock?threshold=10&limit=20 */
    public function lowStock(Request $request): JsonResponse
    {
        $request->validate([
            'threshold' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $threshold = $request->integer('threshold', (int) config('pos.low_stock_threshold'));

        return $this->ok([
            'threshold' => $threshold,
            'products' => ProductResource::collection(
                $this->analytics->lowStock($threshold, $request->integer('limit', 20))
            )->resolve(),
        ], 'Low stock products retrieved successfully.');
    }

    /** @return array{0: string, 1: int} */
    private function periodAndLimit(Request $request, int $defaultLimit): array
    {
        $request->validate([
            'period' => ['nullable', 'in:day,week,month,all'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        return [
            $request->input('period', 'month'),
            $request->integer('limit', $defaultLimit),
        ];
    }
}
