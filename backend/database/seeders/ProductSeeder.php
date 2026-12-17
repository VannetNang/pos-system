<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $creator = User::where('role', 'admin')->first() ?? User::first();

        if (! $creator) {
            $this->command->error('No user found in the database. Create an admin user first (or run DatabaseSeeder) before seeding products.');
            return;
        }

        $categories = [
            'Coffee',
            'Tea & Matcha',
            'Pastries',
            'Cold Drinks',
        ];

        $categoryMap = [];
        foreach ($categories as $name) {
            $categoryMap[$name] = Category::firstOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name]
            );
        }

        $products = [
            [
                'name' => 'Iced Latte',
                'description' => 'Double shot espresso poured over cold milk and ice.',
                'price' => 3.50,
                'stock_quantity' => 45,
                'category' => 'Coffee',
                'image_url' => 'https://placehold.co/600x600/e2e8f0/0f172a?text=Iced+Latte',
            ],
            [
                'name' => 'Hot Americano',
                'description' => 'Rich espresso diluted with hot water.',
                'price' => 2.50,
                'stock_quantity' => 60,
                'category' => 'Coffee',
                'image_url' => 'https://placehold.co/600x600/e2e8f0/0f172a?text=Americano',
            ],
            [
                'name' => 'Caramel Macchiato',
                'description' => 'Espresso with vanilla syrup, steamed milk, and caramel drizzle.',
                'price' => 4.25,
                'stock_quantity' => 8, // low stock alert
                'category' => 'Coffee',
                'image_url' => 'https://placehold.co/600x600/e2e8f0/0f172a?text=Macchiato',
            ],
            [
                'name' => 'Iced Matcha Latte',
                'description' => 'Ceremonial-grade matcha whisked with fresh milk over ice.',
                'price' => 4.00,
                'stock_quantity' => 25,
                'category' => 'Tea & Matcha',
                'image_url' => 'https://placehold.co/600x600/dcfce7/14532d?text=Matcha+Latte',
            ],
            [
                'name' => 'Lemon Iced Tea',
                'description' => 'Refreshing black tea with freshly squeezed lemon.',
                'price' => 2.75,
                'stock_quantity' => 50,
                'category' => 'Tea & Matcha',
                'image_url' => 'https://placehold.co/600x600/fef9c3/713f12?text=Lemon+Tea',
            ],
            [
                'name' => 'Butter Croissant',
                'description' => 'Flaky, golden-baked French butter croissant.',
                'price' => 2.50,
                'stock_quantity' => 5, // low stock alert
                'category' => 'Pastries',
                'image_url' => 'https://placehold.co/600x600/ffedd5/7c2d12?text=Croissant',
            ],
            [
                'name' => 'Chocolate Muffin',
                'description' => 'Moist double-chocolate muffin.',
                'price' => 2.75,
                'stock_quantity' => 0, // out of stock test
                'category' => 'Pastries',
                'image_url' => 'https://placehold.co/600x600/f1f5f9/334155?text=Muffin',
            ],
            [
                'name' => 'Sparkling Peach Soda',
                'description' => 'Chilled sparkling water infused with peach syrup.',
                'price' => 3.00,
                'stock_quantity' => 30,
                'category' => 'Cold Drinks',
                'image_url' => 'https://placehold.co/600x600/ffe4e6/881337?text=Peach+Soda',
            ],
        ];

        foreach ($products as $item) {
            Product::updateOrCreate(
                ['name' => $item['name']],
                [
                    'creator_id' => $creator->id,
                    'description' => $item['description'],
                    'price' => $item['price'],
                    'stock_quantity' => $item['stock_quantity'],
                    'category_id' => $categoryMap[$item['category']]->id,
                    'image_url' => $item['image_url'],
                ]
            );
        }
    }
}