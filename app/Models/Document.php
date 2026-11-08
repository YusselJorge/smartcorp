<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Document extends Model
{
    protected $fillable = [
        'project_id',
        'file_name',
        'file_path',
        'file_size_bytes',
        'mime_type',
        'classification',
        'source',
        'external_id',
        'classified_by',
        'classified_at',
    ];

    protected function casts(): array
    {
        return [
            'file_size_bytes' => 'integer',
            'classified_at' => 'datetime',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function classifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'classified_by');
    }
}
