<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\Bakong\BakongGateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Support\FakeBakongGateway;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    private FakeBakongGateway $bakong;
    private User $cashier;
    private Product $latte;   // 4.50, stock 10
    private Product $muffin;  // 3.00, stock 5

    protected function setUp(): void
    {
        parent::setUp();

        $this->bakong = new FakeBakongGateway();
        $this->app->instance(BakongGateway::class, $this->bakong);

        $this->cashier = User::factory()->create();
        $this->latte = Product::factory()->create(['name' => 'Latte', 'price' => 4.50, 'stock_quantity' => 10]);
        $this->muffin = Product::factory()->create(['name' => 'Muffin', 'price' => 3.00, 'stock_quantity' => 5]);

        Sanctum::actingAs($this->cashier);
    }

    /** latte x2 (sent as two lines) + muffin x1 = 12.00 + 10% tax = 13.20 USD = 54,200 KHR */
    private function cart(): array
    {
        return [
            ['product_id' => $this->latte->id, 'quantity' => 1],
            ['product_id' => $this->muffin->id, 'quantity' => 1],
            ['product_id' => $this->latte->id, 'quantity' => 1],
        ];
    }

    public function test_quote_prices_the_cart_on_the_server(): void
    {
        $this->postJson('/api/orders/quote', ['items' => $this->cart()])
            ->assertOk()
            ->assertJsonPath('data.sub_total_price', 12)
            ->assertJsonPath('data.tax_rate', 10)
            ->assertJsonPath('data.tax_amount', 1.2)
            ->assertJsonPath('data.total_price', 13.2)
            ->assertJsonPath('data.total_khr', 54200)
            ->assertJsonCount(2, 'data.items'); // duplicate lines are merged
    }

    public function test_cash_checkout_completes_the_order_and_takes_stock(): void
    {
        $this->postJson('/api/orders/checkout/cash', [
            'items' => $this->cart(),
            'cash_tendered' => 20,
            // a tampered client price must be ignored
            'price' => 0.01,
        ])
            ->assertCreated()
            ->assertJsonPath('data.order.status', 'completed')
            ->assertJsonPath('data.order.payment_method', 'cash')
            ->assertJsonPath('data.order.total_price', 13.2)
            ->assertJsonPath('data.order.tax_amount', 1.2)
            ->assertJsonPath('data.order.cash_tendered', 20)
            ->assertJsonPath('data.order.change_due', 6.8)
            ->assertJsonPath('data.order.items.0.price_at_sale', 4.5);

        $this->assertSame(8, $this->latte->fresh()->stock_quantity);
        $this->assertSame(4, $this->muffin->fresh()->stock_quantity);
        $this->assertNotNull(Order::first()->paid_at);
    }

    public function test_cash_checkout_rejects_insufficient_stock_without_side_effects(): void
    {
        $this->postJson('/api/orders/checkout/cash', [
            'items' => [
                ['product_id' => $this->latte->id, 'quantity' => 2],
                ['product_id' => $this->muffin->id, 'quantity' => 6],
            ],
            'cash_tendered' => 100,
        ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'INSUFFICIENT_STOCK')
            ->assertJsonPath('data.items.0.product_id', $this->muffin->id)
            ->assertJsonPath('data.items.0.requested', 6)
            ->assertJsonPath('data.items.0.available', 5);

        $this->assertSame(0, Order::count());
        $this->assertSame(10, $this->latte->fresh()->stock_quantity);
    }

    public function test_cash_checkout_requires_enough_cash(): void
    {
        $this->postJson('/api/orders/checkout/cash', ['items' => $this->cart(), 'cash_tendered' => 13.19])
            ->assertStatus(422)
            ->assertJsonValidationErrors('cash_tendered');

        $this->assertSame(0, Order::count());
        $this->assertSame(10, $this->latte->fresh()->stock_quantity);
    }

    public function test_checkout_validates_items(): void
    {
        $this->postJson('/api/orders/checkout/cash', ['items' => [], 'cash_tendered' => 5])
            ->assertStatus(422)->assertJsonValidationErrors('items');

        $this->postJson('/api/orders/checkout/cash', [
            'items' => [['product_id' => 99999, 'quantity' => 1]], 'cash_tendered' => 5,
        ])->assertStatus(422)->assertJsonValidationErrors('items.0.product_id');

        $this->postJson('/api/orders/checkout/cash', [
            'items' => [['product_id' => $this->latte->id, 'quantity' => 0]], 'cash_tendered' => 5,
        ])->assertStatus(422)->assertJsonValidationErrors('items.0.quantity');

        $this->latte->delete(); // soft deleted products cannot be sold
        $this->postJson('/api/orders/checkout/cash', [
            'items' => [['product_id' => $this->latte->id, 'quantity' => 1]], 'cash_tendered' => 5,
        ])->assertStatus(422)->assertJsonValidationErrors('items.0.product_id');
    }

    public function test_khqr_checkout_creates_a_pending_order_with_a_khr_qr(): void
    {
        $response = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])
            ->assertCreated()
            ->assertJsonPath('data.order.status', 'pending')
            ->assertJsonPath('data.amount_khr', 54200)
            ->assertJsonPath('data.order.total_khr', 54200)
            ->assertJsonPath('data.order.exchange_rate', 4100);

        $order = Order::findOrFail($response->json('data.order.id'));

        $this->assertSame($order->md5, $response->json('data.md5'));
        $this->assertSame("FAKEQR|54200|ORD-{$order->id}", $response->json('data.qr'));
        $this->assertNotNull($order->expires_at);
        // stock is only taken once the customer has paid
        $this->assertSame(10, $this->latte->fresh()->stock_quantity);
    }

    public function test_every_khqr_order_gets_its_own_md5_and_old_pending_orders_are_retired(): void
    {
        $first = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data');
        $second = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data');

        $this->assertNotSame($first['md5'], $second['md5']);
        $this->assertSame('cancelled', Order::find($first['order']['id'])->status);
        $this->assertSame('pending', Order::find($second['order']['id'])->status);
    }

    public function test_polling_settles_a_paid_khqr_order_exactly_once(): void
    {
        $data = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data');
        $id = $data['order']['id'];

        $this->getJson("/api/orders/{$id}")
            ->assertOk()
            ->assertJsonPath('data.order.status', 'pending');

        $this->bakong->pay($data['md5']);

        foreach (range(1, 3) as $_) {
            $this->getJson("/api/orders/{$id}")
                ->assertOk()
                ->assertJsonPath('data.order.status', 'completed');
        }

        $this->postJson('/api/orders/checkout/qr/verify', ['order_id' => $id])
            ->assertOk()
            ->assertJsonPath('data.paid', true);

        $this->postJson('/api/orders/checkout/qr/verify', ['md5' => $data['md5']])
            ->assertOk()
            ->assertJsonPath('data.paid', true);

        // stock went down once, not once per poll
        $this->assertSame(8, $this->latte->fresh()->stock_quantity);
        $this->assertSame(4, $this->muffin->fresh()->stock_quantity);
        $this->assertNotNull(Order::find($id)->paid_at);
    }

    public function test_verify_reports_not_paid_yet_with_200(): void
    {
        $id = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data.order.id');

        $this->postJson('/api/orders/checkout/qr/verify', ['order_id' => $id])
            ->assertOk()
            ->assertJsonPath('data.paid', false)
            ->assertJsonPath('data.order.status', 'pending');
    }

    public function test_bakong_outage_does_not_break_polling(): void
    {
        $id = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data.order.id');

        $this->bakong->down = true;

        $this->getJson("/api/orders/{$id}")
            ->assertOk()
            ->assertJsonPath('data.order.status', 'pending');
    }

    public function test_unpaid_expired_khqr_orders_are_cancelled(): void
    {
        $id = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data.order.id');

        $this->travel(config('pos.qr_ttl_seconds') + 5)->seconds();

        $this->getJson("/api/orders/{$id}")->assertJsonPath('data.order.status', 'cancelled');
    }

    public function test_a_payment_that_arrives_after_expiry_is_still_honoured(): void
    {
        $data = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data');

        $this->travel(config('pos.qr_ttl_seconds') + 5)->seconds();
        $this->bakong->pay($data['md5']);

        $this->getJson("/api/orders/{$data['order']['id']}")->assertJsonPath('data.order.status', 'completed');
    }

    public function test_cancel_works_for_pending_and_refuses_paid_orders(): void
    {
        $pending = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data');

        $this->postJson('/api/orders/checkout/qr/cancel', ['order_id' => $pending['order']['id']])
            ->assertOk()
            ->assertJsonPath('data.order.status', 'cancelled');

        // idempotent
        $this->postJson('/api/orders/checkout/qr/cancel', ['order_id' => $pending['order']['id']])->assertOk();

        $paid = $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])->json('data');
        $this->bakong->pay($paid['md5']); // customer paid, cashier pressed cancel by mistake

        $this->postJson('/api/orders/checkout/qr/cancel', ['order_id' => $paid['order']['id']])
            ->assertStatus(409)
            ->assertJsonPath('code', 'ALREADY_PAID');

        $this->assertSame('completed', Order::find($paid['order']['id'])->status);
    }

    public function test_khqr_failure_returns_502_and_leaves_no_order(): void
    {
        $this->app->instance(BakongGateway::class, new class extends FakeBakongGateway {
            public function generateQr(int $amountKhr, string $billNumber): array
            {
                throw new \RuntimeException('config missing');
            }
        });

        $this->postJson('/api/orders/checkout/qr', ['items' => $this->cart()])
            ->assertStatus(502)
            ->assertJsonPath('code', 'KHQR_UNAVAILABLE');

        $this->assertSame(0, Order::count());
    }

    public function test_orders_are_private_to_their_cashier_but_visible_to_admins(): void
    {
        $id = $this->postJson('/api/orders/checkout/cash', ['items' => $this->cart(), 'cash_tendered' => 20])
            ->json('data.order.id');

        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/orders/{$id}")->assertForbidden();
        $this->getJson('/api/orders')->assertOk()->assertJsonCount(0, 'data.orders');

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson("/api/orders/{$id}")->assertOk();
        $this->getJson('/api/orders')->assertOk()->assertJsonCount(1, 'data.orders');

        $this->getJson('/api/orders/987654')->assertNotFound()->assertJsonPath('status', 'error');
    }
}
