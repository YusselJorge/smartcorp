<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('daily_report_evidences', function (Blueprint $table) {
            $table->string('caption')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('daily_report_evidences', function (Blueprint $table) {
            $table->dropColumn('caption');
        });
    }
};
