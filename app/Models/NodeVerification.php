<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NodeVerification extends Model
{
    protected $fillable = [
        'project_id',
        'verified_by',
        'node_label',
        'cable_meters',
        'photo_evidence_path',
        'status',
        'verified_at',
    ];

    protected function casts(): array
    {
        return [
            'cable_meters' => 'decimal:2',
            'verified_at' => 'datetime',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }
}
