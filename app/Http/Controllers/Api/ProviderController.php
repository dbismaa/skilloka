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
use App\Models\ProviderPortfolio;
use App\Models\ProviderUnavailability;
use App\Models\ProviderWeeklySchedule;
use App\Models\Review;
use App\Models\Service;
use App\Models\ServiceInquiry;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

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

    public function getServices(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $services = Service::where('provider_id', $providerId)
            ->with(['category', 'media'])
            ->withCount('bookings')
            ->withAvg('reviews', 'rating')
            ->latest('id')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $services,
        ]);
    }

    public function storeService(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $profile = ProviderProfile::findOrFail($providerId);

        $validated = $request->validate([
            'title' => 'required|string|max:160',
            'category_id' => 'required|exists:service_categories,id',
            'description' => 'required|string|min:20',
            'service_mode' => 'required|in:onsite,workshop,remote',
            'price_type' => 'required|in:starting_from,fixed,quote_only',
            'base_price' => 'required|numeric|min:0',
            'estimated_duration_minutes' => 'nullable|integer|min:15',
        ]);

        if ($validated['service_mode'] === 'workshop' && empty($profile->workshop_address)) {
            return response()->json([
                'success' => false,
                'message' => 'Layanan workshop memerlukan alamat kios fisik yang terdaftar pada profil mitra.',
            ], 422);
        }

        $baseSlug = Str::slug($validated['title']);
        $slug = $baseSlug . '-' . rand(100, 999);

        $service = Service::create([
            'provider_id' => $providerId,
            'category_id' => $validated['category_id'],
            'title' => $validated['title'],
            'slug' => $slug,
            'description' => $validated['description'],
            'service_mode' => $validated['service_mode'],
            'price_type' => $validated['price_type'],
            'base_price' => $validated['base_price'],
            'estimated_duration_minutes' => $validated['estimated_duration_minutes'] ?? 60,
            'listing_status' => 'published',
            'published_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Layanan baru berhasil diterbitkan.',
            'data' => $service->load('category'),
        ], 201);
    }

    public function updateService(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $service = Service::where('provider_id', $providerId)->findOrFail($id);
        $profile = ProviderProfile::findOrFail($providerId);

        $validated = $request->validate([
            'title' => 'required|string|max:160',
            'category_id' => 'required|exists:service_categories,id',
            'description' => 'required|string|min:20',
            'service_mode' => 'required|in:onsite,workshop,remote',
            'price_type' => 'required|in:starting_from,fixed,quote_only',
            'base_price' => 'required|numeric|min:0',
            'estimated_duration_minutes' => 'nullable|integer|min:15',
            'listing_status' => 'nullable|in:published,draft,suspended',
        ]);

        if ($validated['service_mode'] === 'workshop' && empty($profile->workshop_address)) {
            return response()->json([
                'success' => false,
                'message' => 'Layanan workshop memerlukan alamat kios fisik yang terdaftar pada profil mitra.',
            ], 422);
        }

        $service->update([
            'title' => $validated['title'],
            'category_id' => $validated['category_id'],
            'description' => $validated['description'],
            'service_mode' => $validated['service_mode'],
            'price_type' => $validated['price_type'],
            'base_price' => $validated['base_price'],
            'estimated_duration_minutes' => $validated['estimated_duration_minutes'] ?? $service->estimated_duration_minutes,
            'listing_status' => $validated['listing_status'] ?? $service->listing_status,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Layanan berhasil diperbarui.',
            'data' => $service->load('category'),
        ]);
    }

    public function deleteService(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $service = Service::where('provider_id', $providerId)->findOrFail($id);

        $hasActiveBookings = Booking::where('service_id', $service->id)
            ->whereIn('booking_status', ['confirmed', 'on_the_way', 'in_progress', 'awaiting_buyer_approval'])
            ->exists();

        if ($hasActiveBookings) {
            return response()->json([
                'success' => false,
                'message' => 'Layanan tidak dapat dihapus karena masih memiliki pesanan aktif.',
            ], 422);
        }

        $service->update(['listing_status' => 'suspended']);

        return response()->json([
            'success' => true,
            'message' => 'Layanan berhasil dinonaktifkan.',
        ]);
    }

    public function getPortfolios(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $portfolios = ProviderPortfolio::where('provider_id', $providerId)
            ->with('service')
            ->latest('id')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $portfolios,
        ]);
    }

    public function storePortfolio(Request $request): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);

        $validated = $request->validate([
            'title' => 'required|string|max:160',
            'description' => 'nullable|string|max:1000',
            'service_id' => 'nullable|exists:services,id',
            'media_path' => 'nullable|string|max:255',
            'is_published' => 'nullable|boolean',
        ]);

        $portfolio = ProviderPortfolio::create([
            'provider_id' => $providerId,
            'service_id' => $validated['service_id'] ?? null,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'media_path' => $validated['media_path'] ?? 'portfolios/default.jpg',
            'is_published' => $validated['is_published'] ?? true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Karya portofolio berhasil disimpan.',
            'data' => $portfolio->load('service'),
        ], 201);
    }

    public function updatePortfolio(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $portfolio = ProviderPortfolio::where('provider_id', $providerId)->findOrFail($id);

        $validated = $request->validate([
            'title' => 'required|string|max:160',
            'description' => 'nullable|string|max:1000',
            'service_id' => 'nullable|exists:services,id',
            'media_path' => 'nullable|string|max:255',
            'is_published' => 'nullable|boolean',
        ]);

        $portfolio->update([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? $portfolio->description,
            'service_id' => $validated['service_id'] ?? $portfolio->service_id,
            'media_path' => $validated['media_path'] ?? $portfolio->media_path,
            'is_published' => $validated['is_published'] ?? $portfolio->is_published,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Portofolio berhasil diperbarui.',
            'data' => $portfolio->load('service'),
        ]);
    }

    public function deletePortfolio(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $portfolio = ProviderPortfolio::where('provider_id', $providerId)->findOrFail($id);
        $portfolio->delete();

        return response()->json([
            'success' => true,
            'message' => 'Karya portofolio berhasil dihapus.',
        ]);
    }

    public function uploadBookingMedia(Request $request, $id): JsonResponse
    {
        $providerId = $this->getActiveProviderId($request);
        $booking = Booking::where('provider_id', $providerId)->findOrFail($id);

        $validated = $request->validate([
            'media_role' => 'required|string|in:before,after,evidence,change_request',
            'caption' => 'nullable|string|max:250',
            'file' => 'nullable|file|image|mimes:jpeg,png,jpg,webp|max:5120',
            'demo_url' => 'nullable|string|max:1000',
        ]);

        if (!$request->hasFile('file') && empty($validated['demo_url'])) {
            return response()->json([
                'success' => false,
                'message' => 'Berkas gambar fisik atau contoh foto wajib dilampirkan.',
            ], 422);
        }

        $privatePath = null;
        if ($request->hasFile('file')) {
            $privatePath = $request->file('file')->store('bookings/' . $booking->id, 'local');
        } else {
            $privatePath = $validated['demo_url'];
        }

        $media = BookingMedia::create([
            'booking_id' => $booking->id,
            'uploaded_by' => $providerId,
            'media_role' => $validated['media_role'],
            'file_private_path' => $privatePath,
            'caption' => $validated['caption'] ?? null,
            'created_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Bukti pengerjaan berhasil diunggah.',
            'data' => $media,
        ], 201);
    }
}
