<?php

namespace Tests\Support;

use App\Services\Bakong\BakongGateway;
use RuntimeException;

class FakeBakongGateway implements BakongGateway
{
    /** @var list<string> md5 values the "bank" reports as paid */
    public array $paid = [];

    public bool $down = false;

    public int $checks = 0;

    public function generateQr(int $amountKhr, string $billNumber): array
    {
        $qr = "FAKEQR|{$amountKhr}|{$billNumber}";

        return ['qr' => $qr, 'md5' => md5($qr)];
    }

    public function isPaid(string $md5): bool
    {
        $this->checks++;

        if ($this->down) {
            throw new RuntimeException('Bakong is unreachable');
        }

        return in_array($md5, $this->paid, true);
    }

    public function pay(string $md5): void
    {
        $this->paid[] = $md5;
    }
}
