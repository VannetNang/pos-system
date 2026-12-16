<?php

namespace App\Exceptions;

use RuntimeException;
use Symfony\Component\HttpFoundation\Response;

/** Bakong could not be reached or refused to build a QR code. */
class PaymentGatewayException extends RuntimeException
{
    public function render(): Response
    {
        return response()->json([
            'status' => 'error',
            'code' => 'KHQR_UNAVAILABLE',
            'message' => 'Unable to generate the KHQR code right now. Please try again or use cash.',
        ], 502);
    }
}
