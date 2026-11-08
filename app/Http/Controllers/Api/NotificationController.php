<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));

        $notifications = Notification::where('user_id', $userId)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(30)
            ->get()
            ->map(function ($notif) {
                return [
                    'id' => $notif->id,
                    'event_type' => $notif->event_type,
                    'title' => $notif->title,
                    'message' => $notif->message,
                    'related_type' => $notif->related_type,
                    'related_id' => $notif->related_id,
                    'is_read' => !is_null($notif->read_at),
                    'created_at' => $notif->created_at ? $notif->created_at->toIso8601String() : null,
                ];
            });

        $unreadCount = Notification::where('user_id', $userId)
            ->whereNull('read_at')
            ->count();

        return response()->json([
            'success' => true,
            'unread_count' => $unreadCount,
            'data' => $notifications,
        ]);
    }

    public function markRead(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));

        $notif = Notification::where('id', $id)
            ->where('user_id', $userId)
            ->first();

        if ($notif && is_null($notif->read_at)) {
            $notif->update(['read_at' => Carbon::now()]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Notifikasi ditandai dibaca.',
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));

        Notification::where('user_id', $userId)
            ->whereNull('read_at')
            ->update(['read_at' => Carbon::now()]);

        return response()->json([
            'success' => true,
            'message' => 'Semua notifikasi ditandai telah dibaca.',
        ]);
    }
}
