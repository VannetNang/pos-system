<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Services\ProductImageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\Support\MakesOrders;
use Tests\TestCase;

class ProductApiTest extends TestCase
{
    use RefreshDatabase, MakesOrders;

    private array $destroyed = [];

    protected function setUp(): void
    {
        parent::setUp();

        $destroyed = &$this->destroyed;

        // never hit Cloudinary from tests
        $this->app->instance(ProductImageService::class, new class($destroyed) extends ProductImageService {
            public function __construct(private array &$destroyed)
            {
            }

            public function upload(UploadedFile $file): string
            {
                return 'https://res.cloudinary.com/demo/image/upload/products/new-image.webp';
            }

            public function destroy(?string $url): void
            {
                $this->destroyed[] = $url;
            }
        });
    }

    public function test_catalog_is_paginated_ten_at_a_time_and_public(): void
    {
        Product::factory()->count(23)->create();

        $this->getJson('/api/products')
            ->assertOk()
            ->assertJsonCount(10, 'data.products')
            ->assertJsonPath('data.pagination.total', 23)
            ->assertJsonPath('data.pagination.last_page', 3)
            ->assertJsonPath('data.pagination.per_page', 10);

        $this->getJson('/api/products?page=3')->assertJsonCount(3, 'data.products');
        $this->getJson('/api/products?per_page=100')->assertJsonCount(23, 'data.products');
        $this->getJson('/api/products?per_page=101')->assertStatus(422);
    }

    public function test_catalog_search_category_and_stock_filters(): void
    {
        $drinks = Category::factory()->create(['name' => 'Drinks', 'slug' => 'drinks']);
        $bakery = Category::factory()->create(['name' => 'Bakery', 'slug' => 'bakery']);

        Product::factory()->create(['name' => 'Iced Latte', 'category_id' => $drinks->id, 'stock_quantity' => 50]);
        Product::factory()->create(['name' => 'Hot Latte', 'category_id' => $drinks->id, 'stock_quantity' => 0]);
        Product::factory()->create(['name' => 'Croissant', 'description' => 'buttery latte-free', 'category_id' => $bakery->id, 'stock_quantity' => 3]);
        Product::factory()->create(['name' => 'Mystery', 'category_id' => null]);

        $this->getJson('/api/products?search=latte')->assertJsonCount(3, 'data.products'); // name or description
        $this->getJson('/api/products?search=iced')->assertJsonCount(1, 'data.products');
        $this->getJson("/api/products?category_id={$drinks->id}")->assertJsonCount(2, 'data.products');
        $this->getJson('/api/products?category=bakery')->assertJsonCount(1, 'data.products');
        $this->getJson('/api/products?category=drinks&in_stock=1')->assertJsonCount(1, 'data.products');
        $this->getJson('/api/products?low_stock=1')->assertJsonCount(2, 'data.products'); // stock 0 and 3 (< 10)
    }

    public function test_product_resource_exposes_category_and_low_stock_flag(): void
    {
        $category = Category::factory()->create(['name' => 'Bakery', 'slug' => 'bakery']);
        Product::factory()->create(['name' => 'Croissant', 'price' => 2.5, 'stock_quantity' => 9, 'category_id' => $category->id]);

        $this->getJson('/api/products')
            ->assertJsonPath('data.products.0.price', 2.5)
            ->assertJsonPath('data.products.0.is_low_stock', true)
            ->assertJsonPath('data.products.0.category.slug', 'bakery');
    }

    public function test_staff_cannot_create_update_or_delete_products(): void
    {
        $product = Product::factory()->create();
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/products', ['name' => 'X', 'price' => 1])->assertForbidden();
        $this->putJson("/api/products/{$product->id}", ['name' => 'Hacked'])->assertForbidden();
        $this->deleteJson("/api/products/{$product->id}")->assertForbidden();

        $this->assertSame($product->name, $product->fresh()->name);
        $this->assertNull($product->fresh()->deleted_at);
    }

    public function test_guests_cannot_write(): void
    {
        $product = Product::factory()->create();

        $this->postJson('/api/products', ['name' => 'X', 'price' => 1])->assertUnauthorized();
        $this->deleteJson("/api/products/{$product->id}")->assertUnauthorized();
    }

