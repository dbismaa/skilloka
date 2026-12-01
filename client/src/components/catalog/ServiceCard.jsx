import React from 'react';
import { StarIcon, ShieldCheckIcon } from '../common/Icons';
import { FavoriteButton } from './FavoriteButton';
import { formatRupiah, formatDistanceKm, serviceModeLabels } from '../../messages';

/**
 * Kartu layanan bergaya poster: foto memenuhi kartu, warna merek naik dari bawah sebagai gradien,
 * judul besar di atas foto, dan satu baris ringkas di kaki kartu (rating, penyedia, harga).
 */
export const ServiceCard = ({ service, onSelect, onFavoriteChange, className = '' }) => {
  const modeLabel = serviceModeLabels[service.service_mode] || service.service_mode;
  const isAvailable = service.provider && service.provider.is_available;
  const hasReviews = service.provider && service.provider.reviews_count > 0;
  const isWorkshop = service.service_mode === 'workshop';
  const distance = formatDistanceKm(service.distance_km);
  const open = () => onSelect && onSelect(service.id);

  const location = `${isWorkshop ? 'Kios di ' : 'Melayani '}${service.provider.base_area_name || 'wilayah sekitar'}`;

  return (
    <article
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && open()}
      className={`@container group relative isolate cursor-pointer overflow-hidden rounded-[24px] bg-forest-deep aspect-[4/5] shadow-soft hover:shadow-floating hover:-translate-y-0.5 transition-all duration-300 ease-out ${className}`}
    >
      <img
        src={service.image_url}
        alt=""
        loading="lazy"
        className="absolute inset-0 -z-10 w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
      />
      {/* Gradien warna merek dari bawah: menjaga teks putih tetap terbaca di atas foto apa pun */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forest-deep via-forest-deep/75 via-40% to-transparent to-70%" />

      <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-2">
        <span className="px-3 py-1 rounded-full bg-white/90 backdrop-blur-sm text-forest-dark text-xs font-semibold truncate">
          {service.category_name || modeLabel}
        </span>
        <FavoriteButton
          serviceId={service.id}
          initial={service.is_favorite}
          onChange={(saved) => onFavoriteChange && onFavoriteChange(service.id, saved)}
          className="shrink-0"
        />
      </div>

      {!isAvailable && (
        <div className="absolute inset-x-0 top-[38%] flex justify-center px-4">
          <span className="px-3 py-1.5 bg-white text-forest-dark text-xs font-semibold rounded-full text-center shadow-soft">
            Sedang tidak menerima pesanan
          </span>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 p-3.5 @[16rem]:p-5 flex flex-col gap-2.5 @[16rem]:gap-3.5 text-white">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-white/80">
            {modeLabel}
            {distance ? ` · ${distance}` : ''}
          </span>
          <h3 className="text-lg @[16rem]:text-[22px] @[19rem]:text-2xl font-bold leading-[1.15] tracking-[-0.02em] line-clamp-3">{service.title}</h3>
        </div>

        {/* Kartu sempit (mis. tampilan Daftar + Peta): kotak rating disembunyikan dan harga turun ke baris sendiri */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <div className="hidden @[16rem]:block shrink-0 w-12 rounded-lg overflow-hidden text-center shadow-sm" aria-label={hasReviews ? `Rating ${Number(service.provider.rating).toFixed(1)} dari ${service.provider.reviews_count} ulasan` : 'Belum ada ulasan'}>
            <div className="bg-forest py-0.5 flex items-center justify-center">
              <StarIcon className="w-3 h-3 text-white" filled />
            </div>
            <div className="bg-white text-forest-dark py-1 leading-none">
              <span className="block text-sm font-bold tabular-nums">{hasReviews ? Number(service.provider.rating).toFixed(1) : 'Baru'}</span>
              <span className="block text-[9px] font-medium text-sage-muted mt-0.5 tabular-nums">
                {hasReviews ? `${service.provider.reviews_count} ulasan` : 'layanan'}
              </span>
            </div>
          </div>

          <div className="min-w-0 basis-full @[16rem]:basis-0 flex-1 flex flex-col">
            <span className="text-[13px] font-semibold leading-tight line-clamp-2">
              {service.provider.phone_verified && (
                <span title="Kontak terverifikasi" className="inline-block align-[-2px] mr-1 text-sage-bar">
                  <ShieldCheckIcon className="w-3.5 h-3.5" />
                  <span className="sr-only">Kontak terverifikasi. </span>
                </span>
              )}
              {service.provider.display_name}
            </span>
            <span className="text-xs text-white/70 truncate mt-0.5">{location}</span>
          </div>

          <div className="shrink-0 flex items-baseline gap-1.5 @[16rem]:flex-col @[16rem]:items-end @[16rem]:gap-0">
            <span className="text-sm font-bold tabular-nums">{formatRupiah(service.base_price)}</span>
            <span className="text-[11px] text-white/70">mulai dari</span>
            {hasReviews && (
              <span className="@[16rem]:hidden ml-1 inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums">
                <StarIcon className="w-3 h-3" filled />
                {Number(service.provider.rating).toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
