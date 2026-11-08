<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PendingDocument extends Model
{
    protected $fillable = [
        'project_id',
        'title',
        'due_date',
        'responsible_user_id',
        'status',
        'delivered_document_id',
        'created_by',
    ];

    protected function casts(): array
    {
        return ['due_date' => 'date:Y-m-d'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function responsibleUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responsible_user_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function deliveredDocument(): BelongsTo
    {
        return $this->belongsTo(Document::class, 'delivered_document_id');
    }
}
