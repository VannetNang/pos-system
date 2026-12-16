<?php

namespace App\Services\Bakong;

/**
 * The only place the app talks to Bakong. Bound in AppServiceProvider so tests
 * can swap in a fake.
 */
interface BakongGateway
{
    /**
     * Build a dynamic KHQR code for an amount in riel.
     *
     * @param  string  $billNumber  unique per order; it is part of the QR, so two
     *                              orders with the same amount never share an md5.
     * @return array{qr: string, md5: string}
     */
    public function generateQr(int $amountKhr, string $billNumber): array;

    /** True once Bakong reports the transaction for this md5 as settled. */
    public function isPaid(string $md5): bool;
}
