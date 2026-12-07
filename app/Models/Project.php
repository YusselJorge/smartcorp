<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Project extends Model
{
    protected $fillable = [
        'code',
        'sap_id',
        'sap_code',
        'executing_area',
        'is_locked',
        'closed_at',
        'hubspot_id',
        'name',
        'client_name',
        'client_email',
        'address',
        'latitude',
        'longitude',
        'status_id',
        'progress_percentage',
        'estimated_bom_cost',
        'amount',
        'calculated_margin',
        'commercial_status',
        'bom_authorized_by',
        'bom_authorized_at',
        'comments',
        'project_category',
        'client_category',
        'start_date',
        'end_date',
        'source',
        'created_by',
    ];

    protected $appends = ['sap_id'];

    public function getSapIdAttribute(): ?string
    {
        return $this->attributes['sap_code'] ?? null;
    }

    public function setSapIdAttribute(?string $value): void
    {
        $this->attributes['sap_code'] = $value;
    }

    public function assertWritable(): void
    {
        abort_if($this->is_locked, 423, 'El proyecto está cerrado y en modo solo lectura.');
    }

    protected function casts(): array
    {
        return [
            'is_locked' => 'boolean',
            'closed_at' => 'datetime',
            'latitude' => 'decimal:8',
            'longitude' => 'decimal:8',
            'progress_percentage' => 'decimal:2',
            'estimated_bom_cost' => 'decimal:2',
            'amount' => 'decimal:2',
            'calculated_margin' => 'decimal:2',
            'start_date' => 'date',
            'end_date' => 'date',
            'bom_authorized_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (Project $project): void {
            if ($project->estimated_bom_cost === null || $project->amount === null) {
                $project->calculated_margin = null;

                return;
            }

            $project->calculated_margin = round(
                (float) $project->amount - (float) $project->estimated_bom_cost,
                2,
            );
        });
    }

    public function status(): BelongsTo
    {
        return $this->belongsTo(ProjectStatus::class, 'status_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function bomAuthorizedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'bom_authorized_by');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    public function pendingDocuments(): HasMany
    {
        return $this->hasMany(PendingDocument::class);
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(ProjectAssignment::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function nodeVerifications(): HasMany
    {
        return $this->hasMany(NodeVerification::class);
    }

    public function dailyReports(): HasMany
    {
        return $this->hasMany(DailyReport::class);
    }

    public function latestDailyReport(): HasOne
    {
        return $this->hasOne(DailyReport::class)->ofMany(['report_date' => 'max', 'id' => 'max']);
    }

    public function materialRequests(): HasMany
    {
        return $this->hasMany(MaterialRequest::class);
    }

    public function operationalBudgets(): HasMany
    {
        return $this->hasMany(OperationalBudget::class);
    }

    public function billingMilestones(): HasMany
    {
        return $this->hasMany(BillingMilestone::class);
    }

    public function conformity(): HasOne
    {
        return $this->hasOne(ProjectConformity::class);
    }

    public function crews(): HasMany
    {
        return $this->hasMany(Crew::class);
    }
}
