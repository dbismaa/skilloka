<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Area;
use App\Models\ProviderProfile;
use App\Models\Role;
use App\Models\User;
use App\Models\UserAddress;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function demoUsers(): JsonResponse
    {
        $users = User::with(['roles', 'providerProfile.baseArea', 'addresses'])
            ->whereIn('id', [1, 2, 3, 4, 7])
            ->get()
            ->map(function ($u) {
                return $this->formatUserResponse($u);
            });

        return response()->json([
            'success' => true,
            'data' => $users,
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $userId = (int) $request->header('X-User-Id', $request->query('user_id', 1));
        $user = User::with(['roles', 'providerProfile.baseArea', 'addresses.area'])->find($userId);

        if (!$user) {
            $user = User::with(['roles', 'providerProfile.baseArea', 'addresses.area'])->first();
        }

        return response()->json([
            'success' => true,
            'data' => $this->formatUserResponse($user),
        ]);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'login' => 'required|string',
            'password' => 'required|string',
        ]);

        $login = trim($validated['login']);

        $user = User::with(['roles', 'providerProfile.baseArea', 'addresses.area'])
            ->where('phone', $login)
            ->orWhere('email', $login)
            ->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Nomor telepon/email atau kata sandi tidak sesuai.',
            ], 422);
        }

        $user->update(['last_login_at' => Carbon::now()]);

        return response()->json([
            'success' => true,
            'message' => 'Berhasil masuk ke akun.',
            'data' => $this->formatUserResponse($user),
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:120',
            'phone' => 'required|string|max:25|unique:users,phone',
            'email' => 'nullable|string|email|max:190|unique:users,email',
            'password' => 'required|string|min:6',
            'role' => 'required|in:buyer,provider',
            'base_area_id' => 'nullable|exists:areas,id',
            'workshop_address' => 'nullable|string',
        ]);

        $user = DB::transaction(function () use ($validated) {
            $newUser = User::create([
                'full_name' => $validated['full_name'],
                'phone' => $validated['phone'],
                'email' => $validated['email'] ?? null,
                'password' => Hash::make($validated['password']),
                'account_status' => 'active',
                'phone_verified_at' => Carbon::now(),
            ]);

            $role = Role::where('code', $validated['role'])->first();
            if ($role) {
                $newUser->roles()->attach($role->id);
            }

            if ($validated['role'] === 'provider') {
                $defaultArea = Area::where('area_type', 'district')->first();
                $areaId = $validated['base_area_id'] ?? ($defaultArea ? $defaultArea->id : 201);

                ProviderProfile::create([
                    'user_id' => $newUser->id,
                    'display_name' => 'Kios ' . $newUser->full_name,
                    'bio' => 'Penyedia jasa terdaftar di SKILLOKA.',
                    'base_area_id' => $areaId,
                    'workshop_address' => $validated['workshop_address'] ?? null,
                    'onboarding_status' => 'draft',
                    'is_available' => true,
                ]);
            } else {
                $defaultArea = Area::where('area_type', 'district')->first();
                UserAddress::create([
                    'user_id' => $newUser->id,
                    'area_id' => $defaultArea ? $defaultArea->id : 202,
                    'label' => 'Alamat Utama',
                    'recipient_name' => $newUser->full_name,
                    'recipient_phone' => $newUser->phone,
                    'full_address' => $validated['workshop_address'] ?? 'Kota Bogor, Jawa Barat',
                    'latitude' => -6.6015,
                    'longitude' => 106.8052,
                    'is_default' => true,
                ]);
            }

            return $newUser;
        });

        $user->load(['roles', 'providerProfile.baseArea', 'addresses.area']);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran akun berhasil.',
            'data' => $this->formatUserResponse($user),
        ], 201);
    }

    public function logout(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Berhasil keluar sesi.',
        ]);
    }

    private function formatUserResponse(User $user): array
    {
        $roleCodes = $user->roles->pluck('code')->toArray();
        $primaryRole = in_array('admin', $roleCodes)
            ? 'admin'
            : (in_array('provider', $roleCodes) ? 'provider' : 'buyer');

        return [
            'id' => $user->id,
            'full_name' => $user->full_name,
            'phone' => $user->phone,
            'email' => $user->email,
            'photo_path' => $user->photo_path,
            'account_status' => $user->account_status,
            'roles' => $roleCodes,
            'primary_role' => $primaryRole,
            'provider_profile' => $user->providerProfile ? [
                'display_name' => $user->providerProfile->display_name,
                'bio' => $user->providerProfile->bio,
                'onboarding_status' => $user->providerProfile->onboarding_status,
                'is_available' => (bool) $user->providerProfile->is_available,
                'base_area_name' => $user->providerProfile->baseArea ? $user->providerProfile->baseArea->name : null,
            ] : null,
            'primary_address' => $user->addresses->first() ? [
                'id' => $user->addresses->first()->id,
                'label' => $user->addresses->first()->label,
                'full_address' => $user->addresses->first()->full_address,
                'area_name' => $user->addresses->first()->area ? $user->addresses->first()->area->name : null,
            ] : null,
        ];
    }
}
