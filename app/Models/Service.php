<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Service extends Model
{
    protected $fillable = [
        'provider_id',
        'category_id',
        'title',
        'slug',
        'description',
        'service_mode',
        'price_type',
        'base_price',
        'estimated_duration_minutes',
        'listing_status',
        'published_at',
    ];

    protected function casts(): array
    {
        return [
            'base_price' => 'float',
            'estimated_duration_minutes' => 'integer',
            'published_at' => 'datetime',
        ];
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(ProviderProfile::class, 'provider_id', 'user_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ServiceCategory::class, 'category_id');
    }

    public function media(): HasMany
    {
        return $this->hasMany(ServiceMedia::class, 'service_id')->orderBy('sort_order');
    }

    public function inquiries(): HasMany
    {
        return $this->hasMany(ServiceInquiry::class, 'service_id');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class, 'service_id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class, 'service_id');
    }
}
