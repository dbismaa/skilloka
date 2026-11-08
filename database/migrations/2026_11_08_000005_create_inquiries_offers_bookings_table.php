<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->foreignId('buyer_id')->constrained('users')->restrictOnDelete();
            $table->unsignedBigInteger('provider_id');
            $table->string('conversation_status', 20)->default('active');
            $table->dateTime('last_message_at')->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->unique(['service_id', 'buyer_id', 'provider_id']);
            $table->index(['provider_id', 'last_message_at']);
            $table->index(['buyer_id', 'last_message_at']);
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained('conversations')->restrictOnDelete();
            $table->foreignId('sender_id')->constrained('users')->restrictOnDelete();
            $table->string('message_type', 20)->default('text');
            $table->text('body')->nullable();
            $table->string('attachment_private_path', 255)->nullable();
            $table->dateTime('read_at')->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->index(['conversation_id', 'created_at']);
        });

        Schema::create('service_inquiries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->foreignId('buyer_id')->constrained('users')->restrictOnDelete();
            $table->unsignedBigInteger('provider_id');
            $table->foreignId('conversation_id')->constrained('conversations')->restrictOnDelete();
            $table->foreignId('address_id')->nullable()->constrained('user_addresses')->restrictOnDelete();
            $table->text('brief');
            $table->dateTime('desired_start_at')->nullable();
            $table->dateTime('desired_end_at')->nullable();
            $table->string('inquiry_status', 25)->default('open');
            $table->timestamps();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->index(['provider_id', 'inquiry_status', 'created_at']);
            $table->index(['buyer_id', 'created_at']);
        });

        Schema::create('offers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('inquiry_id')->constrained('service_inquiries')->restrictOnDelete();
            $table->unsignedBigInteger('provider_id');
            $table->unsignedSmallInteger('version_no')->default(1);
            $table->text('scope_description');
            $table->dateTime('planned_start_at');
            $table->dateTime('planned_end_at');
            $table->decimal('subtotal_amount', 14, 2);
            $table->decimal('total_amount', 14, 2);
            $table->dateTime('valid_until');
            $table->string('offer_status', 20)->default('draft');
            $table->dateTime('sent_at')->nullable();
            $table->dateTime('responded_at')->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->unique(['inquiry_id', 'version_no']);
            $table->index(['inquiry_id', 'offer_status']);
        });

        Schema::create('offer_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('offer_id')->constrained('offers')->cascadeOnDelete();
            $table->string('item_type', 20);
            $table->string('label', 180);
            $table->decimal('quantity', 12, 2)->default(1.00);
            $table->decimal('unit_price', 14, 2)->default(0.00);
            $table->decimal('line_total', 14, 2)->default(0.00);
            $table->index('offer_id');
        });

        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('booking_code', 35)->unique();
            $table->foreignId('inquiry_id')->unique()->constrained('service_inquiries')->restrictOnDelete();
            $table->foreignId('accepted_offer_id')->unique()->constrained('offers')->restrictOnDelete();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->foreignId('buyer_id')->constrained('users')->restrictOnDelete();
            $table->unsignedBigInteger('provider_id');
            $table->enum('service_mode_snapshot', ['onsite', 'workshop', 'remote']);
            $table->foreignId('address_id')->nullable()->constrained('user_addresses')->restrictOnDelete();
            $table->text('scope_snapshot');
            $table->string('service_title_snapshot', 160);
            $table->string('provider_name_snapshot', 130);
            $table->text('address_snapshot')->nullable();
            $table->decimal('destination_latitude', 10, 7)->nullable();
            $table->decimal('destination_longitude', 10, 7)->nullable();
            $table->string('time_zone', 40)->default('Asia/Jakarta');
            $table->dateTime('scheduled_start_at');
            $table->dateTime('scheduled_end_at');
            $table->decimal('agreed_amount', 14, 2);
            $table->decimal('current_amount', 14, 2);
            $table->string('payment_arrangement', 25)->default('outside_platform');
            $table->string('booking_status', 30)->default('confirmed');
            $table->dateTime('completed_at')->nullable();
            $table->dateTime('cancelled_at')->nullable();
            $table->text('cancellation_reason')->nullable();
            $table->timestamps();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->index(['provider_id', 'booking_status', 'scheduled_start_at', 'scheduled_end_at']);
            $table->index(['buyer_id', 'created_at']);
        });

        Schema::create('booking_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->restrictOnDelete();
            $table->foreignId('offer_item_id')->nullable()->constrained('offer_items')->restrictOnDelete();
            $table->string('item_type', 20);
            $table->string('label', 180);
            $table->decimal('quantity', 12, 2);
            $table->decimal('unit_price', 14, 2);
            $table->decimal('line_total', 14, 2);
            $table->index('booking_id');
        });

        Schema::create('booking_status_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->restrictOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30);
            $table->text('note')->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->index(['booking_id', 'created_at']);
        });

        Schema::create('booking_media', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->restrictOnDelete();
            $table->foreignId('uploaded_by')->constrained('users')->restrictOnDelete();
            $table->string('media_role', 25);
            $table->string('file_private_path', 255);
            $table->string('caption', 250)->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->index(['booking_id', 'media_role']);
        });

        Schema::create('booking_change_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->restrictOnDelete();
            $table->unsignedBigInteger('provider_id');
            $table->enum('change_type', ['addition', 'reduction'])->default('addition');
            $table->text('reason');
            $table->decimal('extra_total', 14, 2);
            $table->string('change_status', 20)->default('pending');
            $table->dateTime('requested_at')->useCurrent();
            $table->dateTime('responded_at')->nullable();
            $table->foreignId('responded_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->foreign('provider_id')->references('user_id')->on('provider_profiles')->restrictOnDelete();
            $table->index(['booking_id', 'change_status']);
        });

        Schema::create('booking_change_request_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('change_request_id')->constrained('booking_change_requests')->cascadeOnDelete();
            $table->string('label', 180);
            $table->decimal('quantity', 12, 2);
            $table->decimal('unit_price', 14, 2);
            $table->decimal('line_total', 14, 2);
            $table->index('change_request_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('booking_change_request_items');
        Schema::dropIfExists('booking_change_requests');
        Schema::dropIfExists('booking_media');
        Schema::dropIfExists('booking_status_logs');
        Schema::dropIfExists('booking_items');
        Schema::dropIfExists('bookings');
        Schema::dropIfExists('offer_items');
        Schema::dropIfExists('offers');
        Schema::dropIfExists('service_inquiries');
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversations');
    }
};
