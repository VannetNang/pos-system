<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\Support\MakesOrders;
use Tests\TestCase;

class DailySummaryTest extends TestCase
{
    use RefreshDatabase, MakesOrders;

    private User $ann;
    private User $bob;
    private Product $latte;

    protected function setUp(): void
    {
        parent::setUp();

        // Wed 2026-12-16 15:00 in Phnom Penh
        // freeze the clock in UTC: with a non-UTC test clock Carbon hydrates UTC database values in that zone
        $this->travelTo(Carbon::parse('2026-12-16 15:00:00', 'Asia/Phnom_Penh')->utc());

        $this->ann = User::factory()->create(['name' => 'Ann']);
        $this->bob = User::factory()->create(['name' => 'Bob']);
        $this->latte = Product::factory()->create(['name' => 'Latte', 'price' => 10]);

        $at = fn (string $time) => Carbon::parse("2026-12-16 {$time}", 'Asia/Phnom_Penh');

        $this->makeOrder($this->ann, [[$this->latte, 1]], 'cash', $at('08:00')); // 11.00
        $this->makeOrder($this->ann, [[$this->latte, 2]], 'khqr', $at('10:00')); // 22.00
        $this->makeOrder($this->ann, [[$this->latte, 1]], 'cash', $at('11:00')); // 11.00
        // not counted: other cashier, other day, not completed
        $this->makeOrder($this->bob, [[$this->latte, 5]], 'cash', $at('09:00'));
        $this->makeOrder($this->ann, [[$this->latte, 1]], 'cash', Carbon::parse('2026-12-15 20:00', 'Asia/Phnom_Penh'));
        $this->makeOrder($this->ann, [[$this->latte, 1]], 'khqr', null, 'pending');
    }

    public function test_cashier_sees_only_their_own_day_split_by_payment_method(): void
    {
        Sanctum::actingAs($this->ann);

        $this->getJson('/api/orders/daily-summary')
            ->assertOk()
            ->assertJsonPath('data.date', '2026-12-16')
            ->assertJsonPath('data.timezone', 'Asia/Phnom_Penh')
            ->assertJsonPath('data.cashier.name', 'Ann')
            ->assertJsonPath('data.total_revenue', 44)
            ->assertJsonPath('data.orders_count', 3)
            ->assertJsonPath('data.average_order_value', 14.67)
            ->assertJsonPath('data.by_method.cash.orders', 2)
            ->assertJsonPath('data.by_method.cash.revenue', 22)
            ->assertJsonPath('data.by_method.khqr.orders', 1)
            ->assertJsonPath('data.by_method.khqr.revenue', 22)
            ->assertJsonCount(3, 'data.recent_orders')
            ->assertJsonPath('data.recent_orders.0.payment_method', 'cash') // newest first (11:00)
            ->assertJsonPath('data.recent_orders.0.items.0.name', 'Latte');
    }

    public function test_a_past_day_and_an_empty_day(): void
    {
        Sanctum::actingAs($this->ann);

        $this->getJson('/api/orders/daily-summary?date=2026-12-15')
            ->assertOk()
            ->assertJsonPath('data.orders_count', 1)
            ->assertJsonPath('data.total_revenue', 11);

        $this->getJson('/api/orders/daily-summary?date=2026-12-01')
            ->assertOk()
            ->assertJsonPath('data.orders_count', 0)
            ->assertJsonPath('data.total_revenue', 0)
            ->assertJsonPath('data.average_order_value', 0)
            ->assertJsonPath('data.by_method.cash.orders', 0)
            ->assertJsonPath('data.by_method.khqr.revenue', 0)
            ->assertJsonCount(0, 'data.recent_orders');

        $this->getJson('/api/orders/daily-summary?date=16-12-2026')->assertStatus(422);
    }

    public function test_staff_cannot_peek_at_another_cashier_but_admins_can(): void
    {
        Sanctum::actingAs($this->bob);
        // the user_id filter is ignored for non-admins: Bob always gets Bob
        $this->getJson("/api/orders/daily-summary?user_id={$this->ann->id}")
            ->assertJsonPath('data.cashier.name', 'Bob')
            ->assertJsonPath('data.orders_count', 1);

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson("/api/orders/daily-summary?user_id={$this->ann->id}")
            ->assertJsonPath('data.cashier.name', 'Ann')
            ->assertJsonPath('data.orders_count', 3);
    }

    public function test_order_list_filters_and_pagination(): void
    {
        Sanctum::actingAs($this->ann);

        $this->getJson('/api/orders')->assertOk()->assertJsonPath('data.pagination.total', 4); // completed only
        $this->getJson('/api/orders?status=pending')->assertJsonPath('data.pagination.total', 1);
        $this->getJson('/api/orders?status=all')->assertJsonPath('data.pagination.total', 5);
        $this->getJson('/api/orders?payment_method=khqr')->assertJsonPath('data.pagination.total', 1);
        $this->getJson('/api/orders?date=2026-12-16')->assertJsonPath('data.pagination.total', 3);
        $this->getJson('/api/orders?per_page=2')->assertJsonCount(2, 'data.orders')->assertJsonPath('data.pagination.last_page', 2);

        // empty list is a 200, not a 404
        $this->getJson('/api/orders?date=2020-01-01')->assertOk()->assertJsonCount(0, 'data.orders');
    }
}