    public function test_admin_creates_a_product_with_a_category_and_image(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $category = Category::factory()->create();

        $this->post('/api/products', [
            'name' => 'Matcha',
            'description' => 'Green',
            'price' => '4.25',
            'stock_quantity' => '30',
            'category_id' => $category->id,
            'image_url' => UploadedFile::fake()->image('matcha.png'),
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.product.name', 'Matcha')
            ->assertJsonPath('data.product.price', 4.25)
            ->assertJsonPath('data.product.category.id', $category->id)
            ->assertJsonPath('data.product.image_url', 'https://res.cloudinary.com/demo/image/upload/products/new-image.webp');

        $this->postJson('/api/products', ['name' => 'Bad', 'price' => 1, 'category_id' => 9999])
            ->assertStatus(422)->assertJsonValidationErrors('category_id');
    }

    public function test_multipart_update_works_with_post_and_method_override(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $product = Product::factory()->create([
            'name' => 'Old',
            'price' => 2,
            'image_url' => 'https://res.cloudinary.com/demo/image/upload/products/old-image.webp',
        ]);

        $this->post("/api/products/{$product->id}", [
            '_method' => 'PUT',
            'name' => 'New name',
            'price' => '5.50',
            'stock_quantity' => '7',
            'image_url' => UploadedFile::fake()->image('new.webp'),
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.product.name', 'New name')
            ->assertJsonPath('data.product.price', 5.5)
            ->assertJsonPath('data.product.stock_quantity', 7);

        $fresh = $product->fresh();
        $this->assertSame('https://res.cloudinary.com/demo/image/upload/products/new-image.webp', $fresh->image_url);
        $this->assertSame(['https://res.cloudinary.com/demo/image/upload/products/old-image.webp'], $this->destroyed);
    }

    public function test_partial_update_does_not_blank_other_fields(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $product = Product::factory()->create(['name' => 'Keep me', 'price' => 3, 'stock_quantity' => 12]);

        $this->patchJson("/api/products/{$product->id}", ['stock_quantity' => 20])->assertOk();

        $fresh = $product->fresh();
        $this->assertSame('Keep me', $fresh->name);
        $this->assertSame(3.0, $fresh->price);
        $this->assertSame(20, $fresh->stock_quantity);

        $this->patchJson("/api/products/{$product->id}", ['name' => null])->assertStatus(422);
        $this->patchJson("/api/products/{$product->id}", ['stock_quantity' => -1])->assertStatus(422);
    }

    public function test_deleting_a_product_keeps_it_on_past_orders(): void
    {
        $admin = User::factory()->admin()->create();
        $product = Product::factory()->create(['name' => 'Retired latte', 'price' => 4]);
        $order = $this->makeOrder($admin, [[$product, 2]]);

        Sanctum::actingAs($admin);
        $this->deleteJson("/api/products/{$product->id}")->assertOk();

        $this->getJson('/api/products')->assertJsonCount(0, 'data.products');
        $this->getJson("/api/products/{$product->id}")->assertNotFound();
        $this->assertSame([], $this->destroyed); // image kept for old receipts

        $this->getJson("/api/orders/{$order->id}")
            ->assertOk()
            ->assertJsonPath('data.order.items.0.name', 'Retired latte')
            ->assertJsonPath('data.order.items.0.quantity', 2);
    }

    public function test_categories_crud_is_admin_only_and_slugs_are_unique(): void
    {
        $this->getJson('/api/categories')->assertOk(); // public

        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/categories', ['name' => 'Tea'])->assertForbidden();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->postJson('/api/categories', ['name' => 'Iced Tea'])
            ->assertCreated()->assertJsonPath('data.category.slug', 'iced-tea');
        $this->postJson('/api/categories', ['name' => 'Iced Tea'])->assertStatus(422);
        $this->postJson('/api/categories', ['name' => 'Iced  Tea!'])
            ->assertCreated()->assertJsonPath('data.category.slug', 'iced-tea-2');

        $category = Category::where('slug', 'iced-tea')->first();
        $product = Product::factory()->create(['category_id' => $category->id]);

        $this->deleteJson("/api/categories/{$category->id}")->assertOk();
        $this->assertNull($product->fresh()->category_id);
    }
}
