<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BuyerController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OsmProxyController;
use App\Http\Controllers\Api\ProviderController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/auth/demo-users', [AuthController::class, 'demoUsers']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/login', [AuthController::class, 'login']);
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::get('/home', [CatalogController::class, 'home']);
    Route::get('/categories', [CatalogController::class, 'categories']);
    Route::get('/areas', [CatalogController::class, 'areas']);
    Route::get('/services', [CatalogController::class, 'services']);
    Route::get('/services/{id}', [CatalogController::class, 'serviceDetail']);
    Route::get('/providers/{id}', [CatalogController::class, 'providerDetail']);

    Route::get('/osm/reverse', [OsmProxyController::class, 'reverse']);

    Route::get('/conversations', [ChatController::class, 'index']);
    Route::post('/conversations', [ChatController::class, 'start']);
    Route::get('/conversations/{id}', [ChatController::class, 'show']);
    Route::post('/conversations/{id}/messages', [ChatController::class, 'sendMessage']);
    Route::patch('/conversations/{id}/read', [ChatController::class, 'markAsRead']);

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/{id}/read', [NotificationController::class, 'markRead']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

    Route::get('/me/addresses', [BuyerController::class, 'getAddresses']);
    Route::post('/me/addresses', [BuyerController::class, 'storeAddress']);
    Route::patch('/me/addresses/{id}', [BuyerController::class, 'updateAddress']);
    Route::delete('/me/addresses/{id}', [BuyerController::class, 'deleteAddress']);

    Route::get('/inquiries', [BuyerController::class, 'getInquiries']);
    Route::post('/inquiries', [BuyerController::class, 'storeInquiry']);
    Route::get('/inquiries/{id}', [BuyerController::class, 'getInquiryDetail']);
    Route::get('/offers/{id}', [BuyerController::class, 'getOfferDetail']);
    Route::post('/offers/{id}/accept', [BuyerController::class, 'acceptOffer']);
    Route::post('/offers/{id}/decline', [BuyerController::class, 'declineOffer']);

    Route::get('/bookings', [BuyerController::class, 'getBookings']);
    Route::get('/bookings/{id}', [BuyerController::class, 'getBookingDetail']);
    Route::get('/bookings/{id}/media/{mediaId}', [BuyerController::class, 'getBookingMediaFile']);
    Route::post('/bookings/{id}/accept-completion', [BuyerController::class, 'acceptBookingCompletion']);
    Route::post('/change-requests/{id}/respond', [BuyerController::class, 'respondChangeRequest']);
    Route::post('/bookings/{id}/reviews', [BuyerController::class, 'storeReview']);
    Route::post('/bookings/{id}/disputes', [BuyerController::class, 'storeDispute']);

    Route::get('/provider/profile', [ProviderController::class, 'getProfile']);
    Route::patch('/provider/profile', [ProviderController::class, 'updateProfile']);
    Route::patch('/provider/availability', [ProviderController::class, 'toggleAvailability']);
    Route::put('/provider/service-areas', [ProviderController::class, 'updateServiceAreas']);
    Route::put('/provider/weekly-schedules', [ProviderController::class, 'updateWeeklySchedules']);
    Route::post('/provider/unavailabilities', [ProviderController::class, 'storeUnavailability']);
    Route::delete('/provider/unavailabilities/{id}', [ProviderController::class, 'deleteUnavailability']);

    Route::get('/provider/inquiries', [ProviderController::class, 'getInquiries']);
    Route::get('/provider/inquiries/{id}', [ProviderController::class, 'getInquiryDetail']);
    Route::post('/provider/inquiries/{id}/offers', [ProviderController::class, 'storeOffer']);

    Route::get('/provider/bookings', [ProviderController::class, 'getBookings']);
    Route::get('/provider/bookings/{id}', [ProviderController::class, 'getBookingDetail']);
    Route::post('/provider/bookings/{id}/status', [ProviderController::class, 'updateBookingStatus']);
    Route::post('/provider/bookings/{id}/change-requests', [ProviderController::class, 'storeChangeRequest']);
    Route::post('/provider/bookings/{id}/media', [ProviderController::class, 'uploadBookingMedia']);

    Route::get('/provider/services', [ProviderController::class, 'getServices']);
    Route::post('/provider/services', [ProviderController::class, 'storeService']);
    Route::put('/provider/services/{id}', [ProviderController::class, 'updateService']);
    Route::delete('/provider/services/{id}', [ProviderController::class, 'deleteService']);

    Route::get('/provider/portfolios', [ProviderController::class, 'getPortfolios']);
    Route::post('/provider/portfolios', [ProviderController::class, 'storePortfolio']);
    Route::put('/provider/portfolios/{id}', [ProviderController::class, 'updatePortfolio']);
    Route::delete('/provider/portfolios/{id}', [ProviderController::class, 'deletePortfolio']);

    Route::get('/admin/dashboard', [AdminController::class, 'getDashboard']);
    Route::get('/admin/providers', [AdminController::class, 'getProviders']);
    Route::post('/admin/providers/{id}/approve', [AdminController::class, 'approveProvider']);
    Route::post('/admin/providers/{id}/reject', [AdminController::class, 'rejectProvider']);
    Route::get('/admin/services', [AdminController::class, 'getServices']);
    Route::post('/admin/services/{id}/moderate', [AdminController::class, 'moderateService']);
    Route::get('/admin/bookings', [AdminController::class, 'getBookings']);
    Route::get('/admin/disputes', [AdminController::class, 'getDisputes']);
    Route::post('/admin/disputes/{id}/resolve', [AdminController::class, 'resolveDispute']);
    Route::get('/admin/audit-logs', [AdminController::class, 'getAuditLogs']);
});
