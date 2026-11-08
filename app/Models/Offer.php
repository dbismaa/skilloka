<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Offer extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'inquiry_id',
        'provider_id',
        'version_no',
        'scope_description',
        'planned_start_at',
        'planned_end_at',
        'subtotal_amount',
        'total_amount',
        'valid_until',
        'offer_status',
        'sent_at',
        'responded_at',
    ];

    protected function casts(): array
    {
        return [
            'version_no' => 'integer',
            'planned_start_at' => 'datetime',
            'planned_end_at' => 'datetime',
            'valid_until' => 'datetime',
            'sent_at' => 'datetime',
            'responded_at' => 'datetime',
            'subtotal_amount' => 'float',
            'total_amount' => 'float',
            'created_at' => 'datetime',
        ];
    }

    public function inquiry(): BelongsTo
    {
        return $this->belongsTo(ServiceInquiry::class, 'inquiry_id');
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(ProviderProfile::class, 'provider_id', 'user_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OfferItem::class, 'offer_id');
    }

    public function booking(): HasOne
    {
        return $this->hasOne(Booking::class, 'accepted_offer_id');
    }
}
