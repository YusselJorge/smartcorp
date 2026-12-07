<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DailyReport extends Model
{
    public const AUDIT_STATUSES = ['aprobado', 'con_observaciones'];

    protected $fillable = [
        'project_id',
        'reporter_id',
        'report_date',
        'work_hours',
        'progress_increment',
        'summary_activities',
        'issues_encountered',
        'status',
        'audited_by',
        'auditor_comments',
        'approved_by',
    ];

    protected function casts(): array
    {
        return [
            'report_date' => 'date:Y-m-d',
            'work_hours' => 'decimal:2',
            'progress_increment' => 'decimal:2',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function evidences(): HasMany
    {
        return $this->hasMany(DailyReportEvidence::class);
    }

    public function billingMilestones(): HasMany
    {
        return $this->hasMany(BillingMilestone::class);
    }

    public function photos(): HasMany
    {
        return $this->evidences();
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    public function auditor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'audited_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
