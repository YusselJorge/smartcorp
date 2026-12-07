<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MaterialRequestItem extends Model
{
    protected $fillable = ['material_request_id', 'item_name', 'part_number', 'quantity_requested', 'material_name', 'quantity', 'unit'];

    protected $appends = ['material_name', 'quantity'];

    public function getMaterialNameAttribute(): ?string
    {
        return $this->item_name;
    }

    public function setMaterialNameAttribute(string $value): void
    {
        $this->attributes['item_name'] = $value;
    }

    public function getQuantityAttribute(): ?string
    {
        return $this->quantity_requested;
    }

    public function setQuantityAttribute(mixed $value): void
    {
        $this->attributes['quantity_requested'] = $value;
    }

    protected function casts(): array
    {
        return ['quantity_requested' => 'decimal:2'];
    }

    public function materialRequest(): BelongsTo
    {
        return $this->belongsTo(MaterialRequest::class);
    }
}
