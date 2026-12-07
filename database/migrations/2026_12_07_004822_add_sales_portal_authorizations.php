<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->decimal('estimated_bom_cost', 15, 2)->nullable()->after('progress_percentage');
            $table->decimal('amount', 15, 2)->nullable()->after('estimated_bom_cost');
            $table->decimal('calculated_margin', 15, 2)->nullable()->after('amount');
            $table->string('commercial_status', 30)->default('pendiente')->after('calculated_margin');
            $table->foreignId('bom_authorized_by')->nullable()->after('commercial_status')->constrained('users')->restrictOnDelete();
            $table->timestamp('bom_authorized_at')->nullable()->after('bom_authorized_by');
            $table->text('comments')->nullable()->after('bom_authorized_at');

            $table->index('commercial_status');
        });

        Schema::create('operational_budgets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->decimal('amount', 15, 2);
            $table->text('justification');
            $table->string('status', 20)->default('pendiente');
            $table->foreignId('budget_authorized_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('budget_authorized_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'status']);
        });

        Schema::create('billing_milestones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('daily_report_id')->constrained()->restrictOnDelete();
            $table->string('name', 255);
            $table->decimal('amount', 15, 2);
            $table->decimal('progress_percentage', 5, 2);
            $table->string('status', 30)->default('pendiente_pase');
            $table->foreignId('billing_authorized_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('billing_authorized_at')->nullable();
            $table->text('commercial_notes')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'status']);
            $table->index(['daily_report_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('billing_milestones');
        Schema::dropIfExists('operational_budgets');

        Schema::table('projects', function (Blueprint $table) {
            $table->dropForeign(['bom_authorized_by']);
            $table->dropIndex(['commercial_status']);
            $table->dropColumn([
                'estimated_bom_cost',
                'amount',
                'calculated_margin',
                'commercial_status',
                'bom_authorized_by',
                'bom_authorized_at',
                'comments',
            ]);
        });
    }
};
