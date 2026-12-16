<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\Support\MakesOrders;
use Tests\TestCase;

/**
 * "Now" is Wed 2026-12-16 15:00 in Phnom Penh (UTC+7) = 08:00 UTC.
 * Week starts Monday 2026-12-14, month starts 2026-12-01.
 */
class AnalyticsTest extends TestCase
{
    use RefreshDatabase, MakesOrders;

    private User $admin;
    private User $ann;
    private User $bob;
    private Product $latte;   // 5.00, Drinks
    private Product $muffin;  // 2.00, Bakery
    private Product $mystery; // 1.00, no category

    protected function setUp(): void
    {
        parent::setUp();

        // freeze the clock in UTC: with a non-UTC test clock Carbon hydrates UTC database values in that zone
        $this->travelTo(Carbon::parse('2026-12-16 15:00:00', 'Asia/Phnom_Penh')->utc());

        $this->admin = User::factory()->admin()->create();
        $this->ann = User::factory()->create(['name' => 'Ann']);
        $this->bob = User::factory()->create(['name' => 'Bob']);

        $drinks = Category::factory()->create(['name' => 'Drinks']);
        $bakery = Category::factory()->create(['name' => 'Bakery']);

        $this->latte = Product::factory()->create(['name' => 'Latte', 'price' => 5, 'category_id' => $drinks->id, 'stock_quantity' => 4]);
        $this->muffin = Product::factory()->create(['name' => 'Muffin', 'price' => 2, 'category_id' => $bakery->id, 'stock_quantity' => 100]);
        $this->mystery = Product::factory()->create(['name' => 'Mystery', 'price' => 1, 'category_id' => null, 'stock_quantity' => 9]);

        // today 09:00 Phnom Penh (cash, Ann): latte x2 => 10 + 10% = 11.00
        $this->makeOrder($this->ann, [[$this->latte, 2]], 'cash', Carbon::parse('2026-12-16 09:00', 'Asia/Phnom_Penh'));
        // today 12:00 (khqr, Bob): muffin x5 => 10 + 10% = 11.00
        $this->makeOrder($this->bob, [[$this->muffin, 5]], 'khqr', Carbon::parse('2026-12-16 12:00', 'Asia/Phnom_Penh'));
        // Monday this week (cash, Ann): mystery x10 + latte x1 => 15 + 10% = 16.50
        $this->makeOrder($this->ann, [[$this->mystery, 10], [$this->latte, 1]], 'cash', Carbon::parse('2026-12-14 10:00', 'Asia/Phnom_Penh'));
        // earlier this month (cash, Bob): muffin x10 => 20 + 10% = 22.00
        $this->makeOrder($this->bob, [[$this->muffin, 10]], 'cash', Carbon::parse('2026-12-02 10:00', 'Asia/Phnom_Penh'));
        // last month: only counts for "all"
        $this->makeOrder($this->ann, [[$this->latte, 4]], 'cash', Carbon::parse('2026-11-20 10:00', 'Asia/Phnom_Penh'));
        // never counted: cancelled and pending
        $this->makeOrder($this->ann, [[$this->latte, 50]], 'khqr', null, 'cancelled');
        $this->makeOrder($this->ann, [[$this->latte, 50]], 'khqr', null, 'pending');
    }

    public function test_analytics_is_admin_only(): void
    {
        $this->getJson('/api/admin/analytics/summary')->assertUnauthorized();

        Sanctum::actingAs($this->ann);
        foreach (['summary', 'sales-series', 'top-products', 'top-categories', 'top-staff', 'low-stock'] as $endpoint) {
            $this->getJson("/api/admin/analytics/{$endpoint}")->assertForbidden();
        }
    }

    public function test_summary_kpis(): void
    {
        Sanctum::actingAs($this->admin);

        $r = $this->getJson('/api/admin/analytics/summary')->assertOk();

        $r->assertJsonPath('data.timezone', 'Asia/Phnom_Penh')
            // today
            ->assertJsonPath('data.periods.day.orders', 2)
            ->assertJsonPath('data.periods.day.revenue', 22)
            ->assertJsonPath('data.periods.day.average_order_value', 11)
            // this week (Mon-Sun)
            ->assertJsonPath('data.periods.week.orders', 3)
            ->assertJsonPath('data.periods.week.revenue', 38.5)
            ->assertJsonPath('data.periods.week.average_order_value', 12.83)
            // this month
            ->assertJsonPath('data.periods.month.orders', 4)
            ->assertJsonPath('data.periods.month.revenue', 60.5)
            // all time (completed only)
            ->assertJsonPath('data.totals.orders', 5)
            ->assertJsonPath('data.totals.revenue', 60.5 + 22)
            ->assertJsonPath('data.totals.staff', 2)
            ->assertJsonPath('data.totals.products', 3)
            ->assertJsonPath('data.totals.low_stock_products', 2) // latte 4, mystery 9 (< 10)
            ->assertJsonPath('data.totals.low_stock_threshold', 10)
            // 5*4 + 2*100 + 1*9
            ->assertJsonPath('data.totals.inventory_value', 229);
    }

    public function test_summary_with_no_sales_returns_zeroes(): void
    {
        \App\Models\Order::query()->delete();
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/admin/analytics/summary')
            ->assertOk()
            ->assertJsonPath('data.periods.day.orders', 0)
            ->assertJsonPath('data.periods.day.revenue', 0)
            ->assertJsonPath('data.periods.day.average_order_value', 0)
            ->assertJsonPath('data.totals.orders', 0);
    }

