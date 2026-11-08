<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BookingChangeRequestItem extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'change_request_id',
        'label',
        'quantity',
        'unit_price',
        'line_total',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'float',
            'unit_price' => 'float',
            'line_total' => 'float',
        ];
    }

    public function changeRequest(): BelongsTo
    {
        return $this->belongsTo(BookingChangeRequest::class, 'change_request_id');
    }
}
