<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProviderProfile extends Model
{
    protected $primaryKey = 'user_id';
    public $incrementing = false;

    protected $fillable = [
        'user_id',
        'display_name',
        'bio',
        'photo_path',
        'time_zone',
        'base_area_id',
        'approximate_latitude',
        'approximate_longitude',
        'service_radius_km',
        'workshop_address',
        'workshop_latitude',
        'workshop_longitude',
        'experience_years',
        'onboarding_status',
        'is_available',
        'approved_at',
        'approved_by',
    ];

    protected function casts(): array
    {
        return [
            'approximate_latitude' => 'float',
            'approximate_longitude' => 'float',
            'service_radius_km' => 'float',
            'workshop_latitude' => 'float',
            'workshop_longitude' => 'float',
            'is_available' => 'boolean',
            'approved_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function baseArea(): BelongsTo
    {
        return $this->belongsTo(Area::class, 'base_area_id');
    }

    public function serviceAreas(): BelongsToMany
    {
        return $this->belongsToMany(Area::class, 'provider_service_areas', 'provider_id', 'area_id')->withPivot('created_at');
    }

    public function weeklySchedules(): HasMany
    {
        return $this->hasMany(ProviderWeeklySchedule::class, 'provider_id');
    }

    public function unavailabilities(): HasMany
    {
        return $this->hasMany(ProviderUnavailability::class, 'provider_id');
    }

    public function verifications(): HasMany
    {
        return $this->hasMany(ProviderVerification::class, 'provider_id');
    }

    public function services(): HasMany
    {
        return $this->hasMany(Service::class, 'provider_id');
    }

    public function portfolios(): HasMany
    {
        return $this->hasMany(ProviderPortfolio::class, 'provider_id');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class, 'provider_id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class, 'provider_id');
    }
}
