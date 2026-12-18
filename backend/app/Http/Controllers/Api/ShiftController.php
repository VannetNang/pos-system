<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\Shift;
use App\Support\BusinessTime;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShiftController extends Controller
{
    /**
     * GET /admin/shifts?user_id=&status=all|open|closed&date=&from=&to=&page=&per_page=
     * Filters by the shift opened_at timestamp; numbers are recomputed from completed orders.
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'user_id' => ['nullable', 'integer'],
            'status' => ['nullable', 'in:all,open,closed'],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $base = Shift::query()
            ->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('date'), function ($q) use ($request) {
                [$from, $to] = BusinessTime::dayRange(BusinessTime::parseDate($request->input('date')));
                $q->whereBetween('opened_at', [$from, $to]);
            })
            ->when($request->filled('from') || $request->filled('to'), function ($q) use ($request) {
                [$from, $to] = $this->rangeBounds($request);
                $q->whereBetween('opened_at', [$from, $to]);
            });

        // KPI summary ignores the status dropdown so active/closed counts stay meaningful.
        $allMatching = (clone $base)->with('user:id,name')->orderByDesc('opened_at')->orderByDesc('id')->get();
        $summary = [
            'active_shifts' => 0,
            'closed_shifts' => 0,
            'total_cash_variance' => 0.0,
            'total_sales_usd' => 0.0,
        ];

        foreach ($allMatching as $shift) {
            $numbers = $this->numbersFor($shift);

            if ($shift->status === Shift::STATUS_OPEN) {
                $summary['active_shifts']++;
            } else {
                $summary['closed_shifts']++;
            }

            if ($numbers['variance_usd'] !== null) {
                $summary['total_cash_variance'] += $numbers['variance_usd'];
            }

            $summary['total_sales_usd'] += $numbers['total_sales_usd'];
        }

        $summary['total_cash_variance'] = round($summary['total_cash_variance'], 2);
        $summary['total_sales_usd'] = round($summary['total_sales_usd'], 2);

        $status = $request->input('status', 'all');
        $query = (clone $base)
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->with('user:id,name')
            ->orderByDesc('opened_at')
            ->orderByDesc('id');

        $shifts = $query->paginate($request->integer('per_page', 15));

        return $this->ok([
            'shifts' => collect($shifts->items())->map(fn (Shift $shift) => $this->present($shift))->all(),
            'pagination' => $this->pagination($shifts),
            'summary' => $summary,
        ], 'Shifts retrieved successfully.');
    }

    /** GET /api/shifts/active: the signed-in user's open shift plus their latest shift. */
    public function active(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $open = Shift::query()
            ->where('user_id', $userId)
            ->where('status', Shift::STATUS_OPEN)
            ->orderByDesc('opened_at')
            ->orderByDesc('id')
            ->first();

        $latest = $open ?? Shift::query()
            ->where('user_id', $userId)
            ->orderByDesc('opened_at')
            ->orderByDesc('id')
            ->first();

        return $this->ok([
            'has_open_shift' => $open !== null,
            'shift' => $open ? $this->present($open->load('user:id,name')) : null,
            'latest_shift' => $latest ? $this->present($latest->load('user:id,name')) : null,
        ], 'Shift status retrieved successfully.');
    }

    /** POST /api/shifts/open { opening_cash_usd, opening_cash_khr? } */
    public function open(Request $request): JsonResponse
    {
        $fields = $request->validate([
            'opening_cash_usd' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'opening_cash_khr' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
        ]);

        $userId = $request->user()->id;

        $alreadyOpen = Shift::query()
            ->where('user_id', $userId)
            ->where('status', Shift::STATUS_OPEN)
            ->exists();

        if ($alreadyOpen) {
            return $this->fail('You already have an open shift. End it before starting a new one.', 409, 'SHIFT_ALREADY_OPEN');
        }

        $shift = Shift::create([
            'user_id' => $userId,
            'opened_at' => now(),
            'opening_cash_usd' => round((float) $fields['opening_cash_usd'], 2),
            'opening_cash_khr' => round((float) ($fields['opening_cash_khr'] ?? 0), 2),
            'status' => Shift::STATUS_OPEN,
        ]);

        return $this->ok([
            'shift' => $this->present($shift->load('user:id,name')),
        ], 'Shift started successfully.', 201);
    }

    /** POST /api/shifts/{shift}/close { actual_cash_usd, notes? } */
    public function close(Request $request, Shift $shift): JsonResponse
    {
        if ($shift->user_id !== $request->user()->id) {
            return $this->fail('You do not have permission to close this shift.', 403);
        }

        if ($shift->status !== Shift::STATUS_OPEN) {
            return $this->fail('This shift is already closed.', 422, 'SHIFT_ALREADY_CLOSED');
        }

        $fields = $request->validate([
            'actual_cash_usd' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $numbers = $this->numbersFor($shift);
        $actual = round((float) $fields['actual_cash_usd'], 2);

        $shift->update([
            'closed_at' => now(),
            'actual_cash_usd' => $actual,
            'expected_cash_usd' => $numbers['expected_cash_usd'],
            'variance_usd' => round($actual - $numbers['expected_cash_usd'], 2),
            'total_orders' => $numbers['total_orders'],
            'total_sales_usd' => $numbers['total_sales_usd'],
            'total_khqr_usd' => $numbers['total_khqr_usd'],
            'notes' => $fields['notes'] ?? null,
            'status' => Shift::STATUS_CLOSED,
        ]);

        return $this->ok([
            'shift' => $this->present($shift->refresh()->load('user:id,name')),
        ], 'Shift closed successfully.');
    }

    /** GET /admin/shifts/{shift} */
    public function show(Shift $shift): JsonResponse
    {
        $shift->load('user:id,name');

        $end = $shift->closed_at ?? now();
        $orders = Order::query()
            ->with(['user:id,name', 'items.product'])
            ->where('user_id', $shift->user_id)
            ->where('status', Order::STATUS_COMPLETED)
            ->whereBetween('paid_at', [$shift->opened_at, $end])
            ->orderByDesc('paid_at')
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        return $this->ok([
            'shift' => [
                ...$this->present($shift),
                'orders' => OrderResource::collection($orders)->resolve(),
            ],
        ], 'Shift retrieved successfully.');
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} */
    private function rangeBounds(Request $request): array
    {
        $from = $request->filled('from')
            ? BusinessTime::dayRange(BusinessTime::parseDate($request->input('from')))[0]
            : BusinessTime::dayRange(BusinessTime::parseDate($request->input('to')))[0];
        $to = $request->filled('to')
            ? BusinessTime::dayRange(BusinessTime::parseDate($request->input('to')))[1]
            : BusinessTime::dayRange(BusinessTime::parseDate($request->input('from')))[1];

        return [$from, $to];
    }

    /** @return array<string, mixed> */
    private function numbersFor(Shift $shift): array
    {
        $end = $shift->closed_at ?? now();

        $orders = Order::query()
            ->where('user_id', $shift->user_id)
            ->where('status', Order::STATUS_COMPLETED)
            ->whereBetween('paid_at', [$shift->opened_at, $end])
            ->get(['payment_method', 'total_price']);

        $cash = $orders->where('payment_method', Order::METHOD_CASH)->sum('total_price');
        $khqr = $orders->where('payment_method', Order::METHOD_KHQR)->sum('total_price');
        $sales = (float) $orders->sum('total_price');

        $expected = round((float) $shift->opening_cash_usd + (float) $cash, 2);
        $actual = $shift->actual_cash_usd !== null ? round((float) $shift->actual_cash_usd, 2) : null;
        $variance = $actual !== null ? round($actual - $expected, 2) : null;

        return [
            'expected_cash_usd' => $expected,
            'actual_cash_usd' => $actual,
            'variance_usd' => $variance,
            'total_orders' => $orders->count(),
            'total_sales_usd' => round($sales, 2),
            'total_khqr_usd' => round((float) $khqr, 2),
        ];
    }

    /** @return array<string, mixed> */
    private function present(Shift $shift): array
    {
        $numbers = $this->numbersFor($shift);
        $user = $shift->relationLoaded('user') ? $shift->user : null;

        return [
            'id' => $shift->id,
            'user_id' => $shift->user_id,
            'cashier' => $user ? ['id' => $user->id, 'name' => $user->name] : null,
            'opened_at' => $shift->opened_at?->toIso8601String(),
            'closed_at' => $shift->closed_at?->toIso8601String(),
            'opening_cash_usd' => round((float) $shift->opening_cash_usd, 2),
            'opening_cash_khr' => round((float) $shift->opening_cash_khr, 2),
            ...$numbers,
            'notes' => $shift->notes,
            'status' => $shift->status,
        ];
    }
}
