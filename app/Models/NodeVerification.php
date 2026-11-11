<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NodeVerification extends Model
{
    public const AUDIT_STATUSES = ['aprobado', 'con_observaciones'];

    protected $fillable = [
        'project_id',
        'verified_by',
        'node_label',
        'cable_meters',
        'photo_evidence_path',
        'status',
        'verified_at',
        'audited_by',
        'auditor_comments',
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

    public function auditor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'audited_by');
    }
}
