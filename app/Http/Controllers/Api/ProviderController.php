<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Area;
use App\Models\Booking;
use App\Models\BookingChangeRequest;
use App\Models\BookingChangeRequestItem;
use App\Models\BookingMedia;
use App\Models\BookingStatusLog;
use App\Models\Offer;
use App\Models\OfferItem;
use App\Models\ProviderProfile;
use App\Models\ProviderUnavailability;
use App\Models\ProviderWeeklySchedule;
use App\Models\Review;
use App\Models\ServiceInquiry;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProviderController extends Controller
{
    private function getActiveProviderId(Request $request): int
    {
        return (int) $request->header('X-Provider-Id', $request->query('provider_id', 2));
    }

    public function getProfile(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);

        $profile = ProviderProfile::with([
            'baseArea',
            'serviceAreas',
            'weeklySchedules',
            'unavailabilities',
        ])
            ->findOrFail($providerId);

        $pendingInquiriesCount = ServiceInquiry::where('provider_id', $providerId)
            ->where('inquiry_status', 'open')
            ->count();

        $activeBookingsCount = Booking::where('provider_id', $providerId)
            ->whereIn('booking_status', ['confirmed', 'on_the_way', 'in_progress'])
            ->count();

        $completedBookingsCount = Booking::where('provider_id', $providerId)
            ->where('booking_status', 'completed')
            ->count();

        $reviewsAvg = Review::where('provider_id', $providerId)->avg('rating');
        $reviewsCount = Review::where('provider_id', $providerId)->count();

        return response()->json([
            'success' => true,
            'data' => [
                'profile' => $profile,
                'metrics' => [
                    'pending_inquiries' => $pendingInquiriesCount,
                    'active_bookings' => $activeBookingsCount,
                    'completed_bookings' => $completedBookingsCount,
                    'rating_avg' => round((float) ($reviewsAvg ?? 5.0), 1),
                    'reviews_count' => $reviewsCount,
                ],
            ],
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $profile = ProviderProfile::findOrFail($providerId);

        $validated = $request->validate([
            'display_name' => 'sometimes|string|max:130',
            'bio' => 'nullable|string',
            'experience_years' => 'nullable|integer|min:0|max:60',
            'service_radius_km' => 'sometimes|numeric|min:1|max:50',
            'workshop_address' => 'nullable|string',
            'workshop_latitude' => 'nullable|numeric',
            'workshop_longitude' => 'nullable|numeric',
        ]);

        $profile->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Profil mitra berhasil diperbarui.',
            'data' => $profile,
        ]);
    }

    public function toggleAvailability(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $profile = ProviderProfile::findOrFail($providerId);

        $profile->update([
            'is_available' => !$profile->is_available,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Status ketersediaan berhasil diubah.',
            'is_available' => $profile->is_available,
        ]);
    }

    public function updateServiceAreas(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $profile = ProviderProfile::findOrFail($providerId);

        $validated = $request->validate([
            'area_ids' => 'required|array',
            'area_ids.*' => 'exists:areas,id',
            'service_radius_km' => 'nullable|numeric|min:1|max:50',
        ]);

        $profile->serviceAreas()->sync($validated['area_ids']);

        if (isset($validated['service_radius_km'])) {
            $profile->update(['service_radius_km' => $validated['service_radius_km']]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Cakupan wilayah layanan berhasil diperbarui.',
            'data' => $profile->load('serviceAreas'),
        ]);
    }

    public function updateWeeklySchedules(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);

        $validated = $request->validate([
            'schedules' => 'required|array',
            'schedules.*.weekday' => 'required|integer|between:1,7',
            'schedules.*.start_time' => 'required|string',
            'schedules.*.end_time' => 'required|string',
            'schedules.*.is_active' => 'required|boolean',
        ]);

        DB::transaction(function () use ($providerId, $validated) {
            ProviderWeeklySchedule::where('provider_id', $providerId)->delete();

            foreach ($validated['schedules'] as $s) {
                ProviderWeeklySchedule::create([
                    'provider_id' => $providerId,
                    'weekday' => $s['weekday'],
                    'start_time' => $s['start_time'],
                    'end_time' => $s['end_time'],
                    'is_active' => $s['is_active'],
                ]);
            }
        });

        $schedules = ProviderWeeklySchedule::where('provider_id', $providerId)->get();

        return response()->json([
            'success' => true,
            'message' => 'Jadwal operasional mingguan berhasil disimpan.',
            'data' => $schedules,
        ]);
    }

    public function storeUnavailability(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);

        $validated = $request->validate([
            'starts_at' => 'required|date',
            'ends_at' => 'required|date|after:starts_at',
            'reason' => 'nullable|string|max:180',
        ]);

        $unavailability = ProviderUnavailability::create([
            'provider_id' => $providerId,
            'starts_at' => $validated['starts_at'],
            'ends_at' => $validated['ends_at'],
            'reason' => $validated['reason'] ?? null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Blokir jadwal berhasil ditambahkan.',
            'data' => $unavailability,
        ], 201);
    }

    public function deleteUnavailability($id): JsonResponse
    {
        $unavailability = ProviderUnavailability::findOrFail($id);
        $unavailability->delete();

        return response()->json([
            'success' => true,
            'message' => 'Blokir jadwal berhasil dihapus.',
        ]);
    }

    public function getInquiries(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);

        $query = ServiceInquiry::where('provider_id', $providerId)
            ->with(['service', 'buyer', 'address.area', 'offers', 'booking']);

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('inquiry_status', $request->query('status'));
        }

        $inquiries = $query->latest('id')->get();

        return response()->json([
            'success' => true,
            'data' => $inquiries,
        ]);
    }

    public function getInquiryDetail(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);

        $inquiry = ServiceInquiry::where('provider_id', $providerId)
            ->with(['service', 'buyer', 'address.area', 'offers.items', 'booking'])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $inquiry,
        ]);
    }

    public function storeOffer(Request $request, $inquiryId): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $inquiry = ServiceInquiry::where('provider_id', $providerId)->findOrFail($inquiryId);

        $validated = $request->validate([
            'scope_description' => 'required|string|min:10',
            'planned_start_at' => 'required|date',
            'planned_end_at' => 'required|date|after:planned_start_at',
            'valid_days' => 'required|integer|min:1|max:30',
            'items' => 'required|array|min:1',
            'items.*.item_type' => 'required|string|in:service,transport,material,other',
            'items.*.label' => 'required|string|max:180',
            'items.*.quantity' => 'required|numeric|min:0.1',
            'items.*.unit_price' => 'required|numeric|min:0',
        ]);

        $subtotal = 0;
        $itemsData = [];

        foreach ($validated['items'] as $item) {
            $lineTotal = round($item['quantity'] * $item['unit_price'], 2);
            $subtotal += $lineTotal;
            $itemsData[] = [
                'item_type' => $item['item_type'],
                'label' => $item['label'],
                'quantity' => $item['quantity'],
                'unit_price' => $item['unit_price'],
                'line_total' => $lineTotal,
            ];
        }

        $offer = DB::transaction(function () use ($inquiry, $providerId, $validated, $subtotal, $itemsData) {
            $latestVersion = Offer::where('inquiry_id', $inquiry->id)->max('version_no') ?? 0;
            $newVersion = $latestVersion + 1;

            $newOffer = Offer::create([
                'inquiry_id' => $inquiry->id,
                'provider_id' => $providerId,
                'version_no' => $newVersion,
                'scope_description' => $validated['scope_description'],
                'planned_start_at' => $validated['planned_start_at'],
                'planned_end_at' => $validated['planned_end_at'],
                'subtotal_amount' => $subtotal,
                'total_amount' => $subtotal,
                'valid_until' => Carbon::now()->addDays($validated['valid_days']),
                'offer_status' => 'sent',
                'sent_at' => Carbon::now(),
            ]);

            foreach ($itemsData as $item) {
                OfferItem::create([
                    'offer_id' => $newOffer->id,
                    'item_type' => $item['item_type'],
                    'label' => $item['label'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'line_total' => $item['line_total'],
                ]);
            }

            $inquiry->update(['inquiry_status' => 'quoted']);

            return $newOffer;
        });

        return response()->json([
            'success' => true,
            'message' => 'Penawaran resmi berhasil dikirim ke pelanggan.',
            'data' => $offer->load('items'),
        ], 201);
    }

    public function getBookings(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);

        $query = Booking::where('provider_id', $providerId)
            ->with(['service', 'buyer', 'review']);

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('booking_status', $request->query('status'));
        }

        $bookings = $query->latest('id')->get();

        return response()->json([
            'success' => true,
            'data' => $bookings,
        ]);
    }

    public function getBookingDetail(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);

        $booking = Booking::where('provider_id', $providerId)
            ->with([
                'service',
                'buyer',
                'items',
                'statusLogs.actor',
                'media',
                'changeRequests.items',
                'review',
            ])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $booking,
        ]);
    }

    public function updateBookingStatus(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $booking = Booking::where('provider_id', $providerId)->findOrFail($id);

        $validated = $request->validate([
            'to_status' => 'required|string|in:on_the_way,in_progress,completed,cancelled',
            'note' => 'nullable|string|max:500',
        ]);

        $fromStatus = $booking->booking_status;
        $toStatus = $validated['to_status'];

        $booking->update([
            'booking_status' => $toStatus,
            'completed_at' => $toStatus === 'completed' ? Carbon::now() : $booking->completed_at,
        ]);

        BookingStatusLog::create([
            'booking_id' => $booking->id,
            'actor_id' => $providerId,
            'from_status' => $fromStatus,
            'to_status' => $toStatus,
            'note' => $validated['note'] ?? 'Status pesanan diubah oleh penyedia jasa.',
            'created_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Status pesanan berhasil diperbarui.',
            'data' => $booking->load('statusLogs'),
        ]);
    }

    public function storeChangeRequest(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $booking = Booking::where('provider_id', $providerId)->findOrFail($id);

        $existingPending = BookingChangeRequest::where('booking_id', $booking->id)
            ->where('change_status', 'pending')
            ->exists();

        if ($existingPending) {
            return response()->json([
                'success' => false,
                'message' => 'Masih ada pengajuan perubahan biaya yang berstatus pending.',
            ], 422);
        }

        $validated = $request->validate([
            'change_type' => 'required|in:addition,reduction',
            'reason' => 'required|string|min:10',
            'items' => 'required|array|min:1',
            'items.*.label' => 'required|string|max:180',
            'items.*.quantity' => 'required|numeric|min:0.1',
            'items.*.unit_price' => 'required|numeric|min:0',
        ]);

        $extraTotal = 0;
        $itemsData = [];

        foreach ($validated['items'] as $item) {
            $lineTotal = round($item['quantity'] * $item['unit_price'], 2);
            $extraTotal += $lineTotal;
            $itemsData[] = [
                'label' => $item['label'],
                'quantity' => $item['quantity'],
                'unit_price' => $item['unit_price'],
                'line_total' => $lineTotal,
            ];
        }

        $changeRequest = DB::transaction(function () use ($booking, $providerId, $validated, $extraTotal, $itemsData) {
            $cr = BookingChangeRequest::create([
                'booking_id' => $booking->id,
                'provider_id' => $providerId,
                'change_type' => $validated['change_type'],
                'reason' => $validated['reason'],
                'extra_total' => $extraTotal,
                'change_status' => 'pending',
                'requested_at' => Carbon::now(),
            ]);

            foreach ($itemsData as $item) {
                BookingChangeRequestItem::create([
                    'change_request_id' => $cr->id,
                    'label' => $item['label'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'line_total' => $item['line_total'],
                ]);
            }

            return $cr;
        });

        return response()->json([
            'success' => true,
            'message' => 'Pengajuan perubahan biaya berhasil dikirim ke pelanggan.',
            'data' => $changeRequest->load('items'),
        ], 201);
    }
}
