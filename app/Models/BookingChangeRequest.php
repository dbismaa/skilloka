<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BookingChangeRequest extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'booking_id',
        'provider_id',
        'change_type',
        'reason',
        'extra_total',
        'change_status',
        'requested_at',
        'responded_at',
        'responded_by',
    ];

    protected function casts(): array
    {
        return [
            'extra_total' => 'float',
            'requested_at' => 'datetime',
            'responded_at' => 'datetime',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(ProviderProfile::class, 'provider_id', 'user_id');
    }

    public function responder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responded_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(BookingChangeRequestItem::class, 'change_request_id');
    }
}
