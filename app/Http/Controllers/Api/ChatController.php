<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Notification;
use App\Models\Service;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ChatController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));

        $conversations = Conversation::with([
            'service.category',
            'buyer',
            'provider.user',
            'messages' => function ($q) {
                $q->orderBy('id', 'desc')->limit(1);
            },
        ])
        ->where('buyer_id', $userId)
        ->orWhere('provider_id', $userId)
        ->orderByDesc('last_message_at')
        ->orderByDesc('id')
        ->get()
        ->map(function ($conv) use ($userId) {
            $isBuyer = ($conv->buyer_id === $userId);
            $otherParty = $isBuyer
                ? [
                    'id' => $conv->provider_id,
                    'name' => $conv->provider ? $conv->provider->display_name : 'Mitra',
                    'role_label' => 'Mitra Kios',
                ]
                : [
                    'id' => $conv->buyer_id,
                    'name' => $conv->buyer ? $conv->buyer->full_name : 'Pelanggan',
                    'role_label' => 'Pelanggan',
                ];

            $unreadCount = Message::where('conversation_id', $conv->id)
                ->where('sender_id', '!=', $userId)
                ->whereNull('read_at')
                ->count();

            $lastMsg = $conv->messages->first();

            return [
                'id' => $conv->id,
                'service_id' => $conv->service_id,
                'service_title' => $conv->service ? $conv->service->title : 'Layanan',
                'service_category' => $conv->service && $conv->service->category ? $conv->service->category->name : 'Jasa',
                'conversation_status' => $conv->conversation_status,
                'last_message_at' => $conv->last_message_at ? $conv->last_message_at->toIso8601String() : null,
                'other_party' => $otherParty,
                'unread_count' => $unreadCount,
                'last_message' => $lastMsg ? [
                    'id' => $lastMsg->id,
                    'sender_id' => $lastMsg->sender_id,
                    'body' => $lastMsg->body,
                    'created_at' => $lastMsg->created_at ? $lastMsg->created_at->toIso8601String() : null,
                ] : null,
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $conversations,
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));

        $conv = Conversation::with([
            'service.category',
            'service.provider',
            'buyer',
            'provider.user',
            'messages.sender',
        ])->find($id);

        if (!$conv) {
            return response()->json([
                'success' => false,
                'message' => 'Percakapan tidak ditemukan.',
            ], 404);
        }

        if ($conv->buyer_id !== $userId && $conv->provider_id !== $userId) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki akses ke percakapan ini.',
            ], 403);
        }

        Message::where('conversation_id', $conv->id)
            ->where('sender_id', '!=', $userId)
            ->whereNull('read_at')
            ->update(['read_at' => Carbon::now()]);

        $isBuyer = ($conv->buyer_id === $userId);
        $otherParty = $isBuyer
            ? [
                'id' => $conv->provider_id,
                'name' => $conv->provider ? $conv->provider->display_name : 'Mitra',
                'phone' => $conv->provider && $conv->provider->user ? $conv->provider->user->phone : null,
                'role_label' => 'Mitra Kios',
            ]
            : [
                'id' => $conv->buyer_id,
                'name' => $conv->buyer ? $conv->buyer->full_name : 'Pelanggan',
                'phone' => $conv->buyer ? $conv->buyer->phone : null,
                'role_label' => 'Pelanggan',
            ];

        $messages = $conv->messages->map(function ($msg) use ($userId) {
            return [
                'id' => $msg->id,
                'sender_id' => $msg->sender_id,
                'is_me' => ($msg->sender_id === $userId),
                'sender_name' => $msg->sender ? $msg->sender->full_name : 'Pengguna',
                'message_type' => $msg->message_type,
                'body' => $msg->body,
                'attachment_private_path' => $msg->attachment_private_path,
                'read_at' => $msg->read_at ? $msg->read_at->toIso8601String() : null,
                'created_at' => $msg->created_at ? $msg->created_at->toIso8601String() : null,
            ];
        });

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $conv->id,
                'service' => [
                    'id' => $conv->service->id,
                    'title' => $conv->service->title,
                    'category' => $conv->service->category ? $conv->service->category->name : 'Jasa',
                    'starting_price' => $conv->service->base_price,
                    'service_mode' => $conv->service->service_mode,
                ],
                'other_party' => $otherParty,
                'conversation_status' => $conv->conversation_status,
                'messages' => $messages,
            ],
        ]);
    }

    public function start(Request $request): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));

        $validated = $request->validate([
            'service_id' => 'required|exists:services,id',
            'initial_message' => 'nullable|string|max:2000',
        ]);

        $service = Service::findOrFail($validated['service_id']);

        if ($service->provider_id === $userId) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak dapat memulai percakapan dengan layanan milik sendiri.',
            ], 422);
        }

        $conv = Conversation::firstOrCreate([
            'service_id' => $service->id,
            'buyer_id' => $userId,
            'provider_id' => $service->provider_id,
        ], [
            'conversation_status' => 'active',
            'last_message_at' => Carbon::now(),
        ]);

        if (!empty($validated['initial_message'])) {
            Message::create([
                'conversation_id' => $conv->id,
                'sender_id' => $userId,
                'message_type' => 'text',
                'body' => trim($validated['initial_message']),
            ]);

            $conv->update(['last_message_at' => Carbon::now()]);

            Notification::create([
                'user_id' => $service->provider_id,
                'event_type' => 'message.created',
                'title' => 'Pertanyaan / Pesan Baru',
                'message' => 'Pesan baru diterima untuk ' . $service->title,
                'related_type' => 'conversation',
                'related_id' => $conv->id,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Percakapan berhasil dimulai.',
            'data' => [
                'conversation_id' => $conv->id,
            ],
        ], 201);
    }

    public function sendMessage(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));

        $conv = Conversation::with('service')->find($id);

        if (!$conv) {
            return response()->json([
                'success' => false,
                'message' => 'Percakapan tidak ditemukan.',
            ], 404);
        }

        if ($conv->buyer_id !== $userId && $conv->provider_id !== $userId) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki hak mengirim pesan pada percakapan ini.',
            ], 403);
        }

        $validated = $request->validate([
            'body' => 'required|string|max:3000',
            'message_type' => 'nullable|string|in:text,location_share,image',
        ]);

        $msg = Message::create([
            'conversation_id' => $conv->id,
            'sender_id' => $userId,
            'message_type' => $validated['message_type'] ?? 'text',
            'body' => trim($validated['body']),
        ]);

        $conv->update(['last_message_at' => Carbon::now()]);

        $receiverId = ($userId === $conv->buyer_id) ? $conv->provider_id : $conv->buyer_id;

        Notification::create([
            'user_id' => $receiverId,
            'event_type' => 'message.created',
            'title' => 'Pesan Baru',
            'message' => 'Pesan baru mengenai ' . ($conv->service ? $conv->service->title : 'Layanan'),
            'related_type' => 'conversation',
            'related_id' => $conv->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pesan berhasil terkirim.',
            'data' => [
                'id' => $msg->id,
                'sender_id' => $msg->sender_id,
                'is_me' => true,
                'message_type' => $msg->message_type,
                'body' => $msg->body,
                'created_at' => Carbon::now()->toIso8601String(),
            ],
        ], 201);
    }

    public function markAsRead(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));

        $conv = Conversation::find($id);
        if (!$conv) {
            return response()->json([
                'success' => false,
                'message' => 'Percakapan tidak ditemukan.',
            ], 404);
        }

        Message::where('conversation_id', $conv->id)
            ->where('sender_id', '!=', $userId)
            ->whereNull('read_at')
            ->update(['read_at' => Carbon::now()]);

        return response()->json([
            'success' => true,
            'message' => 'Pesan ditandai telah dibaca.',
        ]);
    }
}
