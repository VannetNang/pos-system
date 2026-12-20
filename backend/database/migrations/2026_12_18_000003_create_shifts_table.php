<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('opened_at');
            $table->timestamp('closed_at')->nullable();
            $table->decimal('opening_cash_usd', 12, 2)->default(0);
            $table->decimal('opening_cash_khr', 14, 2)->default(0);
            $table->decimal('expected_cash_usd', 12, 2)->default(0);
            $table->decimal('actual_cash_usd', 12, 2)->nullable();
            $table->decimal('variance_usd', 12, 2)->nullable();
            $table->unsignedInteger('total_orders')->default(0);
            $table->decimal('total_sales_usd', 12, 2)->default(0);
            $table->decimal('total_khqr_usd', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('open');
            $table->timestamps();

            $table->index(['user_id', 'opened_at']);
            $table->index(['status', 'opened_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shifts');
    }
};
