<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('daily_reports', function (Blueprint $table) {
            $table->text('auditor_comments')->nullable();
        });

        Schema::table('node_verifications', function (Blueprint $table) {
            $table->foreignId('audited_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->text('auditor_comments')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('node_verifications', function (Blueprint $table) {
            $table->dropConstrainedForeignId('audited_by');
            $table->dropColumn('auditor_comments');
        });

        Schema::table('daily_reports', function (Blueprint $table) {
            $table->dropColumn('auditor_comments');
        });
    }
};
