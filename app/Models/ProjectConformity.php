<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectConformity extends Model
{
    protected $fillable = [
        'daily_report_id', 'client_comments', 'signature_image_path', 'signature_sha256', 'signed_at',
    ];

    protected $hidden = ['signature_image_path', 'signature_sha256'];

    protected function casts(): array
    {
        return ['signed_at' => 'datetime'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function dailyReport(): BelongsTo
    {
        return $this->belongsTo(DailyReport::class);
    }
}
