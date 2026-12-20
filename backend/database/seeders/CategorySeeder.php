<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CategorySeeder extends Seeder
{
    /** The 5 VoKi Mini Mart 24/7 catalog categories. */
    public const CATEGORIES = [
        'Foods',
        'Snacks',
        'Skin Care',
        'Desserts',
        'Beverages',
    ];

    public function run(): void
    {
        foreach (self::CATEGORIES as $name) {
            Category::updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name]
            );
        }

        // Remove old demo categories so only the 5 above remain.
        Category::whereNotIn('slug', array_map([Str::class, 'slug'], self::CATEGORIES))->delete();
    }
}
