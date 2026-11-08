<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->nullable()->constrained()->nullOnDelete();
            $table->string('file_name');
            $table->string('file_path', 500);
            $table->unsignedBigInteger('file_size_bytes');
            $table->string('mime_type', 150)->nullable();
            $table->string('classification', 50)->default('no_clasificado');
            $table->string('source', 30);
            $table->string('external_id')->nullable()->unique();
            $table->foreignId('classified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('classified_at')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'classification']);
            $table->index('source');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
