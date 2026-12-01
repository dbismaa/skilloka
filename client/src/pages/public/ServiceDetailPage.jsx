import React, { useState, useEffect } from 'react';
import { ProviderBadge } from '../../components/common/ProviderBadge';
import { StatusPill } from '../../components/common/StatusPill';
import { Button } from '../../components/common/Button';
import { ServiceCoverageMap } from '../../components/map/ServiceCoverageMap';
import { WorkshopLocationMap } from '../../components/map/WorkshopLocationMap';
import { StarIcon, MapPinIcon, ClockIcon, ArrowLeftIcon, InfoIcon, ChatIcon, FlagIcon, ChevronRightIcon } from '../../components/common/Icons';
import { FavoriteButton } from '../../components/catalog/FavoriteButton';
import { ReportServiceModal } from '../../components/catalog/ReportServiceModal';
import { fetchServiceDetail } from '../../api/catalog';
import { startConversation } from '../../api/chat';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatRupiah, serviceModeLabels, messages } from '../../messages';

export const ServiceDetailPage = ({ serviceId, onNavigate }) => {
  const { user, openAuthModal } = useAuth();
  const toast = useToast();
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchServiceDetail(serviceId);
        if (isMounted) {
          setService(data);
          setPhotoIndex(0);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Layanan tidak ditemukan.');
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      isMounted = false;
    };
  }, [serviceId]);

  if (loading) {
    return (
      <div className="w-full flex flex-col gap-6 animate-pulse">
        <div className="w-32 h-6 bg-sage-pastel rounded" />
        <div className="w-full h-72 bg-sage-pastel rounded-md" />
        <div className="w-2/3 h-8 bg-sage-pastel rounded" />
        <div className="w-1/2 h-5 bg-sage-pastel rounded" />
      </div>
    );
  }

  if (error || !service) {
    return (
      <div className="max-w-md mx-auto text-center py-16 flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-cream flex items-center justify-center text-sage-muted border border-sage-pastel">
          <InfoIcon className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-forest-dark">{error || 'Layanan Tidak Ditemukan'}</h2>
        <Button variant="secondary" onClick={() => onNavigate && onNavigate('/jasa')}>
          Kembali ke Pencarian
        </Button>
      </div>
    );
  }

  const modeLabel = serviceModeLabels[service.service_mode] || service.service_mode;
  const isOnsite = service.service_mode === 'onsite';
  const isWorkshop = service.service_mode === 'workshop';
  const hasReviews = service.reviews && service.reviews.length > 0;
  const isOwner = Boolean(user) && Number(user.id) === Number(service.provider.id);
  const canOrder = service.is_public && service.provider.is_available && !isOwner;
  const blockedReason = isOwner
    ? 'Ini layanan milik Anda sendiri.'
    : !service.is_public
    ? 'Layanan ini belum tayang di katalog.'
    : !service.provider.is_available
    ? 'Mitra sedang tidak menerima pesanan baru.'
    : '';
  // Galeri: foto unggahan mitra; bila belum ada, pakai gambar sampul
  const photos = service.media.length ? service.media.map((m) => ({ id: m.id, url: m.url, caption: m.caption })) : [{ id: 0, url: service.image_url }];
  const photo = photos[Math.min(photoIndex, photos.length - 1)];
  const profileUrl = `/penyedia/${service.provider.id}`;

  const requireLogin = () => {
    if (user) return true;
    toast.info('Masuk atau daftar dulu untuk melanjutkan.');
    openAuthModal('login');
    return false;
  };

  const handleInquiryClick = () => {
    if (!requireLogin()) return;
    if (onNavigate) onNavigate(`/jasa/${service.id}/tanya`);
  };

  const handleChatClick = async () => {
    if (!requireLogin() || startingChat) return;
    setStartingChat(true);
    try {
      const res = await startConversation({ service_id: service.id });
      if (onNavigate) onNavigate(res && res.conversation_id ? `/pesan/${res.conversation_id}` : '/pesan');
    } catch (err) {
      toast.error(err.message || 'Gagal membuka percakapan dengan mitra.');
    } finally {
      setStartingChat(false);
    }
  };

  const handleReportClick = () => {
    if (requireLogin()) setReportOpen(true);
  };

  return (
    <div className="flex flex-col gap-6 pb-24 md:pb-8">
      <div>
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('/jasa')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest-dark transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Hasil Pencarian</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 flex flex-col gap-6">
          {!service.is_public && (
            <div className="p-3 bg-turmeric/10 border border-turmeric/30 rounded-md text-xs text-forest-dark flex items-start gap-2" role="status">
              <InfoIcon className="w-4 h-4 text-turmeric shrink-0 mt-0.5" />
              <span>
                Pratinjau: layanan ini belum tayang di katalog publik
                {service.listing_status !== 'published' ? ' (status layanan belum diterbitkan).' : ' karena profil mitra belum disetujui admin.'}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="relative w-full aspect-[4/3] bg-cream border border-hairline rounded-xl overflow-hidden">
              <img src={photo.url} alt={photo.caption || service.title} className="w-full h-full object-cover" />
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-forest-dark/80 backdrop-blur-sm text-white">
                  {modeLabel}
                </span>
              </div>
              {service.is_public && !isOwner && (
                <FavoriteButton serviceId={service.id} initial={service.is_favorite} className="absolute top-3 right-3" />
              )}
              {photos.length > 1 && (
                <span className="absolute bottom-3 right-3 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-forest-dark/75 text-white tabular-nums">
                  {photoIndex + 1} / {photos.length}
                </span>
              )}
            </div>
            {photos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Foto layanan">
                {photos.map((ph, i) => (
                  <button
                    key={ph.id}
                    type="button"
                    role="tab"
                    aria-selected={i === photoIndex}
                    aria-label={`Foto ${i + 1}`}
                    onClick={() => setPhotoIndex(i)}
                    className={`shrink-0 w-20 h-16 rounded-lg overflow-hidden border-2 transition-colors ${
                      i === photoIndex ? 'border-forest' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={ph.url} alt="" className="w-full h-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-forest">
              {service.category_name}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em] leading-tight">
              {service.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sage-muted">
              {service.duration_hours && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <ClockIcon className="w-3.5 h-3.5" />
                  Estimasi pengerjaan ±{service.duration_hours} jam
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <StarIcon className="w-3.5 h-3.5 text-amber-500" filled />
                {service.review_count > 0 ? (
                  <span className="tabular-nums">
                    <b className="text-forest-dark font-semibold">{Number(service.rating).toFixed(1)}</b> dari {service.review_count} ulasan
                  </span>
                ) : (
                  <span>Belum ada ulasan</span>
                )}
              </span>
              {service.completed_orders > 0 && <span className="tabular-nums">{service.completed_orders} pesanan selesai</span>}
            </div>
          </div>

          <div className="p-4 sm:p-5 card-surface flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-cream border border-hairline-strong flex items-center justify-center font-semibold text-base text-forest-dark shrink-0">
                {service.provider.name.charAt(0)}
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-sage-muted">Penyedia Jasa</span>
                <span className="text-base font-semibold text-forest-dark">{service.provider.display_name}</span>
                <span className="text-xs text-sage-muted tabular-nums">
                  {[
                    service.provider.experience_years ? `Pengalaman ±${service.provider.experience_years} tahun` : null,
                    service.provider.base_area_name ? `Basis di ${service.provider.base_area_name}` : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate(profileUrl)}
                  className="self-start mt-1 inline-flex items-center gap-0.5 text-xs font-medium text-forest hover:underline"
                >
                  {messages.detail.viewFullProfile}
                  <ChevronRightIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {service.provider.phone_verified && (
                <ProviderBadge type="contact_verified" />
              )}
              {service.provider.identity_verified && (
                <ProviderBadge type="identity_verified" />
              )}
              {service.provider.skill_assessed && (
                <ProviderBadge type="skill_assessed" />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-forest-dark pb-2 border-b border-hairline">
              {messages.detail.serviceDescription}
            </h2>
            <p className="text-sm text-forest-dark/90 leading-relaxed whitespace-pre-line">
              {service.description}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-forest-dark pb-2 border-b border-hairline">
              {messages.detail.serviceCoverage}
            </h2>

            {isOnsite && (
              <ServiceCoverageMap
                centerLat={service.approximate_lat}
                centerLon={service.approximate_lon}
                radiusKm={service.service_radius_km}
                districts={service.coverage_districts}
                baseArea={service.provider.base_area_name}
              />
            )}

            {isWorkshop && (
              <WorkshopLocationMap
                lat={service.workshop_lat}
                lon={service.workshop_lon}
                workshopAddress={service.workshop_address}
                providerName={service.provider.display_name}
              />
            )}

            {!isOnsite && !isWorkshop && (
              <div className="p-4 card-surface text-xs text-sage-muted">
                Layanan ini dilakukan secara jarak jauh (daring/remote). Tidak memerlukan kunjungan ke lokasi fisik.
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 pt-2">
            <h2 className="text-base font-semibold text-forest-dark pb-2 border-b border-hairline">
              {messages.detail.serviceReviews}
            </h2>

            {hasReviews ? (
              <div className="flex flex-col gap-3">
                {service.reviews.map((rev) => (
                  <div key={rev.id} className="p-4 card-surface flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-forest-dark">{rev.buyer_name}</span>
                      <span className="text-sage-muted tabular-nums">{rev.created_at}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-amber-600 font-semibold tabular-nums">
                      <StarIcon className="w-3.5 h-3.5 fill-amber-500 text-amber-500" filled />
                      <span>{Number(rev.rating).toFixed(1)}</span>
                    </div>
                    {rev.comment && <p className="text-sm text-sage-muted leading-relaxed mt-1">{rev.comment}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 card-surface text-center text-xs text-sage-muted">
                {messages.card.noReviews} untuk layanan ini. Penilaian hanya dapat diberikan setelah pesanan selesai.
              </div>
            )}
          </div>
        </div>

        <aside className="hidden md:flex flex-col gap-4">
          <div className="p-5 card-surface flex flex-col gap-4 sticky top-20">
            <div className="flex flex-col pb-3.5 border-b border-hairline">
              <span className="text-xs font-medium text-sage-muted">Tarif Layanan Dasar</span>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-xs text-sage-muted">Mulai dari</span>
                <span className="text-2xl font-bold text-forest-dark tabular-nums tracking-[-0.02em]">
                  {formatRupiah(service.base_price)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 text-xs text-sage-muted leading-relaxed">
              <div className="flex items-center gap-2 text-forest-dark">
                <MapPinIcon className="w-4 h-4 text-forest shrink-0" />
                <span className="font-medium">
                  {isWorkshop ? 'Kios di ' + service.provider.base_area_name : 'Kunjungan ke rumah Anda'}
                </span>
              </div>
              <p className="pt-2 border-t border-hairline text-sage-muted text-xs leading-relaxed">
                {messages.detail.priceDisclaimer}
              </p>
            </div>

            <Button
              variant="primary"
              size="lg"
              onClick={handleInquiryClick}
              disabled={!canOrder}
              className="w-full mt-1"
            >
              Ajukan Permintaan
            </Button>

            <Button
              variant="secondary"
              size="lg"
              onClick={handleChatClick}
              disabled={isOwner}
              loading={startingChat}
              className="w-full flex items-center justify-center gap-1.5"
            >
              <ChatIcon className="w-4 h-4" />
              <span>Tanya lewat Chat</span>
            </Button>

            {blockedReason && <p className="text-xs text-turmeric font-medium">{blockedReason}</p>}

            <div className="p-3 bg-cream rounded-lg border border-hairline text-xs text-sage-muted leading-relaxed">
              {messages.disclaimer.payment}
            </div>

            {!isOwner && (
              <button
                type="button"
                onClick={handleReportClick}
                className="self-start inline-flex items-center gap-1.5 text-xs text-sage-muted hover:text-rust-red transition-colors"
              >
                <FlagIcon className="w-3.5 h-3.5" />
                Laporkan layanan ini
              </button>
            )}
          </div>
        </aside>
      </div>

      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-sage-pastel p-3 px-4 flex items-center justify-between gap-2 shadow-lg">
        <div className="flex flex-col">
          <span className="text-[10px] text-sage-muted uppercase tracking-wider">Mulai dari</span>
          <span className="text-base font-bold text-forest-dark tabular-nums leading-tight">
            {formatRupiah(service.base_price)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            onClick={handleChatClick}
            disabled={isOwner}
            loading={startingChat}
            aria-label="Tanya lewat chat"
            title="Tanya lewat chat"
          >
            <ChatIcon className="w-4 h-4" />
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={handleInquiryClick}
            disabled={!canOrder}
            className="whitespace-nowrap"
          >
            Ajukan Permintaan
          </Button>
        </div>
      </div>

      {!isOwner && (
        <button
          type="button"
          onClick={handleReportClick}
          className="md:hidden self-start inline-flex items-center gap-1.5 text-xs text-sage-muted hover:text-rust-red"
        >
          <FlagIcon className="w-3.5 h-3.5" />
          Laporkan layanan ini
        </button>
      )}

      <ReportServiceModal isOpen={reportOpen} onClose={() => setReportOpen(false)} serviceId={service.id} serviceTitle={service.title} />
    </div>
  );
};
