<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Booking extends Model
{
    protected $fillable = [
        'booking_code',
        'inquiry_id',
        'accepted_offer_id',
        'service_id',
        'buyer_id',
        'provider_id',
        'service_mode_snapshot',
        'address_id',
        'scope_snapshot',
        'service_title_snapshot',
        'provider_name_snapshot',
        'address_snapshot',
        'destination_latitude',
        'destination_longitude',
        'time_zone',
        'scheduled_start_at',
        'scheduled_end_at',
        'agreed_amount',
        'current_amount',
        'payment_arrangement',
        'booking_status',
        'completed_at',
        'cancelled_at',
        'cancellation_reason',
    ];

    protected function casts(): array
    {
        return [
            'destination_latitude' => 'float',
            'destination_longitude' => 'float',
            'scheduled_start_at' => 'datetime',
            'scheduled_end_at' => 'datetime',
            'agreed_amount' => 'float',
            'current_amount' => 'float',
            'completed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function inquiry(): BelongsTo
    {
        return $this->belongsTo(ServiceInquiry::class);
    }

    public function acceptedOffer(): BelongsTo
    {
        return $this->belongsTo(Offer::class, 'accepted_offer_id');
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(ProviderProfile::class, 'provider_id', 'user_id');
    }

    public function address(): BelongsTo
    {
        return $this->belongsTo(UserAddress::class, 'address_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(BookingItem::class);
    }

    public function statusLogs(): HasMany
    {
        return $this->hasMany(BookingStatusLog::class)->orderBy('created_at', 'asc');
    }

    public function media(): HasMany
    {
        return $this->hasMany(BookingMedia::class);
    }

    public function changeRequests(): HasMany
    {
        return $this->hasMany(BookingChangeRequest::class);
    }

    public function review(): HasOne
    {
        return $this->hasOne(Review::class);
    }

    public function dispute(): HasOne
    {
        return $this->hasOne(Dispute::class);
    }
}
