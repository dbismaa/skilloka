<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BookingMedia extends Model
{
    public $timestamps = false;

    protected $table = 'booking_media';

    protected $fillable = [
        'booking_id',
        'uploaded_by',
        'media_role',
        'file_private_path',
        'caption',
    ];

    protected $appends = ['file_url'];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    protected function fileUrl(): Attribute
    {
        return Attribute::make(
            get: fn () => str_starts_with($this->file_private_path ?? '', 'http')
                ? $this->file_private_path
                : '/api/v1/bookings/' . $this->booking_id . '/media/' . $this->id,
        );
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
