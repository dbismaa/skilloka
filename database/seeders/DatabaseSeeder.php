<?php

namespace Database\Seeders;

use App\Models\Area;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\BookingStatusLog;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Offer;
use App\Models\OfferItem;
use App\Models\ProviderProfile;
use App\Models\ProviderWeeklySchedule;
use App\Models\Review;
use App\Models\Role;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Models\ServiceInquiry;
use App\Models\User;
use App\Models\UserAddress;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $roleBuyer = Role::create([
            'id' => 1,
            'code' => 'buyer',
            'display_name' => 'Pencari Jasa',
        ]);

        $roleProvider = Role::create([
            'id' => 2,
            'code' => 'provider',
            'display_name' => 'Penyedia Jasa',
        ]);

        $roleAdmin = Role::create([
            'id' => 3,
            'code' => 'admin',
            'display_name' => 'Administrator',
        ]);

        $provJatim = Area::create([
            'id' => 1,
            'parent_id' => null,
            'area_type' => 'province',
            'area_code' => '35',
            'name' => 'Jawa Timur',
            'center_latitude' => -7.5360639,
            'center_longitude' => 112.2384017,
            'is_active' => true,
        ]);

        $provJabar = Area::create([
            'id' => 2,
            'parent_id' => null,
            'area_type' => 'province',
            'area_code' => '32',
            'name' => 'Jawa Barat',
            'center_latitude' => -6.9174639,
            'center_longitude' => 107.6191228,
            'is_active' => true,
        ]);

        $cityMalang = Area::create([
            'id' => 10,
            'parent_id' => $provJatim->id,
            'area_type' => 'city',
            'area_code' => '3573',
            'name' => 'Kota Malang',
            'center_latitude' => -7.9826,
            'center_longitude' => 112.6308,
            'is_active' => true,
        ]);

        $cityBogor = Area::create([
            'id' => 20,
            'parent_id' => $provJabar->id,
            'area_type' => 'city',
            'area_code' => '3271',
            'name' => 'Kota Bogor',
            'center_latitude' => -6.5971,
            'center_longitude' => 106.7972,
            'is_active' => true,
        ]);

        $distKlojen = Area::create([
            'id' => 101,
            'parent_id' => $cityMalang->id,
            'area_type' => 'district',
            'area_code' => '357301',
            'name' => 'Klojen',
            'center_latitude' => -7.9778,
            'center_longitude' => 112.6288,
            'is_active' => true,
        ]);

        $distLowokwaru = Area::create([
            'id' => 102,
            'parent_id' => $cityMalang->id,
            'area_type' => 'district',
            'area_code' => '357305',
            'name' => 'Lowokwaru',
            'center_latitude' => -7.9439,
            'center_longitude' => 112.6146,
            'is_active' => true,
        ]);

        $distBlimbing = Area::create([
            'id' => 103,
            'parent_id' => $cityMalang->id,
            'area_type' => 'district',
            'area_code' => '357302',
            'name' => 'Blimbing',
            'center_latitude' => -7.9392,
            'center_longitude' => 112.6450,
            'is_active' => true,
        ]);

        $distSukun = Area::create([
            'id' => 104,
            'parent_id' => $cityMalang->id,
            'area_type' => 'district',
            'area_code' => '357304',
            'name' => 'Sukun',
            'center_latitude' => -8.0069,
            'center_longitude' => 112.6133,
            'is_active' => true,
        ]);

        $distKedungkandang = Area::create([
            'id' => 105,
            'parent_id' => $cityMalang->id,
            'area_type' => 'district',
            'area_code' => '357303',
            'name' => 'Kedungkandang',
            'center_latitude' => -7.9944,
            'center_longitude' => 112.6599,
            'is_active' => true,
        ]);

        $distBogorTengah = Area::create([
            'id' => 201,
            'parent_id' => $cityBogor->id,
            'area_type' => 'district',
            'area_code' => '327101',
            'name' => 'Bogor Tengah',
            'center_latitude' => -6.5971,
            'center_longitude' => 106.7972,
            'is_active' => true,
        ]);

        $distBogorTimur = Area::create([
            'id' => 202,
            'parent_id' => $cityBogor->id,
            'area_type' => 'district',
            'area_code' => '327103',
            'name' => 'Bogor Timur',
            'center_latitude' => -6.6111,
            'center_longitude' => 106.8222,
            'is_active' => true,
        ]);

        $distBogorSelatan = Area::create([
            'id' => 203,
            'parent_id' => $cityBogor->id,
            'area_type' => 'district',
            'area_code' => '327102',
            'name' => 'Bogor Selatan',
            'center_latitude' => -6.6322,
            'center_longitude' => 106.8058,
            'is_active' => true,
        ]);

        $distBogorUtara = Area::create([
            'id' => 204,
            'parent_id' => $cityBogor->id,
            'area_type' => 'district',
            'area_code' => '327105',
            'name' => 'Bogor Utara',
            'center_latitude' => -6.5658,
            'center_longitude' => 106.8097,
            'is_active' => true,
        ]);

        $distBogorBarat = Area::create([
            'id' => 205,
            'parent_id' => $cityBogor->id,
            'area_type' => 'district',
            'area_code' => '327104',
            'name' => 'Bogor Barat',
            'center_latitude' => -6.5828,
            'center_longitude' => 106.7644,
            'is_active' => true,
        ]);

        $distTanahSareal = Area::create([
            'id' => 206,
            'parent_id' => $cityBogor->id,
            'area_type' => 'district',
            'area_code' => '327106',
            'name' => 'Tanah Sareal',
            'center_latitude' => -6.5594,
            'center_longitude' => 106.7869,
            'is_active' => true,
        ]);

        $catElektronik = ServiceCategory::create([
            'id' => 1,
            'name' => 'Elektronik Rumah Tangga',
            'slug' => 'elektronik-rumah-tangga',
            'risk_level' => 'normal',
            'is_active' => true,
        ]);

        $catJahit = ServiceCategory::create([
            'id' => 2,
            'name' => 'Jahit dan Permak',
            'slug' => 'jahit-dan-permak',
            'risk_level' => 'normal',
            'is_active' => true,
        ]);

        $catKebersihan = ServiceCategory::create([
            'id' => 3,
            'name' => 'Kebersihan Rumah',
            'slug' => 'kebersihan-rumah',
            'risk_level' => 'normal',
            'is_active' => true,
        ]);

        $catPerbaikan = ServiceCategory::create([
            'id' => 4,
            'name' => 'Perbaikan Rumah',
            'slug' => 'perbaikan-rumah',
            'risk_level' => 'elevated',
            'is_active' => true,
        ]);

        $catDigital = ServiceCategory::create([
            'id' => 5,
            'name' => 'Jasa Digital',
            'slug' => 'jasa-digital',
            'risk_level' => 'normal',
            'is_active' => true,
        ]);

        $buyerUser = User::create([
            'id' => 1,
            'full_name' => 'Ahmad Fauzi',
            'email' => 'ahmad.fauzi@example.com',
            'phone' => '081234567890',
            'password' => Hash::make('password'),
            'account_status' => 'active',
            'phone_verified_at' => Carbon::now(),
        ]);
        $buyerUser->roles()->attach($roleBuyer->id);

        $buyerAddress = UserAddress::create([
            'id' => 1,
            'user_id' => $buyerUser->id,
            'area_id' => $distBogorTimur->id,
            'label' => 'Rumah Utama',
            'recipient_name' => 'Ahmad Fauzi',
            'recipient_phone' => '081234567890',
            'full_address' => 'Jl. Pajajaran No. 42, RT 02 / RW 05, Baranangsiang, Bogor Timur',
            'access_notes' => 'Dekat Masjid Al-Barakah, pagar hitam',
            'latitude' => -6.6015000,
            'longitude' => 106.8052000,
            'is_default' => true,
        ]);

        $providerJoko = User::create([
            'id' => 2,
            'full_name' => 'Joko Prasetyo',
            'email' => 'joko.prasetyo@example.com',
            'phone' => '081298765432',
            'password' => Hash::make('password'),
            'account_status' => 'active',
            'phone_verified_at' => Carbon::now(),
        ]);
        $providerJoko->roles()->attach($roleProvider->id);

        $profileJoko = ProviderProfile::create([
            'user_id' => $providerJoko->id,
            'display_name' => 'Bengkel Servis Dinamo & Elektronik Pak Joko',
            'bio' => 'Berpengalaman lebih dari 12 tahun menangani servis mesin cuci front/top loading, kulkas inverter, pompa air, dan dinamo industri rumahan. Pengerjaan rapi, bergaransi personal 30 hari.',
            'time_zone' => 'Asia/Jakarta',
            'base_area_id' => $distBogorTengah->id,
            'approximate_latitude' => -6.6050000,
            'approximate_longitude' => 106.8020000,
            'service_radius_km' => 15.00,
            'workshop_address' => 'Jl. Suryakencana No. 128, Bogor Tengah',
            'workshop_latitude' => -6.6052000,
            'workshop_longitude' => 106.8021000,
            'experience_years' => 12,
            'onboarding_status' => 'approved',
            'is_available' => true,
            'approved_at' => Carbon::now(),
        ]);

        $profileJoko->serviceAreas()->attach([
            $distBogorTengah->id,
            $distBogorTimur->id,
            $distBogorSelatan->id,
            $distBogorUtara->id,
            $distBogorBarat->id,
            $distTanahSareal->id,
            $distKlojen->id,
            $distLowokwaru->id,
        ]);

        for ($day = 1; $day <= 6; $day++) {
            ProviderWeeklySchedule::create([
                'provider_id' => $providerJoko->id,
                'weekday' => $day,
                'start_time' => '08:00:00',
                'end_time' => '17:00:00',
                'is_active' => true,
            ]);
        }

        $service1 = Service::create([
            'id' => 1,
            'provider_id' => $providerJoko->id,
            'category_id' => $catElektronik->id,
            'title' => 'Servis Mesin Cuci 1 & 2 Tabung Panggilan',
            'slug' => 'servis-mesin-cuci-panggilan',
            'description' => 'Pemeriksaan tuntas kerusakan mesin cuci berisik, error kode, air mampet, atau tidak berputar. Teknisi datang dengan suku cadang siap pasang dan garansi pengerjaan 30 hari.',
            'service_mode' => 'onsite',
            'price_type' => 'starting_from',
            'base_price' => 120000,
            'estimated_duration_minutes' => 90,
            'listing_status' => 'published',
            'published_at' => Carbon::now(),
        ]);

        $service2 = Service::create([
            'id' => 2,
            'provider_id' => $providerJoko->id,
            'category_id' => $catElektronik->id,
            'title' => 'Perbaikan Kulkas & Freezer Tidak Dingin',
            'slug' => 'perbaikan-kulkas-freezer',
            'description' => 'Pengecekan kompresor, kebocoran pipa freon, kerusakan thermostat, serta pembersihan kipas evaporator kulkas 1 pintu, 2 pintu, dan inverter.',
            'service_mode' => 'onsite',
            'price_type' => 'starting_from',
            'base_price' => 150000,
            'estimated_duration_minutes' => 120,
            'listing_status' => 'published',
            'published_at' => Carbon::now(),
        ]);

        $providerSiti = User::create([
            'id' => 3,
            'full_name' => 'Siti Aminah',
            'email' => 'siti.aminah@example.com',
            'phone' => '081345678901',
            'password' => Hash::make('password'),
            'account_status' => 'active',
            'phone_verified_at' => Carbon::now(),
        ]);
        $providerSiti->roles()->attach($roleProvider->id);

        $profileSiti = ProviderProfile::create([
            'user_id' => $providerSiti->id,
            'display_name' => 'Rumah Jahit & Permak Bu Siti',
            'bio' => 'Menerima permak jeans rapi dengan jahitan sambung original, ganti resleting YKK, potong gamis, dan pembuatan kebaya modern presisi.',
            'time_zone' => 'Asia/Jakarta',
            'base_area_id' => $distBogorTimur->id,
            'approximate_latitude' => -6.6130000,
            'approximate_longitude' => 106.8150000,
            'service_radius_km' => 10.00,
            'workshop_address' => 'Jl. Sukasari III No. 14, Bogor Timur',
            'workshop_latitude' => -6.6134000,
            'workshop_longitude' => 106.8152000,
            'experience_years' => 8,
            'onboarding_status' => 'approved',
            'is_available' => true,
            'approved_at' => Carbon::now(),
        ]);

        $profileSiti->serviceAreas()->attach([
            $distBogorTengah->id,
            $distBogorTimur->id,
            $distBogorSelatan->id,
        ]);

        for ($day = 1; $day <= 5; $day++) {
            ProviderWeeklySchedule::create([
                'provider_id' => $providerSiti->id,
                'weekday' => $day,
                'start_time' => '09:00:00',
                'end_time' => '17:00:00',
                'is_active' => true,
            ]);
        }

        $service3 = Service::create([
            'id' => 3,
            'provider_id' => $providerSiti->id,
            'category_id' => $catJahit->id,
            'title' => 'Permak Celana Jeans & Potong Rapi',
            'slug' => 'permak-celana-jeans',
            'description' => 'Potong celana jeans dengan metode original lipat balik benang pabrik, penyesuaian lingkar pinggang, serta ganti resleting berkualitas tinggi.',
            'service_mode' => 'workshop',
            'price_type' => 'fixed',
            'base_price' => 35000,
            'estimated_duration_minutes' => 60,
            'listing_status' => 'published',
            'published_at' => Carbon::now(),
        ]);

        $providerBambang = User::create([
            'id' => 4,
            'full_name' => 'Bambang Hermawan',
            'email' => 'bambang.ac@example.com',
            'phone' => '081388990011',
            'password' => Hash::make('password'),
            'account_status' => 'active',
            'phone_verified_at' => Carbon::now(),
        ]);
        $providerBambang->roles()->attach($roleProvider->id);

        $profileBambang = ProviderProfile::create([
            'user_id' => $providerBambang->id,
            'display_name' => 'Berkah Teknik AC & Pendingin',
            'bio' => 'Spesialis cuci AC split berkala, pengecekan freon R32 / R410a, perbaikan kebocoran air indoor, dan instalasi pipa baru.',
            'time_zone' => 'Asia/Jakarta',
            'base_area_id' => $distBogorUtara->id,
            'approximate_latitude' => -6.5658000,
            'approximate_longitude' => 106.8097000,
            'service_radius_km' => 15.00,
            'experience_years' => 6,
            'onboarding_status' => 'approved',
            'is_available' => true,
            'approved_at' => Carbon::now(),
        ]);

        $profileBambang->serviceAreas()->attach([
            $distBogorTengah->id,
            $distBogorTimur->id,
            $distBogorUtara->id,
            $distBogorBarat->id,
            $distTanahSareal->id,
        ]);

        for ($day = 1; $day <= 6; $day++) {
            ProviderWeeklySchedule::create([
                'provider_id' => $providerBambang->id,
                'weekday' => $day,
                'start_time' => '08:30:00',
                'end_time' => '17:30:00',
                'is_active' => true,
            ]);
        }

        $service4 = Service::create([
            'id' => 4,
            'provider_id' => $providerBambang->id,
            'category_id' => $catElektronik->id,
            'title' => 'Cuci AC & Servis Rutin 0.5 - 2 PK',
            'slug' => 'cuci-ac-servis-rutin',
            'description' => 'Pembersihan evaporator, filter udara, blower indoor, talang kondensasi, serta kondensor outdoor menggunakan steam bertekanan tinggi.',
            'service_mode' => 'onsite',
            'price_type' => 'fixed',
            'base_price' => 85000,
            'estimated_duration_minutes' => 60,
            'listing_status' => 'published',
            'published_at' => Carbon::now(),
        ]);

        $providerDewi = User::create([
            'id' => 5,
            'full_name' => 'Dewi Lestari',
            'email' => 'dewi.clean@example.com',
            'phone' => '081377889922',
            'password' => Hash::make('password'),
            'account_status' => 'active',
            'phone_verified_at' => Carbon::now(),
        ]);
        $providerDewi->roles()->attach($roleProvider->id);

        $profileDewi = ProviderProfile::create([
            'user_id' => $providerDewi->id,
            'display_name' => 'Klin Bersih Rumah & Kamar Mandi',
            'bio' => 'Spesialis pembersihan mendalam kerak keramik, sanitasi toilet, cuci toren air, dan pembersihan rumah sebelum dihuni.',
            'time_zone' => 'Asia/Jakarta',
            'base_area_id' => $distBogorBarat->id,
            'approximate_latitude' => -6.5828000,
            'approximate_longitude' => 106.7644000,
            'service_radius_km' => 12.00,
            'experience_years' => 5,
            'onboarding_status' => 'approved',
            'is_available' => true,
            'approved_at' => Carbon::now(),
        ]);

        $profileDewi->serviceAreas()->attach([
            $distBogorTengah->id,
            $distBogorTimur->id,
            $distBogorBarat->id,
            $distTanahSareal->id,
        ]);

        $service5 = Service::create([
            'id' => 5,
            'provider_id' => $providerDewi->id,
            'category_id' => $catKebersihan->id,
            'title' => 'Deep Cleaning Kamar Mandi Berkerak',
            'slug' => 'deep-cleaning-kamar-mandi',
            'description' => 'Pembersihan kerak membandel pada lantai keramik, kloset duduk/jongkok, wastafel, dan dinding tanpa merusak lapisan nat porselen.',
            'service_mode' => 'onsite',
            'price_type' => 'starting_from',
            'base_price' => 180000,
            'estimated_duration_minutes' => 150,
            'listing_status' => 'published',
            'published_at' => Carbon::now(),
        ]);

        $providerWardi = User::create([
            'id' => 6,
            'full_name' => 'Suwardi',
            'email' => 'wardi.tukang@example.com',
            'phone' => '081266554433',
            'password' => Hash::make('password'),
            'account_status' => 'active',
            'phone_verified_at' => Carbon::now(),
        ]);
        $providerWardi->roles()->attach($roleProvider->id);

        $profileWardi = ProviderProfile::create([
            'user_id' => $providerWardi->id,
            'display_name' => 'Pak Wardi Tukang Bangunan & Renovasi',
            'bio' => 'Tukang berpengalaman untuk perbaikan atap genteng bocor, waterproofing talang seng, pasang keramik dinding/lantai, dan partisi gypsum.',
            'time_zone' => 'Asia/Jakarta',
            'base_area_id' => $distBogorSelatan->id,
            'approximate_latitude' => -6.6322000,
            'approximate_longitude' => 106.8058000,
            'service_radius_km' => 15.00,
            'experience_years' => 15,
            'onboarding_status' => 'approved',
            'is_available' => true,
            'approved_at' => Carbon::now(),
        ]);

        $profileWardi->serviceAreas()->attach([
            $distBogorTengah->id,
            $distBogorTimur->id,
            $distBogorSelatan->id,
            $distBogorUtara->id,
            $distBogorBarat->id,
            $distTanahSareal->id,
        ]);

        $service6 = Service::create([
            'id' => 6,
            'provider_id' => $providerWardi->id,
            'category_id' => $catPerbaikan->id,
            'title' => 'Perbaikan Atap Bocor & Talang Air Seng',
            'slug' => 'perbaikan-atap-bocor',
            'description' => 'Pemeriksaan titik rembes atap, perapian genteng bergeser, penambalan serat fiber waterproofing, serta penggantian talang seng karatan.',
            'service_mode' => 'onsite',
            'price_type' => 'starting_from',
            'base_price' => 250000,
            'estimated_duration_minutes' => 180,
            'listing_status' => 'published',
            'published_at' => Carbon::now(),
        ]);

        $adminUser = User::create([
            'id' => 7,
            'full_name' => 'Administrator Skilloka',
            'email' => 'admin@skilloka.test',
            'phone' => '081100110011',
            'password' => Hash::make('password'),
            'account_status' => 'active',
            'phone_verified_at' => Carbon::now(),
        ]);
        $adminUser->roles()->attach($roleAdmin->id);

        $conv1 = Conversation::create([
            'id' => 1,
            'service_id' => $service1->id,
            'buyer_id' => $buyerUser->id,
            'provider_id' => $providerJoko->id,
            'conversation_status' => 'active',
            'last_message_at' => Carbon::now()->subHours(2),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'sender_id' => $buyerUser->id,
            'message_type' => 'text',
            'body' => 'Selamat siang Pak Joko, mesin cuci Samsung saya tabung pengeringnya berisik dan berdengung kencang, apakah bisa dicek besok lusa?',
            'created_at' => Carbon::now()->subHours(3),
        ]);

        Message::create([
            'conversation_id' => $conv1->id,
            'sender_id' => $providerJoko->id,
            'message_type' => 'text',
            'body' => 'Siang Pak Fauzi. Bisa sekali, saya siapkan penawaran resminya via sistem ya.',
            'created_at' => Carbon::now()->subHours(2),
        ]);

        $inquiry1 = ServiceInquiry::create([
            'id' => 1,
            'service_id' => $service1->id,
            'buyer_id' => $buyerUser->id,
            'provider_id' => $providerJoko->id,
            'conversation_id' => $conv1->id,
            'address_id' => $buyerAddress->id,
            'brief' => 'Mesin cuci Samsung 1 tabung bagian pengering bergetar kencang dan bersuara besi bergesekan saat spin. Lokasi di Baranangsiang.',
            'desired_start_at' => Carbon::tomorrow()->setHour(9)->setMinute(0),
            'desired_end_at' => Carbon::tomorrow()->setHour(12)->setMinute(0),
            'inquiry_status' => 'accepted',
        ]);

        $offer1 = Offer::create([
            'id' => 1,
            'inquiry_id' => $inquiry1->id,
            'provider_id' => $providerJoko->id,
            'version_no' => 1,
            'scope_description' => 'Bongkar tabung mesin cuci, pengecekan bearing pengering, balancing damper spring drum, dan pelumasan as girboks utama.',
            'planned_start_at' => Carbon::tomorrow()->setHour(9)->setMinute(30),
            'planned_end_at' => Carbon::tomorrow()->setHour(11)->setMinute(30),
            'subtotal_amount' => 140000,
            'total_amount' => 165000,
            'valid_until' => Carbon::now()->addDays(3),
            'offer_status' => 'accepted',
            'sent_at' => Carbon::now()->subHours(2),
            'responded_at' => Carbon::now()->subHour(),
        ]);

        $offerItem1 = OfferItem::create([
            'id' => 1,
            'offer_id' => $offer1->id,
            'item_type' => 'service',
            'label' => 'Jasa Bongkar & Balancing Drum Pengering',
            'quantity' => 1,
            'unit_price' => 140000,
            'line_total' => 140000,
        ]);

        $offerItem2 = OfferItem::create([
            'id' => 2,
            'offer_id' => $offer1->id,
            'item_type' => 'transport',
            'label' => 'Biaya Transport Teknisi Kunjungan',
            'quantity' => 1,
            'unit_price' => 25000,
            'line_total' => 25000,
        ]);

        $booking1 = Booking::create([
            'id' => 1,
            'booking_code' => 'SKL-202611-0001',
            'inquiry_id' => $inquiry1->id,
            'accepted_offer_id' => $offer1->id,
            'service_id' => $service1->id,
            'buyer_id' => $buyerUser->id,
            'provider_id' => $providerJoko->id,
            'service_mode_snapshot' => 'onsite',
            'address_id' => $buyerAddress->id,
            'scope_snapshot' => $offer1->scope_description,
            'service_title_snapshot' => $service1->title,
            'provider_name_snapshot' => $profileJoko->display_name,
            'address_snapshot' => $buyerAddress->full_address,
            'destination_latitude' => $buyerAddress->latitude,
            'destination_longitude' => $buyerAddress->longitude,
            'time_zone' => 'Asia/Jakarta',
            'scheduled_start_at' => $offer1->planned_start_at,
            'scheduled_end_at' => $offer1->planned_end_at,
            'agreed_amount' => $offer1->total_amount,
            'current_amount' => $offer1->total_amount,
            'payment_arrangement' => 'outside_platform',
            'booking_status' => 'confirmed',
        ]);

        BookingItem::create([
            'id' => 1,
            'booking_id' => $booking1->id,
            'offer_item_id' => $offerItem1->id,
            'item_type' => $offerItem1->item_type,
            'label' => $offerItem1->label,
            'quantity' => $offerItem1->quantity,
            'unit_price' => $offerItem1->unit_price,
            'line_total' => $offerItem1->line_total,
        ]);

        BookingItem::create([
            'id' => 2,
            'booking_id' => $booking1->id,
            'offer_item_id' => $offerItem2->id,
            'item_type' => $offerItem2->item_type,
            'label' => $offerItem2->label,
            'quantity' => $offerItem2->quantity,
            'unit_price' => $offerItem2->unit_price,
            'line_total' => $offerItem2->line_total,
        ]);

        BookingStatusLog::create([
            'id' => 1,
            'booking_id' => $booking1->id,
            'actor_id' => $buyerUser->id,
            'from_status' => null,
            'to_status' => 'confirmed',
            'note' => 'Penawaran disetujui pelanggan. Surat Perintah Kerja diterbitkan secara otomatis.',
            'created_at' => Carbon::now()->subHour(),
        ]);

        $conv2 = Conversation::create([
            'id' => 2,
            'service_id' => $service2->id,
            'buyer_id' => $buyerUser->id,
            'provider_id' => $providerJoko->id,
            'conversation_status' => 'active',
            'last_message_at' => Carbon::now()->subDays(5),
        ]);

        $inquiry2 = ServiceInquiry::create([
            'id' => 2,
            'service_id' => $service2->id,
            'buyer_id' => $buyerUser->id,
            'provider_id' => $providerJoko->id,
            'conversation_id' => $conv2->id,
            'address_id' => $buyerAddress->id,
            'brief' => 'Kulkas 2 pintu Sharp inverter bagian bawah tidak dingin, bagian atas normal.',
            'desired_start_at' => Carbon::now()->subDays(6)->setHour(10),
            'desired_end_at' => Carbon::now()->subDays(6)->setHour(12),
            'inquiry_status' => 'accepted',
        ]);

        $offer2 = Offer::create([
            'id' => 2,
            'inquiry_id' => $inquiry2->id,
            'provider_id' => $providerJoko->id,
            'version_no' => 1,
            'scope_description' => 'Pembersihan saluran defrost, penggantian bimetal sensor dingin kulkas 2 pintu, dan pengujian siklus kompresor.',
            'planned_start_at' => Carbon::now()->subDays(5)->setHour(10),
            'planned_end_at' => Carbon::now()->subDays(5)->setHour(12),
            'subtotal_amount' => 180000,
            'total_amount' => 250000,
            'valid_until' => Carbon::now()->subDays(3),
            'offer_status' => 'accepted',
            'sent_at' => Carbon::now()->subDays(5)->subHours(4),
            'responded_at' => Carbon::now()->subDays(5)->subHours(3),
        ]);

        $booking2 = Booking::create([
            'id' => 2,
            'booking_code' => 'SKL-202611-0002',
            'inquiry_id' => $inquiry2->id,
            'accepted_offer_id' => $offer2->id,
            'service_id' => $service2->id,
            'buyer_id' => $buyerUser->id,
            'provider_id' => $providerJoko->id,
            'service_mode_snapshot' => 'onsite',
            'address_id' => $buyerAddress->id,
            'scope_snapshot' => $offer2->scope_description,
            'service_title_snapshot' => $service2->title,
            'provider_name_snapshot' => $profileJoko->display_name,
            'address_snapshot' => $buyerAddress->full_address,
            'destination_latitude' => $buyerAddress->latitude,
            'destination_longitude' => $buyerAddress->longitude,
            'time_zone' => 'Asia/Jakarta',
            'scheduled_start_at' => $offer2->planned_start_at,
            'scheduled_end_at' => $offer2->planned_end_at,
            'agreed_amount' => $offer2->total_amount,
            'current_amount' => $offer2->total_amount,
            'payment_arrangement' => 'outside_platform',
            'booking_status' => 'completed',
            'completed_at' => Carbon::now()->subDays(5)->setHour(12)->setMinute(15),
        ]);

        BookingStatusLog::create([
            'booking_id' => $booking2->id,
            'actor_id' => $buyerUser->id,
            'from_status' => null,
            'to_status' => 'confirmed',
            'note' => 'Penawaran disetujui pelanggan.',
            'created_at' => Carbon::now()->subDays(5)->subHours(3),
        ]);

        BookingStatusLog::create([
            'booking_id' => $booking2->id,
            'actor_id' => $providerJoko->id,
            'from_status' => 'confirmed',
            'to_status' => 'in_progress',
            'note' => 'Teknisi tiba di lokasi dan memulai pengerjaan saluran defrost kulkas.',
            'created_at' => Carbon::now()->subDays(5)->setHour(10)->setMinute(5),
        ]);

        BookingStatusLog::create([
            'booking_id' => $booking2->id,
            'actor_id' => $providerJoko->id,
            'from_status' => 'in_progress',
            'to_status' => 'completed',
            'note' => 'Pengerjaan selesai dan telah dites dingin optimal bersama pelanggan.',
            'created_at' => Carbon::now()->subDays(5)->setHour(12)->setMinute(15),
        ]);

        Review::create([
            'id' => 1,
            'booking_id' => $booking2->id,
            'service_id' => $service2->id,
            'buyer_id' => $buyerUser->id,
            'provider_id' => $providerJoko->id,
            'rating' => 5,
            'comment' => 'Pak Joko datang tepat waktu, pengerjaan cepat dan sangat rapi. Kulkas kembali dingin sempurna dan garansi dijelaskan dengan sangat jelas. Sangat direkomendasikan!',
            'review_status' => 'published',
            'created_at' => Carbon::now()->subDays(5)->setHour(14),
        ]);
    }
}
