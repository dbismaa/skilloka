<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ServiceInquiry extends Model
{
    protected $fillable = [
        'service_id',
        'buyer_id',
        'provider_id',
        'conversation_id',
        'address_id',
        'brief',
        'desired_start_at',
        'desired_end_at',
        'inquiry_status',
    ];

    protected function casts(): array
    {
        return [
            'desired_start_at' => 'datetime',
            'desired_end_at' => 'datetime',
        ];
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

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    public function address(): BelongsTo
    {
        return $this->belongsTo(UserAddress::class, 'address_id');
    }

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class, 'inquiry_id');
    }

    public function booking(): HasOne
    {
        return $this->hasOne(Booking::class, 'inquiry_id');
    }
}
