<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('provider_profiles', function (Blueprint $table) {
            $table->unsignedBigInteger('user_id')->primary();
            $table->string('display_name', 130);
            $table->text('bio')->nullable();
            $table->string('photo_path', 255)->nullable();
            $table->string('time_zone', 40)->default('Asia/Jakarta');
            $table->foreignId('base_area_id')->constrained('areas')->restrictOnDelete();
            $table->decimal('approximate_latitude', 10, 7)->nullable();
            $table->decimal('approximate_longitude', 10, 7)->nullable();
            $table->decimal('service_radius_km', 5, 2)->default(10.00);
            $table->text('workshop_address')->nullable();
            $table->decimal('workshop_latitude', 10, 7)->nullable();
            $table->decimal('workshop_longitude', 10, 7)->nullable();
            $table->unsignedTinyInteger('experience_years')->nullable();
            $table->string('onboarding_status', 20)->default('draft');
            $table->boolean('is_available')->default(false);
            $table->dateTime('approved_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->foreign('user_id')->references('id')->on('users')->restrictOnDelete();
            $table->index(['base_area_id', 'onboarding_status', 'is_available']);
        });

        Schema::create('provider_service_areas', function (Blueprint $table) {
            $table->unsignedBigInteger('provider_id');
            $table->foreignId('area_id')->constrained('areas')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();
            $table->primary(['provider_id', 'area_id']);
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->cascadeOnDelete();
            $table->index('area_id');
        });

        Schema::create('provider_verifications', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('provider_id');
            $table->string('verification_type', 25);
            $table->string('verification_status', 20)->default('pending');
            $table->string('evidence_private_path', 255)->nullable();
            $table->dateTime('requested_at')->useCurrent();
            $table->dateTime('reviewed_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('expires_at')->nullable();
            $table->text('reviewer_notes')->nullable();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->index(['provider_id', 'verification_type', 'requested_at']);
        });

        Schema::create('provider_weekly_schedules', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('provider_id');
            $table->unsignedTinyInteger('weekday');
            $table->time('start_time');
            $table->time('end_time');
            $table->boolean('is_active')->default(true);
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->cascadeOnDelete();
            $table->unique(['provider_id', 'weekday', 'start_time', 'end_time']);
        });

        Schema::create('provider_unavailabilities', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('provider_id');
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            $table->string('reason', 180)->nullable();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->cascadeOnDelete();
            $table->index(['provider_id', 'starts_at', 'ends_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('provider_unavailabilities');
        Schema::dropIfExists('provider_weekly_schedules');
        Schema::dropIfExists('provider_verifications');
        Schema::dropIfExists('provider_service_areas');
        Schema::dropIfExists('provider_profiles');
    }
};
