<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->unique()->constrained('bookings')->restrictOnDelete();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->foreignId('buyer_id')->constrained('users')->restrictOnDelete();
            $table->unsignedBigInteger('provider_id');
            $table->unsignedTinyInteger('rating');
            $table->text('comment')->nullable();
            $table->string('review_status', 20)->default('published');
            $table->dateTime('created_at')->useCurrent();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->index(['provider_id', 'review_status', 'created_at']);
        });

        Schema::create('disputes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->unique()->constrained('bookings')->restrictOnDelete();
            $table->foreignId('opened_by')->constrained('users')->restrictOnDelete();
            $table->string('dispute_category', 40);
            $table->text('description');
            $table->string('dispute_status', 25)->default('open');
            $table->string('booking_status_before', 30);
            $table->foreignId('admin_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('resolution_note')->nullable();
            $table->dateTime('opened_at')->useCurrent();
            $table->dateTime('resolved_at')->nullable();
            $table->index(['dispute_status', 'opened_at']);
        });

        Schema::create('dispute_media', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dispute_id')->constrained('disputes')->restrictOnDelete();
            $table->foreignId('uploaded_by')->constrained('users')->restrictOnDelete();
            $table->string('file_private_path', 255);
            $table->string('caption', 250)->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->index('dispute_id');
        });

        Schema::create('service_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->foreignId('reporter_id')->constrained('users')->restrictOnDelete();
            $table->string('report_reason', 60);
            $table->text('details')->nullable();
            $table->string('report_status', 20)->default('open');
            $table->foreignId('moderator_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('resolution_note')->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('resolved_at')->nullable();
            $table->index(['report_status', 'created_at']);
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('event_type', 60);
            $table->string('title', 170);
            $table->text('message');
            $table->string('related_type', 40)->nullable();
            $table->unsignedBigInteger('related_id')->nullable();
            $table->dateTime('read_at')->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->index(['user_id', 'read_at', 'created_at']);
        });

        Schema::create('favorite_services', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->dateTime('created_at')->useCurrent();
            $table->primary(['user_id', 'service_id']);
        });

        Schema::create('admin_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_id')->constrained('users')->restrictOnDelete();
            $table->string('action', 100);
            $table->string('entity_type', 50);
            $table->unsignedBigInteger('entity_id');
            $table->json('before_data')->nullable();
            $table->json('after_data')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->index(['entity_type', 'entity_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_audit_logs');
        Schema::dropIfExists('favorite_services');
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('service_reports');
        Schema::dropIfExists('dispute_media');
        Schema::dropIfExists('disputes');
        Schema::dropIfExists('reviews');
    }
};
