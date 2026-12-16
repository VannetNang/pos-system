<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1) tax_amount was decimal(5,2) (max 999.99). It is money, so widen it.
        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('tax_amount', 12, 2)->nullable()->change();
        });

        // 2) KHQR / cash / paid-at bookkeeping.
        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedBigInteger('total_khr')->nullable();
            $table->decimal('exchange_rate', 10, 2)->nullable();
            $table->decimal('cash_tendered', 12, 2)->nullable();
            $table->decimal('change_due', 12, 2)->nullable();
            $table->string('md5', 32)->nullable()->unique();
            $table->text('qr_payload')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('paid_at')->nullable();

            $table->index(['status', 'paid_at']);
            $table->index(['user_id', 'paid_at']);
        });

        // 3) Repair existing rows. The old code stored the tax RATE (0.1) in
        //    tax_amount; the real amount is total - sub_total.
        DB::table('orders')
            ->whereNotNull('total_price')
            ->whereNotNull('sub_total_price')
            ->update(['tax_amount' => DB::raw('ROUND(total_price - sub_total_price, 2)')]);

        // Completed orders were paid when they were last written.
        DB::table('orders')
            ->where('status', 'completed')
            ->update(['paid_at' => DB::raw('updated_at')]);

        // Pending KHQR orders created by the old code never stored an md5 or any
        // items (those were only written once paid), so they can never be settled.
        DB::table('orders')
            ->where('status', 'pending')
            ->whereNull('md5')
            ->update(['status' => 'cancelled']);
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['status', 'paid_at']);
            $table->dropIndex(['user_id', 'paid_at']);
            $table->dropUnique(['md5']);

            $table->dropColumn([
                'total_khr',
                'exchange_rate',
                'cash_tendered',
                'change_due',
                'md5',
                'qr_payload',
                'expires_at',
                'paid_at',
            ]);
        });
    }
};
