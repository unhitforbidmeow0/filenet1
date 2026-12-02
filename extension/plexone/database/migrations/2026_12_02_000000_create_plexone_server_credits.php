<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('plexone_server_credits', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('server_id')->unique();
            $table->decimal('daily_limit', 10, 2)->nullable();   // null = use the global base limit
            $table->decimal('extra_credits', 10, 2)->default(0); // one-time pool added by admins
            $table->decimal('used_in_window', 10, 2)->default(0);
            $table->timestamp('window_start')->nullable();
            $table->timestamps();
            $table->foreign('server_id')->references('id')->on('servers')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('plexone_server_credits');
    }
};
