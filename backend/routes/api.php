<?php

use App\Http\Controllers\Api\Admin\AnalyticsController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public
|--------------------------------------------------------------------------
*/
Route::post('/user/login', [UserController::class, 'login'])->middleware('throttle:userRate');

Route::middleware('throttle:productRate')->group(function () {
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/{id}', [ProductController::class, 'show']);
    Route::get('/categories', [CategoryController::class, 'index']);
});

/*
|--------------------------------------------------------------------------
| Authenticated (any active user: admin or staff)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:sanctum', 'active'])->group(function () {

    // Session
    Route::middleware('throttle:sessionRate')->group(function () {
        Route::get('/user', [UserController::class, 'me']);
        Route::post('/user/logout', [UserController::class, 'logout']);
    });

    // Products & categories: write access is admin-only (Gate 'modify' in the controllers).
    // To upload an image on update use POST + `_method=PUT` (PHP can't read multipart PUT).
    Route::middleware('throttle:productRate')->group(function () {
        Route::post('/products', [ProductController::class, 'store']);
        Route::match(['put', 'patch'], '/products/{id}', [ProductController::class, 'update']);
        Route::delete('/products/{id}', [ProductController::class, 'destroy']);

        Route::post('/categories', [CategoryController::class, 'store']);
        Route::match(['put', 'patch'], '/categories/{category}', [CategoryController::class, 'update']);
        Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);
    });

    // Orders (the POS sends the client-side cart as `items` on every checkout call)
    Route::prefix('/orders')->group(function () {
        Route::middleware('throttle:orderReadRate')->group(function () {
            Route::get('/', [OrderController::class, 'index']);
            Route::get('/daily-summary', [OrderController::class, 'dailySummary']);
            Route::get('/{order}', [OrderController::class, 'show'])->whereNumber('order');
        });

        Route::middleware('throttle:checkoutRate')->group(function () {
            Route::post('/quote', [OrderController::class, 'quote']);
            Route::get('/summary', [OrderController::class, 'orderSummary']); // deprecated (cart based)

            Route::prefix('/checkout')->group(function () {
                Route::post('/cash', [OrderController::class, 'cashCheckout']);

                Route::prefix('/qr')->group(function () {
                    Route::post('/', [PaymentController::class, 'qrCheckout']);
                    Route::post('/verify', [PaymentController::class, 'verifyTransaction']);
                    Route::post('/cancel', [PaymentController::class, 'cancelTransaction']);
                });
            });
        });
    });

    // Deprecated server-side cart. The POS keeps its cart on the client now.
    Route::middleware('throttle:cartRate')->apiResource('/carts', CartController::class);

    /*
    |----------------------------------------------------------------------
    | Admin only
    |----------------------------------------------------------------------
    */
    Route::middleware(['admin', 'throttle:adminRate'])->group(function () {

        // Staff management
        Route::get('/users', [UserController::class, 'index']);
        Route::post('/users', [UserController::class, 'store']);
        Route::match(['put', 'patch'], '/users/{user}', [UserController::class, 'update']);
        Route::post('/users/{user}/reset-password', [UserController::class, 'resetPassword']);
        Route::delete('/users/{user}', [UserController::class, 'destroy']);

        // legacy aliases
        Route::post('/user/register', [UserController::class, 'store']);
        Route::delete('/user/{user}', [UserController::class, 'destroy']);

        // Dashboard analytics
        Route::prefix('/admin/analytics')->group(function () {
            Route::get('/summary', [AnalyticsController::class, 'summary']);
            Route::get('/sales-series', [AnalyticsController::class, 'salesSeries']);
            Route::get('/top-products', [AnalyticsController::class, 'topProducts']);
            Route::get('/top-categories', [AnalyticsController::class, 'topCategories']);
            Route::get('/top-staff', [AnalyticsController::class, 'topStaff']);
            Route::get('/low-stock', [AnalyticsController::class, 'lowStock']);
        });
    });
});
