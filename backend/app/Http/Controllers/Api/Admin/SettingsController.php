<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\SettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    public function __construct(private readonly SettingsService $settings)
    {
    }

    /** GET /settings (public/staff): live store name, receipt footer, rate and tax. */
    public function publicSettings(): JsonResponse
    {
        return $this->ok([
            'settings' => $this->settings->publicSettings(),
        ], 'Settings retrieved successfully.');
    }

    /** GET /admin/settings */
    public function index(): JsonResponse
    {
        return $this->ok([
            'settings' => $this->settings->all(),
        ], 'Settings retrieved successfully.');
    }

    /** PUT /admin/settings */
    public function update(Request $request): JsonResponse
    {
        $fields = $request->validate([
            'store_name' => ['sometimes', 'required', 'string', 'max:255'],
            'store_address' => ['sometimes', 'nullable', 'string', 'max:255'],
            'store_phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'exchange_rate_khr' => ['sometimes', 'required', 'integer', 'min:1', 'max:1000000'],
            'tax_rate_percent' => ['sometimes', 'required', 'numeric', 'min:0', 'max:100'],
            'low_stock_threshold' => ['sometimes', 'required', 'integer', 'min:1', 'max:100000'],
            'receipt_footer' => ['sometimes', 'nullable', 'string', 'max:500'],
            'bakong_merchant_id' => ['sometimes', 'nullable', 'string', 'max:255'],
            'bakong_display_name' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        return $this->ok([
            'settings' => $this->settings->put($fields),
        ], 'Settings saved successfully.');
    }
}
