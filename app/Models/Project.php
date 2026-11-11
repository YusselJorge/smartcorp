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
        'hubspot_id',
        'name',
        'client_name',
        'client_email',
        'address',
        'latitude',
        'longitude',
        'status_id',
        'progress_percentage',
        'project_category',
        'client_category',
        'start_date',
        'end_date',
        'source',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'decimal:8',
            'longitude' => 'decimal:8',
            'progress_percentage' => 'decimal:2',
            'start_date' => 'date',
            'end_date' => 'date',
        ];
    }

    public function status(): BelongsTo
    {
        return $this->belongsTo(ProjectStatus::class, 'status_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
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

    public function conformity(): HasOne
    {
        return $this->hasOne(ProjectConformity::class);
    }

    public function crews(): HasMany
    {
        return $this->hasMany(Crew::class);
    }
}
