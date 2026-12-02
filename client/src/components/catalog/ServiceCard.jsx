import React from 'react';
import { ProviderBadge } from '../common/ProviderBadge';
import { StarIcon, MapPinIcon } from '../common/Icons';
import { formatRupiah, serviceModeLabels } from '../../messages';

export const ServiceCard = ({ service, onSelect, className = '' }) => {
  const modeLabel = serviceModeLabels[service.service_mode] || service.service_mode;
  const isAvailable = service.provider && service.provider.is_available;
  const hasReviews = service.provider && service.provider.reviews_count > 0 && service.provider.rating !== null;
  const href = `/jasa/${service.id}`;

  const handleActivate = (e) => {
    if (!onSelect || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onSelect(service.id);
  };

  return (
    <article
      className={`group relative bg-surface border border-hairline rounded-lg overflow-hidden transition-[border-color,box-shadow] duration-150 hover:border-border hover:shadow-sm flex flex-col justify-between ${className}`}
    >
      <div className="flex flex-col">
        <div className="relative w-full aspect-[4/3] bg-paper overflow-hidden">
          <img
            src={service.image_url}
            alt={service.title}
            loading="lazy"
            width={640}
            height={480}
            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-ink/85 text-white">
              {modeLabel}
            </span>
          </div>
          {!isAvailable && (
            <div className="absolute inset-0 bg-ink/45 flex items-center justify-center p-3">
              <span className="px-3 py-1 bg-surface text-ink text-xs font-semibold rounded-md border border-hairline">
                Sedang Istirahat
              </span>
            </div>
          )}
        </div>

        <div className="p-4 flex flex-col gap-2">
          <h3 className="text-base font-bold text-ink group-hover:text-brick transition-colors line-clamp-2 leading-snug">
            <a
              href={href}
              onClick={handleActivate}
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              {service.title}
            </a>
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink-soft">{service.provider.display_name}</span>
            {service.provider.phone_verified && <ProviderBadge type="contact_verified" />}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink-soft">
            <MapPinIcon className="w-3.5 h-3.5 text-brick shrink-0" aria-hidden="true" />
            <span className="truncate">
              {service.provider.base_area_name}
              {service.coverage_districts?.length > 1 ? ` & ${service.coverage_districts.length - 1} kec. lain` : ''}
            </span>
          </div>

          {service.distance_km !== null && service.distance_km !== undefined && (
            <span className="self-start px-2 py-0.5 rounded-md text-xs font-semibold bg-brick/10 text-brick tabular-nums">
              ± {Number(service.distance_km).toLocaleString('id-ID', { maximumFractionDigits: 1 })} km dari Anda
            </span>
          )}
        </div>
      </div>

      <div className="px-4 py-3 bg-paper/60 border-t border-hairline flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-xs text-ink-soft">Mulai dari</span>
          <span className="text-base font-bold text-ink tabular-nums">
            {formatRupiah(service.base_price)}
          </span>
        </div>

        <div className="flex items-center gap-1 text-xs">
          {hasReviews ? (
            <div className="flex items-center gap-1 text-ink font-semibold">
              <StarIcon className="w-3.5 h-3.5 text-amber-500 fill-amber-500" filled aria-hidden="true" />
              <span className="tabular-nums">{Number(service.provider.rating).toFixed(1)}</span>
              <span className="text-ink-soft font-normal">({service.provider.reviews_count})</span>
            </div>
          ) : (
            <span className="text-xs text-ink-soft">Baru</span>
          )}
        </div>
      </div>
    </article>
  );
};
