<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingChangeRequest;
use App\Models\BookingItem;
use App\Models\BookingMedia;
use App\Models\BookingStatusLog;
use App\Models\Conversation;
use App\Models\Dispute;
use App\Models\Message;
use App\Models\Notification;
use App\Models\Offer;
use App\Models\Review;
use App\Models\Service;
use App\Models\ServiceInquiry;
use App\Models\User;
use App\Models\UserAddress;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class BuyerController extends Controller
{
    private function getActiveBuyerId(Request $request): int
    {
        return (int) $request->header('X-User-Id', $request->query('user_id', 1));
    }

    public function getAddresses(Request $request): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);

        $addresses = UserAddress::where('user_id', $buyerId)
            ->with('area')
            ->orderByDesc('is_default')
            ->orderBy('id', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $addresses,
        ]);
    }

    public function storeAddress(Request $request): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);

        $validated = $request->validate([
            'label' => 'required|string|max:80',
            'recipient_name' => 'required|string|max:120',
            'recipient_phone' => 'required|string|max:25',
            'area_id' => 'required|exists:areas,id',
            'full_address' => 'required|string',
            'access_notes' => 'nullable|string',
            'latitude' => 'required|numeric',
            'longitude' => 'required|numeric',
            'is_default' => 'boolean',
        ]);

        if (!empty($validated['is_default'])) {
            UserAddress::where('user_id', $buyerId)->update(['is_default' => false]);
        }

        $address = UserAddress::create([
            'user_id' => $buyerId,
            'area_id' => $validated['area_id'],
            'label' => $validated['label'],
            'recipient_name' => $validated['recipient_name'],
            'recipient_phone' => $validated['recipient_phone'],
            'full_address' => $validated['full_address'],
            'access_notes' => $validated['access_notes'] ?? null,
            'latitude' => $validated['latitude'],
            'longitude' => $validated['longitude'],
            'is_default' => $validated['is_default'] ?? false,
        ]);

        return response()->json([
            'success' => true,
            'data' => $address->load('area'),
        ], 201);
    }

    public function updateAddress(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);
        $address = UserAddress::where('user_id', $buyerId)->findOrFail($id);

        $validated = $request->validate([
            'label' => 'sometimes|string|max:80',
            'recipient_name' => 'sometimes|string|max:120',
            'recipient_phone' => 'sometimes|string|max:25',
            'area_id' => 'sometimes|exists:areas,id',
            'full_address' => 'sometimes|string',
            'access_notes' => 'nullable|string',
            'latitude' => 'sometimes|numeric',
            'longitude' => 'sometimes|numeric',
            'is_default' => 'sometimes|boolean',
        ]);

        if (!empty($validated['is_default'])) {
            UserAddress::where('user_id', $buyerId)->where('id', '<>', $id)->update(['is_default' => false]);
        }

        $address->update($validated);

        return response()->json([
            'success' => true,
            'data' => $address->load('area'),
        ]);
    }

    public function deleteAddress(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);
        $address = UserAddress::where('user_id', $buyerId)->findOrFail($id);

        $activeBookingsCount = Booking::where('address_id', $id)
            ->whereIn('booking_status', ['confirmed', 'on_the_way', 'in_progress'])
            ->count();

        if ($activeBookingsCount > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Alamat tidak dapat dihapus karena masih digunakan dalam pesanan aktif.',
            ], 422);
        }

        $address->delete();

        return response()->json([
            'success' => true,
            'message' => 'Alamat berhasil dihapus.',
        ]);
    }

    public function getInquiries(Request $request): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);

        $inquiries = ServiceInquiry::where('buyer_id', $buyerId)
            ->with(['service', 'provider', 'offers', 'booking'])
            ->latest('id')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $inquiries,
        ]);
    }

    public function storeInquiry(Request $request): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);

        $validated = $request->validate([
            'service_id' => 'required|exists:services,id',
            'brief' => 'required|string|min:10',
            'desired_start_at' => 'nullable|date',
            'desired_end_at' => 'nullable|date',
            'address_id' => 'nullable|exists:user_addresses,id',
        ]);

        $service = Service::with('provider')->findOrFail($validated['service_id']);

        $conversation = Conversation::firstOrCreate(
            [
                'service_id' => $service->id,
                'buyer_id' => $buyerId,
                'provider_id' => $service->provider_id,
            ],
            [
                'conversation_status' => 'active',
                'last_message_at' => Carbon::now(),
            ]
        );

        $inquiry = ServiceInquiry::create([
            'service_id' => $service->id,
            'buyer_id' => $buyerId,
            'provider_id' => $service->provider_id,
            'conversation_id' => $conversation->id,
            'address_id' => $validated['address_id'] ?? null,
            'brief' => $validated['brief'],
            'desired_start_at' => $validated['desired_start_at'] ?? null,
            'desired_end_at' => $validated['desired_end_at'] ?? null,
            'inquiry_status' => 'open',
        ]);

        Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $buyerId,
            'message_type' => 'text',
            'body' => $validated['brief'],
            'created_at' => Carbon::now(),
        ]);

        $conversation->update(['last_message_at' => Carbon::now()]);

        return response()->json([
            'success' => true,
            'data' => $inquiry->load(['service', 'provider']),
        ], 201);
    }

    public function getInquiryDetail(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);

        $inquiry = ServiceInquiry::where('buyer_id', $buyerId)
            ->with(['service', 'provider.baseArea', 'address', 'offers.items', 'booking'])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $inquiry,
        ]);
    }

    public function getOfferDetail(Request $request, $id): JsonResponse
    {
        $offer = Offer::with(['inquiry.service', 'inquiry.buyer', 'provider.baseArea', 'items', 'booking'])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $offer,
        ]);
    }

    public function acceptOffer(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);

        $offer = Offer::with(['inquiry.service', 'provider', 'items'])->findOrFail($id);
        $inquiry = $offer->inquiry;

        if ($inquiry->buyer_id !== $buyerId) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki akses ke penawaran ini.',
            ], 403);
        }

        if ($offer->offer_status === 'accepted') {
            return response()->json([
                'success' => false,
                'message' => 'Penawaran ini sudah diterima sebelumnya.',
            ], 422);
        }

        $booking = DB::transaction(function () use ($offer, $inquiry, $buyerId) {
            $offer->update([
                'offer_status' => 'accepted',
                'responded_at' => Carbon::now(),
            ]);

            Offer::where('inquiry_id', $inquiry->id)
                ->where('id', '<>', $offer->id)
                ->where('offer_status', 'sent')
                ->update(['offer_status' => 'superseded']);

            $inquiry->update(['inquiry_status' => 'accepted']);

            $address = $inquiry->address_id ? UserAddress::find($inquiry->address_id) : null;
            $service = $inquiry->service;
            $provider = $offer->provider;

            $bookingCode = 'SKL-' . date('Ym') . '-' . str_pad((string) (Booking::max('id') + 1), 4, '0', STR_PAD_LEFT);

            $newBooking = Booking::create([
                'booking_code' => $bookingCode,
                'inquiry_id' => $inquiry->id,
                'accepted_offer_id' => $offer->id,
                'service_id' => $service->id,
                'buyer_id' => $buyerId,
                'provider_id' => $provider->user_id,
                'service_mode_snapshot' => $service->service_mode,
                'address_id' => $address ? $address->id : null,
                'scope_snapshot' => $offer->scope_description,
                'service_title_snapshot' => $service->title,
                'provider_name_snapshot' => $provider->display_name,
                'address_snapshot' => $address ? $address->full_address : $provider->workshop_address,
                'destination_latitude' => $address ? $address->latitude : $provider->workshop_latitude,
                'destination_longitude' => $address ? $address->longitude : $provider->workshop_longitude,
                'time_zone' => $provider->time_zone ?? 'Asia/Jakarta',
                'scheduled_start_at' => $offer->planned_start_at,
                'scheduled_end_at' => $offer->planned_end_at,
                'agreed_amount' => $offer->total_amount,
                'current_amount' => $offer->total_amount,
                'payment_arrangement' => 'outside_platform',
                'booking_status' => 'confirmed',
            ]);

            foreach ($offer->items as $item) {
                BookingItem::create([
                    'booking_id' => $newBooking->id,
                    'offer_item_id' => $item->id,
                    'item_type' => $item->item_type,
                    'label' => $item->label,
                    'quantity' => $item->quantity,
                    'unit_price' => $item->unit_price,
                    'line_total' => $item->line_total,
                ]);
            }

            BookingStatusLog::create([
                'booking_id' => $newBooking->id,
                'actor_id' => $buyerId,
                'from_status' => null,
                'to_status' => 'confirmed',
                'note' => 'Penawaran disetujui pelanggan. Surat Perintah Kerja diterbitkan secara otomatis.',
                'created_at' => Carbon::now(),
            ]);

            return $newBooking;
        });

        return response()->json([
            'success' => true,
            'message' => 'Penawaran berhasil disetujui.',
            'data' => $booking->load(['items', 'statusLogs']),
        ]);
    }

    public function declineOffer(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);
        $offer = Offer::with('inquiry')->findOrFail($id);

        if ($offer->inquiry->buyer_id !== $buyerId) {
            return response()->json([
                'success' => false,
                'message' => 'Akses ditolak.',
            ], 403);
        }

        $offer->update([
            'offer_status' => 'declined',
            'responded_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Penawaran ditolak.',
        ]);
    }

    public function getBookings(Request $request): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);

        $bookings = Booking::where('buyer_id', $buyerId)
            ->with(['service', 'provider.baseArea', 'review'])
            ->latest('id')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $bookings,
        ]);
    }

    public function getBookingDetail(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);

        $booking = Booking::where('buyer_id', $buyerId)
            ->with([
                'service',
                'provider.baseArea',
                'items',
                'statusLogs.actor',
                'media',
                'changeRequests.items',
                'review',
                'dispute.admin',
            ])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $booking,
        ]);
    }

    public function acceptBookingCompletion(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);
        $booking = Booking::where('buyer_id', $buyerId)->findOrFail($id);

        $prevStatus = $booking->booking_status;

        $booking->update([
            'booking_status' => 'completed',
            'completed_at' => Carbon::now(),
        ]);

        BookingStatusLog::create([
            'booking_id' => $booking->id,
            'actor_id' => $buyerId,
            'from_status' => $prevStatus,
            'to_status' => 'completed',
            'note' => 'Pelanggan telah mengonfirmasi bahwa pekerjaan selesai dengan baik.',
            'created_at' => Carbon::now(),
        ]);

        Notification::create([
            'user_id' => $booking->provider_id,
            'event_type' => 'booking.completed',
            'title' => 'Pekerjaan Dikonfirmasi Selesai',
            'message' => 'Pelanggan telah mengonfirmasi bahwa pekerjaan pada pesanan #' . $booking->id . ' selesai dengan baik.',
            'related_type' => 'booking',
            'related_id' => $booking->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pekerjaan berhasil dikonfirmasi selesai.',
            'data' => $booking,
        ]);
    }

    public function respondChangeRequest(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);
        $validated = $request->validate([
            'action' => 'required|in:approve,reject',
        ]);

        $changeRequest = BookingChangeRequest::with('booking')->findOrFail($id);

        if ($changeRequest->booking->buyer_id !== $buyerId) {
            return response()->json(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }

        if ($changeRequest->change_status !== 'pending') {
            return response()->json(['success' => false, 'message' => 'Pengajuan sudah diproses sebelumnya.'], 422);
        }

        DB::transaction(function () use ($changeRequest, $validated, $buyerId) {
            $isApproved = $validated['action'] === 'approve';
            $changeRequest->update([
                'change_status' => $isApproved ? 'approved' : 'rejected',
                'responded_at' => Carbon::now(),
                'responded_by' => $buyerId,
            ]);

            if ($isApproved) {
                $booking = $changeRequest->booking;
                $newAmount = $changeRequest->change_type === 'addition'
                    ? $booking->current_amount + $changeRequest->extra_total
                    : max(0, $booking->current_amount - $changeRequest->extra_total);

                $booking->update(['current_amount' => $newAmount]);

                BookingStatusLog::create([
                    'booking_id' => $booking->id,
                    'actor_id' => $buyerId,
                    'from_status' => $booking->booking_status,
                    'to_status' => $booking->booking_status,
                    'note' => 'Pelanggan menyetujui perubahan biaya sebesar Rp ' . number_format($changeRequest->extra_total, 0, ',', '.') . '. Total baru: Rp ' . number_format($newAmount, 0, ',', '.'),
                    'created_at' => Carbon::now(),
                ]);
            }
        });

        return response()->json([
            'success' => true,
            'message' => $validated['action'] === 'approve' ? 'Perubahan biaya disetujui.' : 'Perubahan biaya ditolak.',
        ]);
    }

    public function storeReview(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);
        $booking = Booking::where('buyer_id', $buyerId)->findOrFail($id);

        if ($booking->booking_status !== 'completed') {
            return response()->json([
                'success' => false,
                'message' => 'Ulasan hanya dapat diberikan untuk pesanan yang telah selesai.',
            ], 422);
        }

        if (Review::where('booking_id', $booking->id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Ulasan untuk pesanan ini sudah pernah dikirimkan.',
            ], 422);
        }

        $validated = $request->validate([
            'rating' => 'required|integer|min:1|max:5',
            'comment' => 'nullable|string|max:1000',
        ]);

        $review = Review::create([
            'booking_id' => $booking->id,
            'service_id' => $booking->service_id,
            'buyer_id' => $buyerId,
            'provider_id' => $booking->provider_id,
            'rating' => $validated['rating'],
            'comment' => $validated['comment'] ?? null,
            'review_status' => 'published',
            'created_at' => Carbon::now(),
        ]);

        Notification::create([
            'user_id' => $booking->provider_id,
            'event_type' => 'review.created',
            'title' => 'Ulasan Baru Diterima',
            'message' => 'Pelanggan memberikan penilaian ' . $review->rating . ' bintang untuk pesanan #' . $booking->id,
            'related_type' => 'booking',
            'related_id' => $booking->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Ulasan berhasil disimpan.',
            'data' => $review,
        ], 201);
    }

    public function storeDispute(Request $request, $id): JsonResponse
    {
        $buyerId = $this->getActiveBuyerId($request);
        $booking = Booking::where('buyer_id', $buyerId)->findOrFail($id);

        if (in_array($booking->booking_status, ['cancelled', 'disputed'])) {
            return response()->json([
                'success' => false,
                'message' => 'Pesanan ini tidak dapat diajukan komplain.',
            ], 422);
        }

        if (Dispute::where('booking_id', $booking->id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Komplain untuk pesanan ini sudah pernah diajukan.',
            ], 422);
        }

        $validated = $request->validate([
            'dispute_category' => 'required|string|in:poor_quality,technician_absent,extra_charge_dispute,additional_damage,other',
            'description' => 'required|string|min:15|max:3000',
        ]);

        $dispute = DB::transaction(function () use ($booking, $buyerId, $validated) {
            $prevStatus = $booking->booking_status;

            $d = Dispute::create([
                'booking_id' => $booking->id,
                'opened_by' => $buyerId,
                'dispute_category' => $validated['dispute_category'],
                'description' => trim($validated['description']),
                'dispute_status' => 'open',
                'booking_status_before' => $prevStatus,
                'opened_at' => Carbon::now(),
            ]);

            $booking->update(['booking_status' => 'disputed']);

            BookingStatusLog::create([
                'booking_id' => $booking->id,
                'actor_id' => $buyerId,
                'from_status' => $prevStatus,
                'to_status' => 'disputed',
                'note' => 'Pelanggan mengajukan komplain resmi: ' . $validated['dispute_category'],
                'created_at' => Carbon::now(),
            ]);

            Notification::create([
                'user_id' => $booking->provider_id,
                'event_type' => 'dispute.created',
                'title' => 'Komplain Pesanan Masuk',
                'message' => 'Pelanggan mengajukan komplain resmi untuk pesanan #' . $booking->id . '. Kasus diteruskan ke administrator platform.',
                'related_type' => 'booking',
                'related_id' => $booking->id,
            ]);

            $admins = User::whereHas('roles', fn($q) => $q->where('code', 'admin'))->get();
            foreach ($admins as $admin) {
                Notification::create([
                    'user_id' => $admin->id,
                    'event_type' => 'dispute.created',
                    'title' => 'Tiket Sengketa Baru Masuk',
                    'message' => 'Sengketa baru diajukan untuk pesanan #' . $booking->id,
                    'related_type' => 'booking',
                    'related_id' => $booking->id,
                ]);
            }

            return $d;
        });

        return response()->json([
            'success' => true,
            'message' => 'Komplain resmi berhasil diajukan dan diteruskan ke administrator.',
            'data' => $dispute,
        ], 201);
    }

    public function getBookingMediaFile(Request $request, $bookingId, $mediaId)
    {
        $userId = (int) ($request->query('user_id')
            ?: $request->header('X-User-Id')
            ?: $request->header('X-Buyer-Id')
            ?: $request->header('X-Provider-Id')
            ?: 0);

        $booking = Booking::findOrFail($bookingId);
        $media = BookingMedia::where('booking_id', $booking->id)->findOrFail($mediaId);

        $user = User::with('roles')->find($userId);
        $isAdmin = $user && $user->hasRole('admin');
        $isBuyer = $booking->buyer_id === $userId;
        $isProvider = $booking->provider_id === $userId;

        if (!$isAdmin && !$isBuyer && !$isProvider) {
            return response()->json([
                'success' => false,
                'message' => 'Akses ditolak. Berkas bukti pengerjaan ini bersifat privat dan hanya dapat dibuka oleh peserta transaksi atau administrator.',
            ], 403);
        }

        if (str_starts_with($media->file_private_path, 'http://') || str_starts_with($media->file_private_path, 'https://')) {
            return redirect()->away($media->file_private_path);
        }

        if (Storage::disk('local')->exists($media->file_private_path)) {
            return Storage::disk('local')->response($media->file_private_path);
        }

        return response()->json([
            'success' => false,
            'message' => 'Berkas bukti fisik tidak ditemukan pada penyimpanan privat.',
        ], 404);
    }
}
