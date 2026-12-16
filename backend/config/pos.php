<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Business timezone
    |--------------------------------------------------------------------------
    | "Today", "this week" and "this month" in analytics and the staff daily
    | summary are computed in this timezone. Timestamps are still stored in
    | the application timezone (UTC).
    */
    'timezone' => env('POS_TIMEZONE', 'Asia/Phnom_Penh'),

    /*
    |--------------------------------------------------------------------------
    | Pricing
    |--------------------------------------------------------------------------
    | Product prices are stored in USD.
    | - tax_rate:     percentage added on top of the sub-total (10 = 10%).
    | - khr_per_usd:  exchange rate used to build the KHQR (KHR) amount.
    | - khr_rounding: KHR totals are rounded UP to a multiple of this value
    |                 (KHR has no cents; 100 = nearest 100 riel).
    */
    'tax_rate' => (float) env('POS_TAX_RATE', 10),
    'khr_per_usd' => (float) env('POS_KHR_PER_USD', 4100),
    'khr_rounding' => (int) env('POS_KHR_ROUNDING', 100),

    /*
    |--------------------------------------------------------------------------
    | Inventory
    |--------------------------------------------------------------------------
    | A product is "low stock" when stock_quantity is BELOW this number.
    */
    'low_stock_threshold' => (int) env('POS_LOW_STOCK_THRESHOLD', 10),

    /*
    |--------------------------------------------------------------------------
    | KHQR
    |--------------------------------------------------------------------------
    | How long a pending KHQR order stays payable before it is cancelled.
    */
    'qr_ttl_seconds' => (int) env('POS_QR_TTL_SECONDS', 180),
];
