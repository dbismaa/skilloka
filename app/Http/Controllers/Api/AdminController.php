<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\Booking;
use App\Models\Dispute;
use App\Models\Notification;
use App\Models\ProviderProfile;
use App\Models\Service;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminController extends Controller
{
    private function getActiveAdminId(Request $request): int
    {
        return (int) $request->header('X-Admin-Id', $request->query('admin_id', 7));
    }

    public function getDashboard(Request $request): JsonResponse
    {
        $totalProviders = ProviderProfile::count();
        $pendingOnboarding = ProviderProfile::whereIn('onboarding_status', ['submitted', 'draft'])->count();
        $totalServices = Service::count();
        $totalBookings = Booking::count();
        $activeDisputes = Dispute::whereIn('dispute_status', ['open', 'in_review'])->count();
        $totalGmv = Booking::where('booking_status', 'completed')->sum('current_amount');

        $pendingProviders = ProviderProfile::whereIn('onboarding_status', ['submitted', 'draft'])
            ->with(['user', 'baseArea'])
            ->latest('created_at')
            ->limit(5)
            ->get();

        $recentBookings = Booking::with(['service', 'buyer', 'provider.baseArea'])
            ->latest('id')
            ->limit(6)
            ->get();

        $auditLogs = AdminAuditLog::with('admin')
            ->latest('id')
            ->limit(8)
            ->get();

        $disputes = Dispute::with(['booking.service', 'booking.buyer', 'booking.provider', 'opener', 'admin'])
            ->latest('id')
            ->limit(10)
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'metrics' => [
                    'total_providers' => $totalProviders,
                    'pending_onboarding' => $pendingOnboarding,
                    'total_services' => $totalServices,
                    'total_bookings' => $totalBookings,
                    'active_disputes' => $activeDisputes,
                    'total_gmv' => (float) $totalGmv,
                ],
                'pending_providers' => $pendingProviders,
                'recent_bookings' => $recentBookings,
                'disputes' => $disputes,
                'audit_logs' => $auditLogs,
            ],
        ]);
    }

    public function getProviders(Request $request): JsonResponse
    {
        $query = ProviderProfile::with(['user', 'baseArea', 'serviceAreas']);

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('onboarding_status', $request->query('status'));
        }

        $providers = $query->latest('created_at')->paginate(15);

        return response()->json([
            'success' => true,
            'data' => $providers,
        ]);
    }

    public function approveProvider(Request $request, $id): JsonResponse
    {
        $adminId = $this->getActiveAdminId($request);
        $provider = ProviderProfile::findOrFail($id);

        $beforeData = $provider->toArray();

        $provider->update([
            'onboarding_status' => 'approved',
            'is_available' => true,
            'approved_at' => Carbon::now(),
            'approved_by' => $adminId,
        ]);

        AdminAuditLog::create([
            'admin_id' => $adminId,
            'action' => 'approve_provider_onboarding',
            'entity_type' => 'provider_profile',
            'entity_id' => $provider->user_id,
            'before_data' => $beforeData,
            'after_data' => $provider->toArray(),
            'ip_address' => $request->ip(),
            'created_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Mitra penyedia jasa berhasil diverifikasi dan disetujui.',
            'data' => $provider,
        ]);
    }

    public function rejectProvider(Request $request, $id): JsonResponse
    {
        $adminId = $this->getActiveAdminId($request);
        $provider = ProviderProfile::findOrFail($id);

        $validated = $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        $beforeData = $provider->toArray();

        $provider->update([
            'onboarding_status' => 'rejected',
            'is_available' => false,
        ]);

        AdminAuditLog::create([
            'admin_id' => $adminId,
            'action' => 'reject_provider_onboarding',
            'entity_type' => 'provider_profile',
            'entity_id' => $provider->user_id,
            'before_data' => $beforeData,
            'after_data' => array_merge($provider->toArray(), ['reject_reason' => $validated['reason']]),
            'ip_address' => $request->ip(),
            'created_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pengajuan onboarding mitra ditolak dengan catatan evaluasi.',
            'data' => $provider,
        ]);
    }

    public function getServices(Request $request): JsonResponse
    {
        $query = Service::with(['provider.baseArea', 'category']);

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('listing_status', $request->query('status'));
        }

        $services = $query->latest('id')->paginate(15);

        return response()->json([
            'success' => true,
            'data' => $services,
        ]);
    }

    public function moderateService(Request $request, $id): JsonResponse
    {
        $adminId = $this->getActiveAdminId($request);
        $service = Service::findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|in:published,suspended,draft',
            'note' => 'nullable|string|max:500',
        ]);

        $beforeData = $service->toArray();

        $service->update([
            'listing_status' => $validated['status'],
            'published_at' => $validated['status'] === 'published' ? ($service->published_at ?? Carbon::now()) : null,
        ]);

        AdminAuditLog::create([
            'admin_id' => $adminId,
            'action' => 'moderate_service_listing',
            'entity_type' => 'service',
            'entity_id' => $service->id,
            'before_data' => $beforeData,
            'after_data' => array_merge($service->toArray(), ['moderator_note' => $validated['note'] ?? null]),
            'ip_address' => $request->ip(),
            'created_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Status moderasi layanan berhasil diubah.',
            'data' => $service,
        ]);
    }

    public function getBookings(Request $request): JsonResponse
    {
        $query = Booking::with(['service', 'buyer', 'provider.baseArea', 'review', 'media']);

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('booking_status', $request->query('status'));
        }

        $bookings = $query->latest('id')->paginate(15);

        return response()->json([
            'success' => true,
            'data' => $bookings,
        ]);
    }

    public function getDisputes(Request $request): JsonResponse
    {
        $query = Dispute::with(['booking.service', 'booking.buyer', 'booking.provider', 'booking.media', 'opener', 'admin']);

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('dispute_status', $request->query('status'));
        }

        $disputes = $query->latest('opened_at')->paginate(15);

        return response()->json([
            'success' => true,
            'data' => $disputes,
        ]);
    }

    public function resolveDispute(Request $request, $id): JsonResponse
    {
        $adminId = $this->getActiveAdminId($request);
        $dispute = Dispute::findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|in:resolved,rejected',
            'resolution_note' => 'required|string|min:10',
        ]);

        $beforeData = $dispute->toArray();

        $dispute->update([
            'dispute_status' => $validated['status'],
            'admin_id' => $adminId,
            'resolution_note' => $validated['resolution_note'],
            'resolved_at' => Carbon::now(),
        ]);

        Notification::create([
            'user_id' => $dispute->opened_by,
            'event_type' => 'dispute.resolved',
            'title' => 'Putusan Sengketa Diterbitkan',
            'message' => 'Administrator telah menerbitkan putusan untuk sengketa pesanan #' . $dispute->booking_id . ': ' . $validated['resolution_note'],
            'related_type' => 'booking',
            'related_id' => $dispute->booking_id,
        ]);

        if ($dispute->booking && $dispute->booking->provider_id) {
            Notification::create([
                'user_id' => $dispute->booking->provider_id,
                'event_type' => 'dispute.resolved',
                'title' => 'Putusan Sengketa Diterbitkan',
                'message' => 'Administrator telah memediasi sengketa pesanan #' . $dispute->booking_id . ': ' . $validated['resolution_note'],
                'related_type' => 'booking',
                'related_id' => $dispute->booking_id,
            ]);
        }

        AdminAuditLog::create([
            'admin_id' => $adminId,
            'action' => 'resolve_dispute',
            'entity_type' => 'dispute',
            'entity_id' => $dispute->id,
            'before_data' => $beforeData,
            'after_data' => $dispute->toArray(),
            'ip_address' => $request->ip(),
            'created_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Sengketa berhasil diselesaikan oleh administrator.',
            'data' => $dispute,
        ]);
    }

    public function getAuditLogs(Request $request): JsonResponse
    {
        $logs = AdminAuditLog::with('admin')
            ->latest('id')
            ->paginate(20);

        return response()->json([
            'success' => true,
            'data' => $logs,
        ]);
    }
}
