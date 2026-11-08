<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProviderPortfolio extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'provider_id',
        'service_id',
        'title',
        'description',
        'image_path',
        'completed_year',
    ];

    protected function casts(): array
    {
        return [
            'completed_year' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(ProviderProfile::class, 'provider_id', 'user_id');
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
