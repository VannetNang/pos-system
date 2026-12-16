<?php

namespace App\Services;

class OrderCalculationService
{
    /**
     * Price an order. All arithmetic is done in integer cents so totals never
     * drift (e.g. 0.1 + 0.2).
     *
     * @param  iterable<array{price: float|int|string, quantity: int}>  $lines
     * @return array{
     *     sub_total: float, tax_rate: float, tax_amount: float, total: float,
     *     total_khr: int, exchange_rate: float
     * }
     */
    public function fromLines(iterable $lines): array
    {
        $subCents = 0;

        foreach ($lines as $line) {
            $subCents += (int) round(((float) $line['price']) * 100) * (int) $line['quantity'];
        }

        $taxRate = (float) config('pos.tax_rate');
        $taxCents = (int) round($subCents * $taxRate / 100);
        $totalCents = $subCents + $taxCents;

        $exchangeRate = (float) config('pos.khr_per_usd');
        $rounding = max(1, (int) config('pos.khr_rounding'));

        // KHR has no cents: round the riel amount UP to the configured step.
        $totalKhr = (int) (ceil(round($totalCents * $exchangeRate / (100 * $rounding), 6)) * $rounding);

        return [
            'sub_total' => $subCents / 100.0,
            'tax_rate' => $taxRate,
            // money (USD), NOT the rate
            'tax_amount' => $taxCents / 100.0,
            'total' => $totalCents / 100.0,
            'total_khr' => $totalKhr,
            'exchange_rate' => $exchangeRate,
        ];
    }

    /**
     * Legacy shape used by the (deprecated) cart based GET /orders/summary.
     *
     * @param  \Illuminate\Support\Collection<int, \App\Models\Cart>  $cartItems
     */
    public function calculation($cartItems): array
    {
        $c = $this->fromLines($cartItems->map(fn ($item) => [
            'price' => $item->product->price,
            'quantity' => $item->quantity,
        ]));

        return [
            'taxRate' => $c['tax_rate'],
            'taxAmount' => $c['tax_amount'],
            'subTotal' => $c['sub_total'],
            'total' => $c['total'],
            'totalKhr' => $c['total_khr'],
            'exchangeRate' => $c['exchange_rate'],
        ];
    }
}
