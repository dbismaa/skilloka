<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parent_id')->nullable()->constrained('service_categories')->restrictOnDelete();
            $table->string('name', 100);
            $table->string('slug', 120)->unique();
            $table->string('risk_level', 15)->default('normal');
            $table->boolean('is_active')->default(true);
        });

        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('provider_id');
            $table->foreignId('category_id')->constrained('service_categories')->restrictOnDelete();
            $table->string('title', 160);
            $table->string('slug', 190);
            $table->text('description');
            $table->enum('service_mode', ['onsite', 'workshop', 'remote'])->default('onsite');
            $table->string('price_type', 20)->default('starting_from');
            $table->decimal('base_price', 14, 2)->default(0.00);
            $table->unsignedSmallInteger('estimated_duration_minutes')->nullable();
            $table->string('listing_status', 25)->default('draft');
            $table->dateTime('published_at')->nullable();
            $table->timestamps();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->unique(['provider_id', 'slug']);
            $table->index(['category_id', 'listing_status', 'service_mode', 'base_price']);
        });

        Schema::create('service_media', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->string('file_path', 255);
            $table->string('media_type', 20)->default('image');
            $table->string('caption', 200)->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->dateTime('uploaded_at')->useCurrent();
            $table->index(['service_id', 'sort_order']);
        });

        Schema::create('provider_portfolios', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('provider_id');
            $table->foreignId('service_id')->nullable()->constrained('services')->restrictOnDelete();
            $table->string('title', 160);
            $table->text('description')->nullable();
            $table->string('media_path', 255);
            $table->boolean('is_published')->default(false);
            $table->timestamps();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->index(['provider_id', 'is_published']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('provider_portfolios');
        Schema::dropIfExists('service_media');
        Schema::dropIfExists('services');
        Schema::dropIfExists('service_categories');
    }
};
