<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DailyReportEvidence extends Model
{
    protected $table = 'daily_report_evidences';

    protected $fillable = ['photo_evidence_path', 'caption'];

    public function dailyReport(): BelongsTo
    {
        return $this->belongsTo(DailyReport::class);
    }
}
