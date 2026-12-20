<?php

namespace App\Providers;

use App\Services\Bakong\BakongGateway;
use App\Services\Bakong\BakongService;
use App\Services\OrderCalculationService;
use App\Services\SettingsService;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // singleton = one instance reused (perfect for stateless logic)
        $this->app->singleton(OrderCalculationService::class, function () {
            return new OrderCalculationService();
        });

        // The only class that talks to Bakong; tests bind a fake here.
        $this->app->bind(BakongGateway::class, BakongService::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }

        // Stored store settings override pricing, stock threshold and Bakong defaults.
        try {
            $this->app->make(SettingsService::class)->applyToConfig();
        } catch (\Throwable) {
            // Database not ready yet (for example during a fresh install).
        }

        // ===== Rate limiters for RESTs Api (per user, or per IP when guest) =====
        $limit = fn (int $perMinute) => fn (Request $request) => Limit::perMinute($perMinute)->by(
            $request->user()?->id ?: $request->ip()
        );

        // login (brute-force guard)  ->  10 req / 1 min
        RateLimiter::for('userRate', $limit(10));

        // session check (GET /user) & logout  ->  60 req / 1 min
        RateLimiter::for('sessionRate', $limit(60));

        // products & categories  ->  60 req / 1 min (POS catalog browsing + searching)
        RateLimiter::for('productRate', $limit(60));

        // legacy carts  ->  40 req / 1 min
        RateLimiter::for('cartRate', $limit(40));

        // quote & checkout  ->  30 req / 1 min
        RateLimiter::for('checkoutRate', $limit(30));

        // order list / receipt / KHQR polling (every ~3s) / daily summary  ->  90 req / 1 min
        RateLimiter::for('orderReadRate', $limit(90));

        // admin portal (staff + analytics)  ->  120 req / 1 min
        RateLimiter::for('adminRate', $limit(120));
    }
}
