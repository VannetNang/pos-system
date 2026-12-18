<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    /** GET /admin/categories: categories with product count, stock units and inventory value. */
    public function index(): JsonResponse
    {
        $stats = Product::query()
            ->whereNotNull('category_id')
            ->selectRaw('category_id, count(*) as products_count, coalesce(sum(stock_quantity), 0) as total_units, coalesce(sum(price * stock_quantity), 0) as total_stock_value')
            ->groupBy('category_id')
            ->get()
            ->keyBy('category_id');

        $categories = Category::query()
            ->orderBy('name')
            ->get()
            ->map(function (Category $category) use ($stats) {
                $row = $stats->get($category->id);

                return [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'description' => $category->description,
                    'products_count' => (int) ($row->products_count ?? 0),
                    'total_units' => (int) ($row->total_units ?? 0),
                    'total_stock_value' => round((float) ($row->total_stock_value ?? 0), 2),
                ];
            })
            ->values()
            ->all();

        return $this->ok([
            'categories' => $categories,
        ], 'Categories retrieved successfully.');
    }

    /** POST /admin/categories */
    public function store(Request $request): JsonResponse
    {
        $fields = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:categories,name'],
            'slug' => ['nullable', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $category = Category::create([
            'name' => $fields['name'],
            'slug' => $this->uniqueSlug($fields['slug'] ?? null ?: $fields['name']),
            'description' => $fields['description'] ?? null,
        ]);

        return $this->ok([
            'category' => (new CategoryResource($category))->resolve(),
        ], 'Category created successfully.', 201);
    }

    /** PUT|PATCH /admin/categories/{category} */
    public function update(Request $request, Category $category): JsonResponse
    {
        $fields = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100', Rule::unique('categories', 'name')->ignore($category->id)],
            'slug' => ['sometimes', 'nullable', 'string', 'max:100'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        $updates = [];

        if (array_key_exists('name', $fields)) {
            $updates['name'] = $fields['name'];
        }

        if (array_key_exists('slug', $fields) && filled($fields['slug'])) {
            $updates['slug'] = $this->uniqueSlug($fields['slug'], $category->id);
        } elseif (array_key_exists('name', $fields)) {
            $updates['slug'] = $this->uniqueSlug($fields['name'], $category->id);
        }

        if (array_key_exists('description', $fields)) {
            $updates['description'] = $fields['description'];
        }

        $category->update($updates);

        return $this->ok([
            'category' => (new CategoryResource($category->refresh()))->resolve(),
        ], 'Category updated successfully.');
    }

    /** DELETE /admin/categories/{category}: refuses while products still use the category. */
    public function destroy(Category $category): JsonResponse
    {
        $count = $category->products()->count();

        if ($count > 0) {
            return $this->fail(
                "Cannot delete {$category->name}: it still has {$count} " . ($count === 1 ? 'product' : 'products') . '. Move or delete those products first.',
                422,
                'CATEGORY_HAS_PRODUCTS',
            );
        }

        $category->delete();

        return $this->ok([], 'Category deleted successfully.');
    }

    private function uniqueSlug(?string $source, ?int $ignoreId = null): string
    {
        $base = Str::slug((string) $source) ?: 'category';
        $slug = $base;
        $i = 2;

        while (
            Category::where('slug', $slug)
                ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
