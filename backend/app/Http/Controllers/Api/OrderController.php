<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Cart;
use App\Models\Order;
use App\Services\CheckoutService;
use App\Services\OrderCalculationService;
use App\Support\BusinessTime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    private const WITH = ['user:id,name', 'items.product'];

    /**
     * GET /orders?status=completed|pending|cancelled|all&date=Y-m-d&payment_method=&user_id=&page=&per_page=
     * Staff only ever see their own orders; admins see everyone's (and may
     * filter with user_id). An empty result is a normal 200, not a 404.
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', 'in:pending,completed,cancelled,all'],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'payment_method' => ['nullable', 'in:cash,khqr'],
            'user_id' => ['nullable', 'integer'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $user = $request->user();
        $status = $request->input('status', 'completed');
        $dateColumn = $status === 'completed' ? 'paid_at' : 'created_at';

        $orders = Order::with(self::WITH)
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->when(! $user->isAdmin(), fn ($q) => $q->where('user_id', $user->id))
            ->when(
                $user->isAdmin() && $request->filled('user_id'),
                fn ($q) => $q->where('user_id', $request->integer('user_id'))
            )
            ->when($request->filled('payment_method'), fn ($q) => $q->where('payment_method', $request->input('payment_method')))
            ->when($request->filled('date'), function ($q) use ($request, $dateColumn) {
                [$from, $to] = BusinessTime::dayRange(BusinessTime::parseDate($request->input('date')));
                $q->whereBetween($dateColumn, [$from, $to]);
            })
            ->latest('id')
            ->paginate($request->integer('per_page', 15));

        return $this->ok([
            'orders' => OrderResource::collection($orders->items())->resolve(),
            'pagination' => $this->pagination($orders),
        ], 'Orders retrieved successfully.');
    }

    /**
     * GET /orders/{order}: receipt + payment status. For a pending KHQR order
     * this also asks Bakong and settles the order when paid, so the POS can poll
     * this endpoint safely (every ~3s) until `status` is `completed`.
     */
    public function show(Request $request, Order $order, CheckoutService $checkout): JsonResponse
    {
        $user = $request->user();

        if (! $user->isAdmin() && $order->user_id !== $user->id) {
            return $this->fail('You do not have permission to view this order.', 403);
        }

        $order = $checkout->refreshKhqr($order)->load(self::WITH);

        return $this->ok([
            'order' => (new OrderResource($order))->resolve(),
        ], 'Order retrieved successfully.');
    }

    /**
     * GET /orders/daily-summary?date=Y-m-d[&user_id=]
     * The logged-in cashier's own day (business timezone). Admins may pass
     * user_id to look at a specific cashier.
     */
    public function dailySummary(Request $request): JsonResponse
    {
        $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $viewer = $request->user();
        $targetId = $viewer->isAdmin() && $request->filled('user_id')
            ? $request->integer('user_id')
            : $viewer->id;

        $day = BusinessTime::parseDate($request->input('date'));
        [$from, $to] = BusinessTime::dayRange($day);

        $base = Order::completed()
            ->where('user_id', $targetId)
            ->whereBetween('paid_at', [$from, $to]);

        $rows = (clone $base)->get(['id', 'payment_method', 'total_price']);

        $byMethod = [];
        foreach ([Order::METHOD_CASH, Order::METHOD_KHQR] as $method) {
            $subset = $rows->where('payment_method', $method);
            $byMethod[$method] = [
                'orders' => $subset->count(),
                'revenue' => round((float) $subset->sum('total_price'), 2),
            ];
        }

        $revenue = round((float) $rows->sum('total_price'), 2);
        $count = $rows->count();

        $recent = (clone $base)
            ->with(self::WITH)
            ->orderByDesc('paid_at')
            ->orderByDesc('id')
            ->limit(10)
            ->get();

        $target = $targetId === $viewer->id ? $viewer : \App\Models\User::findOrFail($targetId);

        return $this->ok([
            'date' => $day->format('Y-m-d'),
            'timezone' => BusinessTime::timezone(),
            'cashier' => ['id' => $target->id, 'name' => $target->name],
            'total_revenue' => $revenue,
            'orders_count' => $count,
            'average_order_value' => $count > 0 ? round($revenue / $count, 2) : 0.0,
            'by_method' => $byMethod,
            'recent_orders' => OrderResource::collection($recent)->resolve(),
        ], 'Daily summary retrieved successfully.');
    }

    /**
     * POST /orders/quote { items: [{product_id, quantity}] }
     * Server-side pricing preview (authoritative tax rate, USD and KHR totals).
     */
    public function quote(Request $request, CheckoutService $checkout): JsonResponse
    {
        $request->validate(CheckoutService::itemRules());

        ['lines' => $lines, 'totals' => $t] = $checkout->quote($request->input('items'));

        return $this->ok([
            'items' => $lines->map(fn (array $l) => [
                'product_id' => $l['product']->id,
                'name' => $l['product']->name,
                'image_url' => $l['product']->image_url,
                'quantity' => $l['quantity'],
                'price' => $l['product']->price,
                'line_total' => round($l['product']->price * $l['quantity'], 2),
                'stock_quantity' => $l['product']->stock_quantity,
            ])->values(),
            'sub_total_price' => $t['sub_total'],
            'tax_rate' => $t['tax_rate'],
            'tax_amount' => $t['tax_amount'],
            'total_price' => $t['total'],
            'total_khr' => $t['total_khr'],
            'exchange_rate' => $t['exchange_rate'],
        ], 'Order quote calculated successfully.');
    }

    /**
     * POST /orders/checkout/cash
     * { items: [{product_id, quantity}], cash_tendered }
     * 201 -> data.order (status completed, with change_due)
     * 422 -> INSUFFICIENT_STOCK | cash_tendered below total | validation
     */
    public function cashCheckout(Request $request, CheckoutService $checkout): JsonResponse
    {
        $request->validate(CheckoutService::itemRules() + [
            'payment_method' => ['nullable', 'in:cash'],
            'cash_tendered' => ['required', 'numeric', 'min:0', 'max:99999999'],
        ]);

        $order = $checkout->cash(
            $request->user(),
            $request->input('items'),
            (float) $request->input('cash_tendered'),
        );

        return $this->ok([
            'order' => (new OrderResource($order->load(self::WITH)))->resolve(),
        ], 'Cash checkout completed successfully.', 201);
    }

    /**
     * @deprecated cart based summary kept for older clients. Use POST /orders/quote.
     */
    public function orderSummary(Request $request, OrderCalculationService $calculator): JsonResponse
    {
        $cartItems = Cart::where('user_id', $request->user()->id)
            ->with('product')
            ->get();

        if ($cartItems->isEmpty()) {
            return $this->fail('There are no products in cart.', 404);
        }

        $items = $cartItems->map(fn ($item) => [
            'product_id' => $item->product_id,
            'product_name' => $item->product->name,
            'product_price' => $item->product->price,
            'product_quantity' => $item->quantity,
            'product_subTotal' => $item->product->price * $item->quantity,
        ]);

        $calculation = $calculator->calculation($cartItems);

        return $this->ok([
            'items' => $items,
            'total' => $calculation['total'],
            'subTotal' => $calculation['subTotal'],
            'taxRate' => $calculation['taxRate'],
            'taxAmount' => $calculation['taxAmount'],
            'totalKhr' => $calculation['totalKhr'],
        ], 'Order summary retrieved successfully.');
    }
}
