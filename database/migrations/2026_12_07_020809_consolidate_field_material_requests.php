<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('material_requests', function (Blueprint $table) {
            // Historical requests have no recorded author; do not invent one.
            $table->foreignId('requester_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 30)->default('solicitado')->change();
        });
        Schema::table('material_request_items', function (Blueprint $table) {
            $table->renameColumn('material_name', 'item_name');
            $table->renameColumn('quantity', 'quantity_requested');
            $table->string('part_number')->nullable();
        });
        DB::table('material_requests')->where('status', 'pendiente')->update(['status' => 'solicitado']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('material_requests')->where('status', 'solicitado')->update(['status' => 'pendiente']);
        Schema::table('material_request_items', function (Blueprint $table) {
            $table->renameColumn('item_name', 'material_name');
            $table->renameColumn('quantity_requested', 'quantity');
            $table->dropColumn('part_number');
        });
        Schema::table('material_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('requester_id');
            $table->string('status', 30)->default('pendiente')->change();
        });
    }
};
