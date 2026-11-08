<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Area;
use App\Models\ProviderProfile;
use App\Models\Review;
use App\Models\Service;
use App\Models\ServiceCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function home(): JsonResponse
    {
        $categories = ServiceCategory::where('is_active', true)
            ->withCount(['services' => function ($query) {
                $query->where('listing_status', 'published');
            }])
            ->get();

        $areas = Area::where('area_type', 'district')
            ->where('is_active', true)
            ->get();

        $featuredServices = Service::where('listing_status', 'published')
            ->with(['provider.baseArea', 'provider.serviceAreas', 'category'])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->latest('id')
            ->limit(6)
            ->get()
            ->map(function ($service) {
                return $this->formatServiceCard($service);
            });

        return response()->json([
            'success' => true,
            'data' => [
                'categories' => $categories,
                'areas' => $areas,
                'featured_services' => $featuredServices,
            ],
        ]);
    }

    public function categories(): JsonResponse
    {
        $categories = ServiceCategory::where('is_active', true)->get();

        return response()->json([
            'success' => true,
            'data' => $categories,
        ]);
    }

    public function areas(Request $request): JsonResponse
    {
        $query = Area::where('is_active', true);

        if ($request->filled('parent_id')) {
            $query->where('parent_id', $request->query('parent_id'));
        }

        if ($request->filled('area_type')) {
            $query->where('area_type', $request->query('area_type'));
        }

        $areas = $query->get();

        return response()->json([
            'success' => true,
            'data' => $areas,
        ]);
    }

    public function services(Request $request): JsonResponse
    {
        $query = Service::where('listing_status', 'published')
            ->with(['provider.baseArea', 'provider.serviceAreas', 'category'])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews');

        if ($request->filled('q')) {
            $search = '%' . trim($request->query('q')) . '%';
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', $search)
                    ->orWhere('description', 'like', $search);
            });
        }

        if ($request->filled('category_id') && $request->query('category_id') !== 'all') {
            $query->where('category_id', $request->query('category_id'));
        }

        if ($request->filled('mode') && $request->query('mode') !== 'all') {
            $query->where('service_mode', $request->query('mode'));
        }

        if ($request->filled('area_id')) {
            $areaId = $request->query('area_id');
            $query->whereHas('provider.serviceAreas', function ($q) use ($areaId) {
                $q->where('areas.id', $areaId);
            });
        }

        if ($request->filled('min_price')) {
            $query->where('base_price', '>=', (float) $request->query('min_price'));
        }

        if ($request->filled('max_price')) {
            $query->where('base_price', '<=', (float) $request->query('max_price'));
        }

        $sort = $request->query('sort', 'newest');
        if ($sort === 'lowest_price') {
            $query->orderBy('base_price', 'asc');
        } elseif ($sort === 'highest_price') {
            $query->orderBy('base_price', 'desc');
        } elseif ($sort === 'rating') {
            $query->orderByDesc('reviews_avg_rating');
        } else {
            $query->orderBy('id', 'desc');
        }

        $services = $query->paginate(12);

        $services->getCollection()->transform(function ($service) {
            return $this->formatServiceCard($service);
        });

        return response()->json([
            'success' => true,
            'data' => $services,
        ]);
    }

    public function serviceDetail($id): JsonResponse
    {
        $service = Service::with([
            'provider.baseArea',
            'provider.serviceAreas',
            'provider.weeklySchedules',
            'category',
            'media',
            'reviews.buyer',
        ])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->findOrFail($id);

        $completedOrdersCount = $service->bookings()->where('booking_status', 'completed')->count();

        $rating = round((float) ($service->reviews_avg_rating ?? 5.0), 1);
        $reviewCount = $service->reviews_count;

        $images = [
            1 => 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80',
            2 => 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
            3 => 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=800&q=80',
            4 => 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80',
            5 => 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80',
            6 => 'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=800&q=80',
        ];

        $data = [
            'id' => $service->id,
            'title' => $service->title,
            'slug' => $service->slug,
            'description' => $service->description,
            'service_mode' => $service->service_mode,
            'price_type' => $service->price_type,
            'base_price' => (float) $service->base_price,
            'starting_price' => (float) $service->base_price,
            'estimated_duration_minutes' => $service->estimated_duration_minutes,
            'warranty_days' => 30,
            'image_url' => $images[$service->id] ?? 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
            'rating' => $rating,
            'review_count' => $reviewCount,
            'completed_orders' => $completedOrdersCount,
            'category_id' => $service->category_id,
            'category_name' => $service->category ? $service->category->name : '',
            'coverage_districts' => $service->provider && $service->provider->serviceAreas ? $service->provider->serviceAreas->pluck('name')->toArray() : [],
            'category' => [
                'id' => $service->category->id,
                'name' => $service->category->name,
                'slug' => $service->category->slug,
            ],
            'provider' => [
                'id' => $service->provider->user_id,
                'user_id' => $service->provider->user_id,
                'display_name' => $service->provider->display_name,
                'bio' => $service->provider->bio,
                'experience_years' => $service->provider->experience_years,
                'is_available' => (bool) $service->provider->is_available,
                'phone_verified' => true,
                'base_area_name' => $service->provider->baseArea ? $service->provider->baseArea->name : 'Kota Bogor',
                'service_radius_km' => (float) $service->provider->service_radius_km,
                'approximate_latitude' => (float) $service->provider->approximate_latitude,
                'approximate_longitude' => (float) $service->provider->approximate_longitude,
                'workshop_address' => $service->provider->workshop_address,
                'workshop_latitude' => (float) $service->provider->workshop_latitude,
                'workshop_longitude' => (float) $service->provider->workshop_longitude,
                'rating' => $rating,
                'reviews_count' => $reviewCount,
                'badges' => ['Kontak Terverifikasi', 'Keahlian Terdaftar', 'Bergaransi Personal'],
                'schedules' => $service->provider->weeklySchedules->map(function ($s) {
                    return [
                        'weekday' => $s->weekday,
                        'start_time' => substr($s->start_time, 0, 5),
                        'end_time' => substr($s->end_time, 0, 5),
                        'is_active' => (bool) $s->is_active,
                    ];
                }),
            ],
            'media' => $service->media->map(function ($m) {
                return [
                    'id' => $m->id,
                    'file_path' => $m->file_path,
                    'media_type' => $m->media_type,
                    'caption' => $m->caption,
                ];
            }),
            'reviews' => $service->reviews->map(function ($r) {
                return [
                    'id' => $r->id,
                    'buyer_name' => $r->buyer ? $r->buyer->full_name : 'Pelanggan Terverifikasi',
                    'rating' => $r->rating,
                    'comment' => $r->comment,
                    'created_at' => $r->created_at ? $r->created_at->format('d M Y') : null,
                ];
            }),
        ];

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    public function providerDetail($id): JsonResponse
    {
        $provider = ProviderProfile::with([
            'baseArea',
            'serviceAreas',
            'weeklySchedules',
            'services' => function ($q) {
                $q->where('listing_status', 'published');
            },
            'reviews.buyer',
        ])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->findOrFail($id);

        $data = [
            'id' => $provider->user_id,
            'user_id' => $provider->user_id,
            'display_name' => $provider->display_name,
            'bio' => $provider->bio,
            'experience_years' => $provider->experience_years,
            'is_available' => (bool) $provider->is_available,
            'base_area_name' => $provider->baseArea ? $provider->baseArea->name : null,
            'service_radius_km' => (float) $provider->service_radius_km,
            'approximate_latitude' => (float) $provider->approximate_latitude,
            'approximate_longitude' => (float) $provider->approximate_longitude,
            'workshop_address' => $provider->workshop_address,
            'workshop_latitude' => (float) $provider->workshop_latitude,
            'workshop_longitude' => (float) $provider->workshop_longitude,
            'rating' => round((float) ($provider->reviews_avg_rating ?? 5.0), 1),
            'review_count' => $provider->reviews_count,
            'reviews_count' => $provider->reviews_count,
            'service_areas' => $provider->serviceAreas->map(function ($a) {
                return [
                    'id' => $a->id,
                    'name' => $a->name,
                    'center_latitude' => (float) $a->center_latitude,
                    'center_longitude' => (float) $a->center_longitude,
                ];
            }),
            'coverage_districts' => $provider->serviceAreas->pluck('name')->toArray(),
            'schedules' => $provider->weeklySchedules->map(function ($s) {
                return [
                    'weekday' => $s->weekday,
                    'start_time' => substr($s->start_time, 0, 5),
                    'end_time' => substr($s->end_time, 0, 5),
                    'is_active' => (bool) $s->is_active,
                ];
            }),
            'services' => $provider->services->map(function ($s) {
                return [
                    'id' => $s->id,
                    'title' => $s->title,
                    'service_mode' => $s->service_mode,
                    'base_price' => (float) $s->base_price,
                    'starting_price' => (float) $s->base_price,
                    'price_type' => $s->price_type,
                ];
            }),
            'reviews' => $provider->reviews->map(function ($r) {
                return [
                    'id' => $r->id,
                    'buyer_name' => $r->buyer ? $r->buyer->full_name : 'Pelanggan Terverifikasi',
                    'rating' => $r->rating,
                    'comment' => $r->comment,
                    'created_at' => $r->created_at ? $r->created_at->format('d M Y') : null,
                ];
            }),
        ];

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    private function formatServiceCard($service): array
    {
        $images = [
            1 => 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80',
            2 => 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
            3 => 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=800&q=80',
            4 => 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80',
            5 => 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80',
            6 => 'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=800&q=80',
        ];

        $rating = round((float) ($service->reviews_avg_rating ?? 5.0), 1);
        $reviewCount = $service->reviews_count;

        return [
            'id' => $service->id,
            'title' => $service->title,
            'slug' => $service->slug,
            'service_mode' => $service->service_mode,
            'price_type' => $service->price_type,
            'base_price' => (float) $service->base_price,
            'starting_price' => (float) $service->base_price,
            'estimated_duration_minutes' => $service->estimated_duration_minutes,
            'category_id' => $service->category_id,
            'category_name' => $service->category ? $service->category->name : '',
            'image_url' => $images[$service->id] ?? 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
            'provider' => [
                'id' => $service->provider ? $service->provider->user_id : null,
                'display_name' => $service->provider ? $service->provider->display_name : '',
                'base_area_name' => $service->provider && $service->provider->baseArea ? $service->provider->baseArea->name : '',
                'is_available' => $service->provider ? (bool) $service->provider->is_available : false,
                'phone_verified' => true,
                'rating' => $rating,
                'reviews_count' => $reviewCount,
            ],
            'coverage_districts' => $service->provider && $service->provider->serviceAreas ? $service->provider->serviceAreas->pluck('name')->toArray() : [],
        ];
    }
}
