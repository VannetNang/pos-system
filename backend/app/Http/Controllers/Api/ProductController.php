<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\ProductImageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    /**
     * GET /products (public)
     * ?search=&category_id=&category=<slug>&in_stock=1&low_stock=1&sort=&page=&per_page=
     * Default page size is 10 (the POS grid).
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer'],
            'category' => ['nullable', 'string', 'max:100'],
            'in_stock' => ['nullable', 'boolean'],
            'low_stock' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'in:newest,name,price_asc,price_desc,stock_asc'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Product::with('category')
            ->search($request->input('search'))
            ->when($request->filled('category_id'), fn ($q) => $q->where('category_id', $request->integer('category_id')))
            ->when($request->filled('category'), fn ($q) => $q->whereHas(
                'category',
                fn ($c) => $c->where('slug', $request->input('category'))
            ))
            ->when($request->boolean('in_stock'), fn ($q) => $q->where('stock_quantity', '>', 0))
            ->when($request->boolean('low_stock'), fn ($q) => $q->lowStock());

        match ($request->input('sort', 'newest')) {
            'name' => $query->orderBy('name'),
            'price_asc' => $query->orderBy('price'),
            'price_desc' => $query->orderByDesc('price'),
            'stock_asc' => $query->orderBy('stock_quantity'),
            default => $query->latest('id'),
        };

        $products = $query->orderBy('id')->paginate($request->integer('per_page', 10));

        return $this->ok([
            'products' => ProductResource::collection($products->items())->resolve(),
            'pagination' => $this->pagination($products),
        ], 'Products retrieved successfully.');
    }

    public function show(string $id): JsonResponse
    {
        $product = Product::with('category')->findOrFail($id);

        return $this->ok([
            'product' => (new ProductResource($product))->resolve(),
        ], 'Product retrieved successfully.');
    }

    /** POST /products (admin). Multipart when an image is sent. */
    public function store(Request $request, ProductImageService $images): JsonResponse
    {
        Gate::authorize('modify', Product::class);

        $fields = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'barcode' => ['nullable', 'string', 'max:100', Rule::unique('products', 'barcode')->whereNull('deleted_at')],
            'sku' => ['nullable', 'string', 'max:100', Rule::unique('products', 'sku')->whereNull('deleted_at')],
            'description' => ['nullable', 'string'],
            'price' => ['required', 'numeric', 'min:0', 'max:9999999'],
            // 2 MB: PHP's default upload_max_filesize is 2M too
            'image_url' => ['nullable', 'image', 'mimes:jpg,png,webp', 'max:2048'],
            'stock_quantity' => ['nullable', 'integer', 'min:0'],
            'category_id' => ['nullable', 'integer', Rule::exists('categories', 'id')],
        ]);

        $fields = Arr::except($fields, 'image_url');

        if ($request->hasFile('image_url')) {
            $fields['image_url'] = $images->upload($request->file('image_url'));
        }

        $product = $request->user()->products()->create($fields);

        return $this->ok([
            'product' => (new ProductResource($product->load('category')))->resolve(),
        ], 'Product created successfully.', 201);
    }

    /**
     * PUT|PATCH /products/{id} (admin).
     * PHP does not parse multipart bodies on PUT, so when sending an image use
     * `POST /products/{id}` with a `_method=PUT` form field.
     */
    public function update(Request $request, string $id, ProductImageService $images): JsonResponse
    {
        Gate::authorize('modify', Product::class);

        $product = Product::findOrFail($id);

        $fields = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'barcode' => ['sometimes', 'nullable', 'string', 'max:100', Rule::unique('products', 'barcode')->whereNull('deleted_at')->ignore($product->id)],
            'sku' => ['sometimes', 'nullable', 'string', 'max:100', Rule::unique('products', 'sku')->whereNull('deleted_at')->ignore($product->id)],
            'description' => ['sometimes', 'nullable', 'string'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0', 'max:9999999'],
            'image_url' => ['nullable', 'image', 'mimes:jpg,png,webp', 'max:2048'],
            'stock_quantity' => ['sometimes', 'required', 'integer', 'min:0'],
            'category_id' => ['sometimes', 'nullable', 'integer', Rule::exists('categories', 'id')],
        ]);

        $fields = Arr::except($fields, 'image_url');
        $oldImage = $product->image_url;

        if ($request->hasFile('image_url')) {
            // upload first: if it fails the product keeps its current image
            $fields['image_url'] = $images->upload($request->file('image_url'));
        }

        $product->update($fields);

        if (isset($fields['image_url'])) {
            $images->destroy($oldImage);
        }

        return $this->ok([
            'product' => (new ProductResource($product->load('category')))->resolve(),
        ], 'Product updated successfully.');
    }

    /**
     * DELETE /products/{id} (admin). Soft delete: the product disappears from
     * the catalog but past orders still show it. Its image is kept on purpose so
     * old receipts do not break.
     */
    public function destroy(string $id): JsonResponse
    {
        Gate::authorize('modify', Product::class);

        Product::findOrFail($id)->delete();

        return $this->ok([], 'Product deleted successfully.');
    }
}
