<?php

namespace App\Services\Bakong;

use KHQR\BakongKHQR;
use KHQR\Helpers\KHQRData;
use KHQR\Models\IndividualInfo;

class BakongService implements BakongGateway
{
    public function generateQr(int $amountKhr, string $billNumber): array
    {
        $info = new IndividualInfo(
            bakongAccountID: (string) config('bakong.account_id'),
            merchantName: (string) config('bakong.merchant_name'),
            merchantCity: (string) config('bakong.merchant_city'),
            currency: KHQRData::CURRENCY_KHR,
            amount: (float) $amountKhr,
            billNumber: $billNumber,
            storeLabel: config('bakong.store_label'),
            terminalLabel: config('bakong.terminal_label'),
        );

        $response = BakongKHQR::generateIndividual($info);

        return [
            'qr' => $response->data['qr'],
            'md5' => $response->data['md5'],
        ];
    }

    public function isPaid(string $md5): bool
    {
        $client = new BakongKHQR((string) config('bakong.token'));

        $response = $client->checkTransactionByMD5($md5);

        // responseCode 0 = transaction found. Any other code (e.g. "not found")
        // simply means "not paid yet".
        return ($response['responseCode'] ?? null) === 0;
    }
}
