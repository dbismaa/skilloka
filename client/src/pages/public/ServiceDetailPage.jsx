import React, { useState, useEffect } from 'react';
import { ProviderBadge } from '../../components/common/ProviderBadge';
import { StatusPill } from '../../components/common/StatusPill';
import { Button } from '../../components/common/Button';
import { ServiceCoverageMap } from '../../components/map/ServiceCoverageMap';
import { WorkshopLocationMap } from '../../components/map/WorkshopLocationMap';
import { StarIcon, MapPinIcon, ClockIcon, ArrowLeftIcon, InfoIcon, ChatIcon } from '../../components/common/Icons';
import { fetchServiceDetail } from '../../api/catalog';
import { startConversation } from '../../api/chat';
import { formatRupiah, formatDateTimeWib, serviceModeLabels, messages } from '../../messages';

export const ServiceDetailPage = ({ serviceId, onNavigate }) => {
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchServiceDetail(serviceId);
        if (isMounted) {
          setService(data);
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
        <div className="w-32 h-6 bg-hairline rounded" />
        <div className="w-full h-72 bg-hairline rounded-md" />
        <div className="w-2/3 h-8 bg-hairline rounded" />
        <div className="w-1/2 h-5 bg-hairline rounded" />
      </div>
    );
  }

  if (error || !service) {
    return (
      <div className="max-w-md mx-auto text-center py-16 flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-paper flex items-center justify-center text-ink-soft border border-hairline">
          <InfoIcon className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-ink">{error || 'Layanan Tidak Ditemukan'}</h2>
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

  const handleInquiryClick = () => {
    if (onNavigate) {
      onNavigate(`/jasa/${service.id}/tanya`);
    }
  };

  const handleChatClick = async () => {
    try {
      const res = await startConversation({ service_id: service.id });
      if (onNavigate && res && res.conversation_id) {
        onNavigate(`/pesan/${res.conversation_id}`);
      } else if (onNavigate) {
        onNavigate('/pesan');
      }
    } catch (err) {
      if (onNavigate) {
        onNavigate('/pesan');
      }
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-24 md:pb-8">
      <div>
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('/jasa')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Hasil Pencarian</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 flex flex-col gap-6">
          <div className="relative w-full aspect-[4/3] bg-paper border border-hairline rounded-md overflow-hidden">
            <img
              src={service.image_url}
              alt={service.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 left-3 flex items-center gap-2">
              <span className="px-2.5 py-1 rounded text-xs font-semibold bg-ink/85 text-white tracking-wide">
                {modeLabel}
              </span>
              {service.is_demo && (
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500 text-ink tracking-wider">
                  DEMO
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-brick">
              {service.category_name}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
              {service.title}
            </h1>
            <div className="flex items-center gap-1.5 text-xs text-ink-soft">
              <ClockIcon className="w-3.5 h-3.5" />
              <span>Estimasi durasi pengerjaan: ±{service.duration_hours} jam</span>
            </div>
          </div>

          <div className="p-4 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-paper border border-border flex items-center justify-center font-bold text-lg text-ink">
                {service.provider.name.charAt(0)}
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-ink-soft font-semibold">Penyedia Jasa:</span>
                <span className="text-base font-bold text-ink">{service.provider.display_name}</span>
                <span className="text-xs text-ink-soft">
                  Pengalaman ±{service.provider.experience_years} tahun &bull; Basis di {service.provider.base_area_name}
                </span>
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
            <h2 className="text-base font-bold text-ink uppercase tracking-wider pb-1 border-b border-hairline">
              {messages.detail.serviceDescription}
            </h2>
            <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
              {service.description}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-base font-bold text-ink uppercase tracking-wider pb-1 border-b border-hairline">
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
              <div className="p-4 bg-surface border border-hairline rounded-md text-xs text-ink-soft">
                Layanan ini dilakukan secara jarak jauh (daring/remote). Tidak memerlukan kunjungan ke lokasi fisik.
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 pt-4">
            <h2 className="text-base font-bold text-ink uppercase tracking-wider pb-1 border-b border-hairline">
              {messages.detail.serviceReviews}
            </h2>

            {hasReviews ? (
              <div className="flex flex-col gap-3">
                {service.reviews.map((rev) => (
                  <div key={rev.id} className="p-3.5 bg-surface border border-hairline rounded-md flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-ink">{rev.buyer_name}</span>
                      <span className="text-ink-soft">{formatDateTimeWib(rev.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-amber-600 font-semibold">
                      <StarIcon className="w-3.5 h-3.5 fill-amber-500 text-amber-500" filled />
                      <span>{Number(rev.rating).toFixed(1)}</span>
                    </div>
                    <p className="text-xs text-ink-soft leading-relaxed mt-1">{rev.comment}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 bg-surface border border-hairline rounded-md text-center text-xs text-ink-soft italic">
                {messages.card.noReviews} untuk layanan ini. Penilaian hanya dapat diberikan setelah pesanan selesai.
              </div>
            )}
          </div>
        </div>

        <aside className="hidden md:flex flex-col gap-4">
          <div className="p-5 bg-surface border border-hairline rounded-md flex flex-col gap-4 sticky top-20">
            <div className="flex flex-col pb-3 border-b border-hairline">
              <span className="text-xs text-ink-soft uppercase tracking-wider">Tarif Layanan Dasar</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-xs text-ink-soft">Mulai dari</span>
                <span className="text-2xl font-bold text-ink tabular-nums">
                  {formatRupiah(service.base_price)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 text-xs text-ink-soft leading-relaxed">
              <div className="flex items-center gap-2 text-ink">
                <MapPinIcon className="w-4 h-4 text-brick shrink-0" />
                <span className="font-medium">
                  {isWorkshop ? 'Kios di ' + service.provider.base_area_name : 'Kunjungan ke rumah Anda'}
                </span>
              </div>
              <p className="pt-2 border-t border-hairline text-ink-soft text-[11px]">
                {messages.detail.priceDisclaimer}
              </p>
            </div>

            <Button
              variant="primary"
              size="lg"
              onClick={handleInquiryClick}
              className="w-full mt-2"
            >
              Tanyakan Layanan
            </Button>

            <Button
              variant="secondary"
              size="lg"
              onClick={handleChatClick}
              className="w-full flex items-center justify-center gap-1.5"
            >
              <ChatIcon className="w-4 h-4" />
              <span>Obrolan / Kirim Pesan</span>
            </Button>

            <div className="p-3 bg-paper rounded border border-hairline text-[11px] text-ink-soft">
              {messages.disclaimer.payment}
            </div>
          </div>
        </aside>
      </div>

      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-hairline p-3 px-4 flex items-center justify-between gap-2 shadow-lg">
        <div className="flex flex-col">
          <span className="text-[10px] text-ink-soft uppercase tracking-wider">Mulai dari</span>
          <span className="text-base font-bold text-ink tabular-nums leading-tight">
            {formatRupiah(service.base_price)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleChatClick}
            className="p-2"
            title="Kirim Pesan"
          >
            <ChatIcon className="w-4 h-4" />
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={handleInquiryClick}
            className="whitespace-nowrap"
          >
            Tanya Layanan
          </Button>
        </div>
      </div>
    </div>
  );
};
