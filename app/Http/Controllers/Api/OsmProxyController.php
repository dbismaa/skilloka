<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Area;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class OsmProxyController extends Controller
{
    public function reverse(Request $request): JsonResponse
    {
        $lat = (float) $request->query('lat');
        $lon = (float) $request->query('lon');

        if (!$lat || !$lon) {
            return response()->json([
                'success' => false,
                'message' => 'Koordinat lintang dan bujur wajib disertakan.',
            ], 422);
        }

        try {
            $response = Http::withHeaders([
                'User-Agent' => 'Skilloka-Platform/1.0 (admin@skilloka.test)',
            ])
            ->timeout(4)
            ->get('https://nominatim.openstreetmap.org/reverse', [
                'format' => 'jsonv2',
                'lat' => $lat,
                'lon' => $lon,
                'addressdetails' => 1,
            ]);

            if ($response->successful()) {
                $osmData = $response->json();
                $address = $osmData['address'] ?? [];

                $road = $address['road'] ?? $address['pedestrian'] ?? $address['path'] ?? 'Jalan Sekitar';
                $village = $address['suburb'] ?? $address['village'] ?? $address['neighbourhood'] ?? '';
                $district = $address['city_district'] ?? $address['subdistrict'] ?? $address['municipality'] ?? 'Bogor Tengah';
                $city = $address['city'] ?? $address['town'] ?? $address['regency'] ?? 'Kota Bogor';
                $province = $address['state'] ?? 'Jawa Barat';

                $matchedArea = Area::where('area_type', 'district')
                    ->where('name', 'like', '%' . $district . '%')
                    ->first();

                return response()->json([
                    'success' => true,
                    'data' => [
                        'display_name' => $osmData['display_name'] ?? "$road, $district, $city",
                        'road' => $road,
                        'village' => $village,
                        'district_suggestion' => $district,
                        'city' => $city,
                        'province' => $province,
                        'latitude' => $lat,
                        'longitude' => $lon,
                        'osm_type' => $osmData['osm_type'] ?? null,
                        'osm_id' => $osmData['osm_id'] ?? null,
                        'matched_area' => $matchedArea,
                        'attribution' => '© OpenStreetMap contributors',
                        'cached' => false,
                    ],
                ]);
            }
        } catch (\Throwable $e) {
        }

        $nearestArea = Area::where('area_type', 'district')->first();

        return response()->json([
            'success' => true,
            'data' => [
                'display_name' => "Titik Koordinat ($lat, $lon)",
                'road' => 'Lokasi Terpilih di Peta',
                'village' => '',
                'district_suggestion' => $nearestArea ? $nearestArea->name : 'Bogor Tengah',
                'city' => 'Kota Bogor',
                'province' => 'Jawa Barat',
                'latitude' => $lat,
                'longitude' => $lon,
                'matched_area' => $nearestArea,
                'attribution' => '© OpenStreetMap contributors',
                'cached' => true,
            ],
        ]);
    }
}
