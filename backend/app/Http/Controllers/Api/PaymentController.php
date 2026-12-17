<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\CheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    private const WITH = ['user:id,name', 'items.product'];

    /**
     * POST /orders/checkout/qr { items: [{product_id, quantity}] }
     * 201 -> data: { order, qr, md5, amount_khr, expires_at }
     * Poll GET /orders/{order.id} (or POST /verify) until order.status is `completed`.
     */
    public function qrCheckout(Request $request, CheckoutService $checkout): JsonResponse
    {
        $request->validate(CheckoutService::itemRules() + [
            'payment_method' => ['nullable', 'in:khqr'],
        ]);

        $order = $checkout->startKhqr($request->user(), $request->input('items'));

        return $this->ok([
            'order' => (new OrderResource($order->load(self::WITH)))->resolve(),
            'qr' => $order->qr_payload,
            'md5' => $order->md5,
            'amount_khr' => $order->total_khr,
            'expires_at' => $order->expires_at?->toIso8601String(),
        ], 'KHQR code generated successfully.', 201);
    }

    /**
     * POST /orders/checkout/qr/verify { order_id } or { md5 }
     * Idempotent. Always 200 for a known order: check data.paid / data.order.status.
     */
    public function verifyTransaction(Request $request, CheckoutService $checkout): JsonResponse
    {
        $request->validate([
            'order_id' => ['required_without:md5', 'nullable', 'integer'],
            'md5' => ['required_without:order_id', 'nullable', 'string', 'size:32'],
        ]);

        $order = Order::where('user_id', $request->user()->id)
            ->where('payment_method', Order::METHOD_KHQR)
            ->when($request->filled('order_id'), fn ($q) => $q->whereKey($request->integer('order_id')))
            ->when(! $request->filled('order_id'), fn ($q) => $q->where('md5', $request->input('md5')))
            ->first();

        if (! $order) {
            return $this->fail('KHQR order not found.', 404);
        }

        $order = $checkout->refreshKhqr($order)->load(self::WITH);
        $paid = $order->status === Order::STATUS_COMPLETED;

        return $this->ok([
            'paid' => $paid,
            'order' => (new OrderResource($order))->resolve(),
        ], $paid ? 'Transaction verified successfully.' : 'Payment not received yet.');
    }

    /**
     * POST /orders/checkout/qr/cancel { order_id }
     * 200 cancelled (idempotent) | 409 if the customer already paid.
     */
    public function cancelTransaction(Request $request, CheckoutService $checkout): JsonResponse
    {
        $request->validate([
            'order_id' => ['required', 'integer'],
        ]);

        $order = Order::where('user_id', $request->user()->id)
            ->where('payment_method', Order::METHOD_KHQR)
            ->whereKey($request->integer('order_id'))
            ->first();

        if (! $order) {
            return $this->fail('KHQR order not found.', 404);
        }

        // never cancel a sale the customer has already paid for
        $order = $checkout->refreshKhqr($order);

        if ($order->status === Order::STATUS_COMPLETED) {
            return $this->fail('This order has already been paid.', 409, 'ALREADY_PAID', [
                'order' => (new OrderResource($order->load(self::WITH)))->resolve(),
            ]);
        }

        $order = $checkout->cancelKhqr($order);

        return $this->ok([
            'order' => (new OrderResource($order->load(self::WITH)))->resolve(),
        ], 'Order cancelled successfully.');
    }
}