    public function test_sales_series_is_zero_filled_per_business_day(): void
    {
        Sanctum::actingAs($this->admin);

        $series = $this->getJson('/api/admin/analytics/sales-series?from=2026-12-13&to=2026-12-16')
            ->assertOk()
            ->json('data.series');

        $this->assertSame([
            ['date' => '2026-12-13', 'revenue' => 0, 'orders' => 0],
            ['date' => '2026-12-14', 'revenue' => 16.5, 'orders' => 1],
            ['date' => '2026-12-15', 'revenue' => 0, 'orders' => 0],
            ['date' => '2026-12-16', 'revenue' => 22, 'orders' => 2],
        ], $series);

        // default window: last 30 days ending today
        $default = $this->getJson('/api/admin/analytics/sales-series')->json('data');
        $this->assertCount(30, $default['series']);
        $this->assertSame('2026-12-16', $default['to']);

        $this->getJson('/api/admin/analytics/sales-series?from=2025-01-01&to=2026-12-16')->assertStatus(422);
        $this->getJson('/api/admin/analytics/sales-series?from=2026-12-16&to=2026-12-01')->assertStatus(422);
    }

    public function test_orders_near_midnight_land_on_the_business_day_not_the_utc_day(): void
    {
        // 2026-12-15 18:30 UTC == 2026-12-16 01:30 in Phnom Penh
        $this->makeOrder($this->ann, [[$this->mystery, 1]], 'cash', Carbon::parse('2026-12-15 18:30:00', 'UTC'));

        Sanctum::actingAs($this->admin);

        $series = collect($this->getJson('/api/admin/analytics/sales-series?from=2026-12-15&to=2026-12-16')->json('data.series'))
            ->keyBy('date');

        $this->assertSame(0, $series['2026-12-15']['orders']);
        $this->assertSame(3, $series['2026-12-16']['orders']);
    }

    public function test_top_products(): void
    {
        Sanctum::actingAs($this->admin);

        $month = $this->getJson('/api/admin/analytics/top-products?period=month&limit=2')->assertOk()->json('data');

        $this->assertSame('month', $month['period']);
        $this->assertSame(['Muffin', 'Mystery'], array_column($month['products'], 'name'));
        $this->assertSame(15, $month['products'][0]['quantity_sold']);
        $this->assertEquals(30.0, $month['products'][0]['revenue']);

        $day = $this->getJson('/api/admin/analytics/top-products?period=day')->json('data.products');
        $this->assertSame(['Muffin', 'Latte'], array_column($day, 'name'));

        $all = $this->getJson('/api/admin/analytics/top-products?period=all')->json('data.products');
        $this->assertSame(['Muffin', 'Mystery', 'Latte'], array_column($all, 'name')); // 15, 10, 7
        $this->assertSame(7, collect($all)->firstWhere('name', 'Latte')['quantity_sold']); // 2 + 1 + 4

        $this->getJson('/api/admin/analytics/top-products?period=year')->assertStatus(422);
        $this->getJson('/api/admin/analytics/top-products?limit=0')->assertStatus(422);
    }

    public function test_deleted_products_still_count_in_sales_history(): void
    {
        $this->muffin->delete();
        Sanctum::actingAs($this->admin);

        $names = array_column($this->getJson('/api/admin/analytics/top-products?period=month')->json('data.products'), 'name');
        $this->assertContains('Muffin', $names);
    }

    public function test_top_categories_group_uncategorised_products_together(): void
    {
        Sanctum::actingAs($this->admin);

        $categories = $this->getJson('/api/admin/analytics/top-categories?period=month')->assertOk()->json('data.categories');

        $byName = collect($categories)->keyBy('name');
        $this->assertSame(15, $byName['Bakery']['quantity_sold']);
        $this->assertSame(3, $byName['Drinks']['quantity_sold']);
        $this->assertSame(10, $byName['Uncategorized']['quantity_sold']);
        $this->assertNull($byName['Uncategorized']['category_id']);
        $this->assertSame('Bakery', $categories[0]['name']);
    }

    public function test_top_staff(): void
    {
        Sanctum::actingAs($this->admin);

        $staff = $this->getJson('/api/admin/analytics/top-staff?period=month')->assertOk()->json('data.staff');

        // Ann: 11 + 16.50 = 27.50 (2 orders), Bob: 11 + 22 = 33 (2 orders)
        $this->assertSame(['Bob', 'Ann'], array_column($staff, 'name'));
        $this->assertEquals(33.0, $staff[0]['revenue']);
        $this->assertSame(2, $staff[1]['orders']);

        $this->getJson('/api/admin/analytics/top-staff?period=month&limit=1')->assertJsonCount(1, 'data.staff');
    }

    public function test_low_stock_list(): void
    {
        Sanctum::actingAs($this->admin);

        $products = $this->getJson('/api/admin/analytics/low-stock')->assertOk()->json('data.products');
        $this->assertSame(['Latte', 'Mystery'], array_column($products, 'name')); // lowest stock first

        $this->getJson('/api/admin/analytics/low-stock?threshold=5')->assertJsonCount(1, 'data.products');
    }
}
