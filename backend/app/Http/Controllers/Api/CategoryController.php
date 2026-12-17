<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    /** GET /categories (public): all categories with their product count. */
    public function index(): JsonResponse
    {
        $categories = Category::withCount('products')->orderBy('name')->get();

        return $this->ok([
            'categories' => CategoryResource::collection($categories)->resolve(),
        ], 'Categories retrieved successfully.');
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('modify', Product::class);

        $fields = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:categories,name'],
        ]);

        $category = Category::create([
            'name' => $fields['name'],
            'slug' => $this->uniqueSlug($fields['name']),
        ]);

        return $this->ok([
            'category' => (new CategoryResource($category))->resolve(),
        ], 'Category created successfully.', 201);
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        Gate::authorize('modify', Product::class);

        $fields = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('categories', 'name')->ignore($category->id)],
        ]);

        $category->update([
            'name' => $fields['name'],
            'slug' => $this->uniqueSlug($fields['name'], $category->id),
        ]);

        return $this->ok([
            'category' => (new CategoryResource($category))->resolve(),
        ], 'Category updated successfully.');
    }

    /** Products in the category are kept and become uncategorised. */
    public function destroy(Category $category): JsonResponse
    {
        Gate::authorize('modify', Product::class);

        $category->delete();

        return $this->ok([], 'Category deleted successfully.');
    }

    private function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'category';
        $slug = $base;
        $i = 2;

        while (Category::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
