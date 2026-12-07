<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BillingMilestone extends Model
{
    protected $fillable = [
        'project_id',
        'daily_report_id',
        'name',
        'amount',
        'progress_percentage',
        'status',
        'billing_authorized_by',
        'billing_authorized_at',
        'commercial_notes',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'progress_percentage' => 'decimal:2',
            'billing_authorized_at' => 'datetime',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function dailyReport(): BelongsTo
    {
        return $this->belongsTo(DailyReport::class);
    }

    public function authorizedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'billing_authorized_by');
    }
}
