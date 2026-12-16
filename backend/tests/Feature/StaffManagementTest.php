<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Support\MakesOrders;
use Tests\TestCase;

class StaffManagementTest extends TestCase
{
    use RefreshDatabase, MakesOrders;

    private function admin(): User
    {
        return User::factory()->admin()->create();
    }

    private function newStaffPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Sokha',
            'email' => 'sokha@example.com',
            'password' => 'Temp-pass-1',
            'password_confirmation' => 'Temp-pass-1',
        ], $overrides);
    }

    public function test_login_returns_token_and_user_and_rejects_bad_credentials(): void
    {
        $user = User::factory()->create(['email' => 'a@example.com']);

        $this->postJson('/api/user/login', ['email' => 'a@example.com', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('data.user.email', 'a@example.com')
            ->assertJsonPath('data.user.role', 'staff')
            ->assertJsonPath('data.user.is_active', true)
            ->assertJsonMissingPath('data.user.password')
            ->assertJsonStructure(['data' => ['token']]);

        $this->postJson('/api/user/login', ['email' => 'a@example.com', 'password' => 'nope'])
            ->assertStatus(401)
            ->assertJsonPath('error', 'Incorrect credential information!')
            ->assertJsonPath('status', 'error');
    }

    public function test_me_returns_the_bare_user_and_logout_only_revokes_the_current_token(): void
    {
        $user = User::factory()->create();
        $phone = $user->createToken('phone')->plainTextToken;
        $till = $user->createToken('till')->plainTextToken;

        $this->withToken($till)->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('id', $user->id)
            ->assertJsonPath('role', 'staff');

        $this->withToken($till)->postJson('/api/user/logout')->assertOk();
        $this->assertSame(1, $user->tokens()->count());

        $this->app['auth']->forgetGuards();
        $this->withToken($till)->getJson('/api/user')->assertUnauthorized();

        $this->app['auth']->forgetGuards();
        $this->withToken($phone)->getJson('/api/user')->assertOk();
    }

    public function test_only_admins_can_create_staff(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/users', $this->newStaffPayload())->assertForbidden();
        $this->getJson('/api/users')->assertForbidden();

        Sanctum::actingAs($this->admin());
        $this->postJson('/api/users', $this->newStaffPayload())
            ->assertCreated()
            ->assertJsonPath('data.user.role', 'staff')
            ->assertJsonPath('data.user.is_active', true)
            ->assertJsonMissingPath('data.token');

        $this->assertTrue(User::where('email', 'sokha@example.com')->first()->is_active);
    }

    public function test_staff_creation_is_validated(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/users', $this->newStaffPayload(['email' => 'sokha@example.com']))->assertCreated();
        $this->postJson('/api/users', $this->newStaffPayload())->assertStatus(422)->assertJsonValidationErrors('email');
        $this->postJson('/api/users', $this->newStaffPayload(['email' => 'b@example.com', 'password' => 'short', 'password_confirmation' => 'short']))
            ->assertStatus(422)->assertJsonValidationErrors('password');
        $this->postJson('/api/users', $this->newStaffPayload(['email' => 'c@example.com', 'password_confirmation' => 'different']))
            ->assertStatus(422)->assertJsonValidationErrors('password');
        $this->postJson('/api/users', $this->newStaffPayload(['email' => 'd@example.com', 'role' => 'owner']))
            ->assertStatus(422)->assertJsonValidationErrors('role');
    }

    public function test_legacy_register_route_still_works_for_admins(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/user/register', $this->newStaffPayload())->assertCreated();
    }

    public function test_staff_list_includes_order_stats_and_filters(): void
    {
        $admin = $this->admin();
        $busy = User::factory()->create(['name' => 'Busy Bee']);
        User::factory()->create(['name' => 'Idle Ida', 'is_active' => false]);
        $latte = Product::factory()->create(['price' => 10]);

        $this->makeOrder($busy, [[$latte, 1]]);
        $this->makeOrder($busy, [[$latte, 2]]);
        $this->makeOrder($busy, [[$latte, 1]], status: 'cancelled');

        Sanctum::actingAs($admin);

        $this->getJson('/api/users')
            ->assertOk()
            ->assertJsonCount(2, 'data.users') // admins are excluded by default
            ->assertJsonPath('data.pagination.total', 2);

        $busyRow = collect($this->getJson('/api/users?search=busy')->json('data.users'))->first();
        $this->assertSame(2, $busyRow['completed_orders_count']);
        $this->assertEquals(33.0, $busyRow['completed_revenue']); // 11 + 22

        $this->getJson('/api/users?is_active=0')->assertJsonCount(1, 'data.users');
        // admin + Busy Bee + Idle Ida + the admin that the product factory creates as creator
        $this->getJson('/api/users?role=all')->assertJsonCount(4, 'data.users');
    }

    public function test_deactivating_staff_revokes_tokens_and_blocks_access(): void
    {
        $staff = User::factory()->create(['email' => 'cashier@example.com']);
        $token = $staff->createToken('till')->plainTextToken;

        Sanctum::actingAs($this->admin());
        $this->patchJson("/api/users/{$staff->id}", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.user.is_active', false);

        $this->assertSame(0, $staff->tokens()->count());

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/user')->assertUnauthorized();

        $this->postJson('/api/user/login', ['email' => 'cashier@example.com', 'password' => 'password'])
            ->assertStatus(403)
            ->assertJsonPath('code', 'ACCOUNT_DEACTIVATED');

        // a still-valid token on a deactivated account is rejected as well
        $stale = $staff->createToken('stale')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withToken($stale)->getJson('/api/user')->assertStatus(403)->assertJsonPath('code', 'ACCOUNT_DEACTIVATED');

        // ...and can be switched back on
        Sanctum::actingAs($this->admin());
        $this->patchJson("/api/users/{$staff->id}", ['is_active' => true])->assertOk();
        $this->postJson('/api/user/login', ['email' => 'cashier@example.com', 'password' => 'password'])->assertOk();
    }

    public function test_admin_cannot_deactivate_demote_or_delete_themselves(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);

        $this->patchJson("/api/users/{$admin->id}", ['is_active' => false])->assertForbidden();
        $this->patchJson("/api/users/{$admin->id}", ['role' => 'staff'])->assertForbidden();
        $this->deleteJson("/api/users/{$admin->id}")->assertForbidden();

        $this->patchJson("/api/users/{$admin->id}", ['name' => 'Renamed boss'])->assertOk();
    }

    public function test_users_with_orders_are_never_deleted_so_history_survives(): void
    {
        $admin = $this->admin();
        $seller = User::factory()->create();
        $newbie = User::factory()->create();
        $order = $this->makeOrder($seller, [[Product::factory()->create(), 1]]);

        Sanctum::actingAs($admin);

        $this->deleteJson("/api/users/{$seller->id}")
            ->assertStatus(409)
            ->assertJsonPath('code', 'USER_HAS_ORDERS');
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'user_id' => $seller->id]);

        $this->deleteJson("/api/users/{$newbie->id}")->assertOk();
        $this->assertDatabaseMissing('users', ['id' => $newbie->id]);

        $this->deleteJson("/api/user/{$newbie->id}")->assertNotFound(); // legacy alias, already gone
    }

    public function test_reset_password_changes_it_and_signs_the_user_out(): void
    {
        $staff = User::factory()->create(['email' => 'cashier@example.com']);
        $staff->createToken('till');

        Sanctum::actingAs($this->admin());

        $this->postJson("/api/users/{$staff->id}/reset-password", [
            'password' => 'Brand-new-9',
            'password_confirmation' => 'Brand-new-9',
        ])->assertOk();

        $this->assertSame(0, $staff->tokens()->count());
        $this->postJson('/api/user/login', ['email' => 'cashier@example.com', 'password' => 'password'])->assertStatus(401);
        $this->postJson('/api/user/login', ['email' => 'cashier@example.com', 'password' => 'Brand-new-9'])->assertOk();

        $this->postJson("/api/users/{$staff->id}/reset-password", ['password' => 'x', 'password_confirmation' => 'x'])
            ->assertStatus(422);
    }
}
