<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Document extends Model
{
    public const CLASSIFICATIONS = ['tecnico_ingenieria', 'operativo_instalaciones', 'facturacion_finanzas', 'contratos_comercial'];

    protected static function booted(): void
    {
        static::addGlobalScope('field_financial_isolation', function (Builder $query): void {
            $user = auth()->user();
            if ($user && $user->roles()->whereIn('slug', ['lider_cuadrilla', 'apoyo_tecnico', 'tecnico'])->exists()) {
                $query->whereNotIn('documents.classification', ['facturacion_finanzas', 'contratos_comercial']);
            }
        });
    }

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
