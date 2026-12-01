import React from 'react';
import { ProviderBadge } from '../common/ProviderBadge';
import { StarIcon, MapPinIcon } from '../common/Icons';
import { FavoriteButton } from './FavoriteButton';
import { formatRupiah, formatDistanceKm, serviceModeLabels } from '../../messages';

export const ServiceCard = ({ service, onSelect, onFavoriteChange, className = '' }) => {
  const modeLabel = serviceModeLabels[service.service_mode] || service.service_mode;
  const isAvailable = service.provider && service.provider.is_available;
  const hasReviews = service.provider && service.provider.reviews_count > 0;
  const isWorkshop = service.service_mode === 'workshop';
  const open = () => onSelect && onSelect(service.id);

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && open()}
      className={`group cursor-pointer bg-surface border border-hairline rounded-md overflow-hidden transition-all duration-150 hover:border-border flex flex-col justify-between ${className}`}
    >
      <div className="flex flex-col">
        <div className="relative w-full aspect-[4/3] bg-paper overflow-hidden">
          <img
            src={service.image_url}
            alt={service.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-102"
          />
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-ink/85 text-white tracking-wide">
              {modeLabel}
            </span>
          </div>
          <FavoriteButton
            serviceId={service.id}
            initial={service.is_favorite}
            onChange={(saved) => onFavoriteChange && onFavoriteChange(service.id, saved)}
            className="absolute top-2 right-2 z-10"
          />
          {!isAvailable && (
            <div className="absolute inset-0 bg-ink/40 flex items-center justify-center">
              <span className="px-3 py-1 bg-surface text-ink text-xs font-bold rounded border border-hairline">
                Sedang tidak menerima pesanan
              </span>
            </div>
          )}
        </div>

        <div className="p-4 flex flex-col gap-2.5">
          <h3 className="text-base font-bold text-ink group-hover:text-brick transition-colors line-clamp-2 leading-snug">
            {service.title}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink-soft">{service.provider.display_name}</span>
            {service.provider.phone_verified && (
              <ProviderBadge type="contact_verified" />
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink-soft">
            <MapPinIcon className="w-3.5 h-3.5 text-brick shrink-0" />
            <span className="truncate">
              {isWorkshop ? 'Kios di ' : 'Melayani '}
              {service.provider.base_area_name || 'wilayah sekitar'}
              {isWorkshop ? '' : ' & sekitarnya'}
            </span>
          </div>

          {service.distance_km !== null && service.distance_km !== undefined && (
            <span className="self-start px-2 py-0.5 rounded text-xs font-semibold bg-brick/10 text-brick tabular-nums">
              {formatDistanceKm(service.distance_km)} dari Anda
            </span>
          )}
        </div>
      </div>

      <div className="px-4 py-3 bg-paper/60 border-t border-hairline flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-[11px] text-ink-soft uppercase tracking-wider">Mulai dari</span>
          <span className="text-base font-bold text-ink tabular-nums">
            {formatRupiah(service.base_price)}
          </span>
        </div>

        <div className="flex items-center gap-1 text-xs">
          {hasReviews ? (
            <div className="flex items-center gap-1 text-ink font-semibold">
              <StarIcon className="w-3.5 h-3.5 text-amber-500 fill-amber-500" filled />
              <span className="tabular-nums">{Number(service.provider.rating).toFixed(1)}</span>
              <span className="text-ink-soft font-normal">({service.provider.reviews_count} ulasan)</span>
            </div>
          ) : (
            <span className="text-xs text-ink-soft italic">Belum ada ulasan</span>
          )}
        </div>
      </div>
    </div>
  );
};
