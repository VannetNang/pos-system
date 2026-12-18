<?php

namespace App\Services;

use App\Models\Setting;
use Throwable;

class SettingsService
{
    /** Default values for every stored setting. */
    public const DEFAULTS = [
        'store_name' => 'VoKi Mini Mart 24/7',
        'store_address' => 'Phnom Penh, Cambodia',
        'store_phone' => '',
        'exchange_rate_khr' => 4100,
        'tax_rate_percent' => 0.0,
        'low_stock_threshold' => 10,
        'receipt_footer' => 'Thank you for shopping at VoKi Mini Mart 24/7!',
        'bakong_merchant_id' => '',
        'bakong_display_name' => '',
    ];

    private const INT_KEYS = ['exchange_rate_khr', 'low_stock_threshold'];
    private const FLOAT_KEYS = ['tax_rate_percent'];

    /** Raw stored values only (no defaults), cast to their real types. */
    public function stored(): array
    {
        try {
            $rows = Setting::query()->pluck('value', 'key')->all();
        } catch (Throwable) {
            return [];
        }

        $out = [];

        foreach ($rows as $key => $value) {
            if (! array_key_exists($key, self::DEFAULTS)) {
                continue;
            }

            $out[$key] = $this->cast($key, $value);
        }

        return $out;
    }

    /** Stored settings merged over the defaults. */
    public function all(): array
    {
        return array_merge(self::DEFAULTS, $this->stored());
    }

    public function get(string $key): mixed
    {
        return $this->all()[$key] ?? null;
    }

    /** Save a partial settings payload and return the complete merged settings. */
    public function put(array $values): array
    {
        foreach ($values as $key => $value) {
            if (! array_key_exists($key, self::DEFAULTS)) {
                continue;
            }

            Setting::query()->updateOrCreate(
                ['key' => $key],
                ['value' => $value === null ? '' : (string) $value],
            );
        }

        $this->applyToConfig();

        return $this->all();
    }

    /** Push stored settings into runtime config (pricing, stock threshold, Bakong). */
    public function applyToConfig(): void
    {
        $stored = $this->stored();

        if (isset($stored['exchange_rate_khr'])) {
            config(['pos.khr_per_usd' => (float) $stored['exchange_rate_khr']]);
        }

        if (isset($stored['tax_rate_percent'])) {
            config(['pos.tax_rate' => (float) $stored['tax_rate_percent']]);
        }

        if (isset($stored['low_stock_threshold'])) {
            config(['pos.low_stock_threshold' => (int) $stored['low_stock_threshold']]);
        }

        if (! empty($stored['bakong_merchant_id'])) {
            config(['bakong.account_id' => $stored['bakong_merchant_id']]);
        }

        if (! empty($stored['bakong_display_name'])) {
            config(['bakong.merchant_name' => $stored['bakong_display_name']]);
        }
    }

    /** Read-only fields safe to show on staff/POS screens. */
    public function publicSettings(): array
    {
        $all = $this->all();

        return [
            'store_name' => $all['store_name'],
            'store_address' => $all['store_address'],
            'store_phone' => $all['store_phone'],
            'exchange_rate_khr' => $all['exchange_rate_khr'],
            'tax_rate_percent' => $all['tax_rate_percent'],
            'low_stock_threshold' => $all['low_stock_threshold'],
            'receipt_footer' => $all['receipt_footer'],
        ];
    }

    private function cast(string $key, mixed $value): mixed
    {
        if (in_array($key, self::INT_KEYS, true)) {
            return (int) $value;
        }

        if (in_array($key, self::FLOAT_KEYS, true)) {
            return (float) $value;
        }

        return (string) ($value ?? '');
    }
}
