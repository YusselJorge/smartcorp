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
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('code', 30)->unique();
            $table->string('sap_id', 100)->nullable()->unique();
            $table->string('hubspot_id', 100)->nullable()->unique();
            $table->string('name', 255);
            $table->string('client_name', 255);
            $table->string('client_email', 150)->nullable();
            $table->text('address')->nullable();
            $table->decimal('latitude', 10, 8)->nullable();
            $table->decimal('longitude', 11, 8)->nullable();
            $table->foreignId('status_id')->constrained('project_statuses')->restrictOnDelete();
            $table->decimal('progress_percentage', 5, 2)->default(0.00);
            $table->string('project_category', 50)->default('Experto');
            $table->string('client_category', 20)->default('2');
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->string('source', 30)->default('sap_email_auto');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('projects');
    }
};
