<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->renameColumn('sap_id', 'sap_code');
            $table->string('executing_area')->default('Proyectos');
            $table->boolean('is_locked')->default(false);
            $table->timestamp('closed_at')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->renameColumn('sap_code', 'sap_id');
            $table->dropColumn(['executing_area', 'is_locked', 'closed_at']);
        });
    }
};
