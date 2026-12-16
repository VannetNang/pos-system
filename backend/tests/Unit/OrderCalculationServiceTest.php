<?php

namespace Tests\Unit;

use App\Services\Bakong\BakongService;
use App\Services\OrderCalculationService;
use Tests\TestCase;

class OrderCalculationServiceTest extends TestCase
{
    public function test_tax_amount_is_money_not_the_rate(): void
    {
        $t = (new OrderCalculationService())->fromLines([
            ['price' => 4.50, 'quantity' => 2],
            ['price' => 3.00, 'quantity' => 1],
        ]);

        $this->assertSame(12.0, $t['sub_total']);
        $this->assertSame(10.0, $t['tax_rate']);
        $this->assertSame(1.2, $t['tax_amount']);
        $this->assertSame(13.2, $t['total']);
    }

    public function test_cent_arithmetic_does_not_drift(): void
    {
        $t = (new OrderCalculationService())->fromLines([
            ['price' => 0.10, 'quantity' => 3],
            ['price' => 0.20, 'quantity' => 3],
        ]);

        $this->assertSame(0.9, $t['sub_total']);
        $this->assertSame(0.09, $t['tax_amount']);
        $this->assertSame(0.99, $t['total']);
    }

    public function test_khr_total_rounds_up_to_the_configured_step(): void
    {
        config(['pos.khr_per_usd' => 4100, 'pos.khr_rounding' => 100]);
        $svc = new OrderCalculationService();

        // 4.95 USD * 4100 = 20,295 -> 20,300
        $this->assertSame(20300, $svc->fromLines([['price' => 4.5, 'quantity' => 1]])['total_khr']);
        // exactly 11.00 USD = 45,100 stays 45,100
        $this->assertSame(45100, $svc->fromLines([['price' => 10, 'quantity' => 1]])['total_khr']);

        config(['pos.khr_rounding' => 1]);
        $this->assertSame(20295, $svc->fromLines([['price' => 4.5, 'quantity' => 1]])['total_khr']);

        config(['pos.tax_rate' => 0, 'pos.khr_per_usd' => 4000.5, 'pos.khr_rounding' => 100]);
        $this->assertSame(4100, $svc->fromLines([['price' => 1, 'quantity' => 1]])['total_khr']); // 4,000.5 -> 4,100
    }

    public function test_empty_cart_is_zero(): void
    {
        $t = (new OrderCalculationService())->fromLines([]);

        $this->assertSame(0.0, $t['total']);
        $this->assertSame(0, $t['total_khr']);
    }

   /** The real Bakong library, offline: every generated QR must have a unique md5. */
    public function test_real_khqr_generation_is_unique_per_bill_number(): void
    {
        config([
            'bakong.account_id' => 'test_user@devb',
            'bakong.merchant_name' => 'Test Store',
            'bakong.merchant_city' => 'Phnom Penh',
        ]);

        $bakong = new BakongService();

        $a = $bakong->generateQr(54200, 'ORD-1');
        $b = $bakong->generateQr(54200, 'ORD-2');
        $again = $bakong->generateQr(54200, 'ORD-1');

        $this->assertNotSame($a['md5'], $b['md5']);
        $this->assertNotSame($a['md5'], $again['md5']);
        $this->assertSame(md5($a['qr']), $a['md5']);
        $this->assertStringContainsString('54200', $a['qr']);
        $this->assertStringContainsString('ORD-1', $a['qr']);
    }
}
