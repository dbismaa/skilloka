import React, { useState, useEffect } from 'react';
import { Button } from '../../components/common/Button';
import { ProviderBadge } from '../../components/common/ProviderBadge';
import { PhotoPreviewModal } from '../../components/common/PhotoPreviewModal';
import { ServiceCoverageMap } from '../../components/map/ServiceCoverageMap';
import { WorkshopLocationMap } from '../../components/map/WorkshopLocationMap';
import { ArrowLeftIcon, InfoIcon, MapPinIcon, StarIcon, ClockIcon, CheckCircleIcon } from '../../components/common/Icons';
import { fetchProviderDetail } from '../../api/catalog';
import { formatRupiah, formatDateWib, serviceModeLabels } from '../../messages';

const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const BADGE_TYPES = {
  'Kontak Terverifikasi': 'contact_verified',
  'Identitas Diperiksa': 'identity_verified',
  'Keahlian Terverifikasi': 'skill_assessed',
};

const Section = ({ title, children }) => (
  <section className="flex flex-col gap-3">
    <h2 className="text-base font-bold text-ink uppercase tracking-wider pb-1 border-b border-hairline">{title}</h2>
    {children}
  </section>
);

/** Profil publik mitra: biodata, badge verifikasi nyata, jam buka, jangkauan, layanan, portofolio, dan ulasan. */
export const ProviderProfilePage = ({ providerId, onNavigate }) => {
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    fetchProviderDetail(providerId)
      .then((data) => alive && setProvider(data))
      .catch((err) => alive && setError(err.message || 'Penyedia tidak ditemukan.'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [providerId]);

  if (loading) {
    return (
      <div className="w-full flex flex-col gap-6 animate-pulse">
        <div className="w-32 h-6 bg-hairline rounded" />
        <div className="w-full h-32 bg-hairline rounded-md" />
        <div className="w-full h-64 bg-hairline rounded-md" />
      </div>
    );
  }

  if (error || !provider) {
    return (
      <div className="max-w-md mx-auto text-center py-16 flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-paper flex items-center justify-center text-ink-soft border border-hairline">
          <InfoIcon className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-bold text-ink">{error || 'Penyedia tidak ditemukan'}</h1>
        <Button variant="secondary" onClick={() => onNavigate && onNavigate('/jasa')}>
          Kembali ke Pencarian
        </Button>
      </div>
    );
  }

  const hasReviews = provider.reviews_count > 0;
  const hasWorkshop = Boolean(provider.workshop_address) && Boolean(provider.workshop_latitude);
  const hasAreaPoint = Boolean(provider.approximate_latitude) && Boolean(provider.approximate_longitude);
  const scheduleByDay = [1, 2, 3, 4, 5, 6, 7].map((day) => ({
    day,
    windows: provider.schedules.filter((s) => s.is_active && Number(s.weekday) === day),
  }));
  const isDraft = provider.onboarding_status !== 'approved';

  return (
    <div className="flex flex-col gap-8">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? window.history.back() : onNavigate && onNavigate('/jasa'))}
        className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink transition-colors"
      >
        <ArrowLeftIcon className="w-4 h-4" />
        <span>Kembali</span>
      </button>

      {isDraft && (
        <div className="p-3 bg-turmeric/10 border border-turmeric/30 rounded-md text-xs text-ink flex items-start gap-2" role="status">
          <InfoIcon className="w-4 h-4 text-turmeric shrink-0 mt-0.5" />
          <span>Pratinjau: profil ini belum disetujui admin sehingga belum terlihat oleh publik.</span>
        </div>
      )}

      <header className="p-5 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row gap-4 sm:items-center">
        {provider.photo_url ? (
          <img src={provider.photo_url} alt="" className="w-20 h-20 rounded-full object-cover border border-hairline shrink-0" />
        ) : (
          <div className="w-20 h-20 rounded-full bg-paper border border-border flex items-center justify-center font-bold text-2xl text-ink shrink-0">
            {provider.display_name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="flex flex-col gap-2 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">{provider.display_name}</h1>
            <span
              className={`px-2 py-0.5 rounded text-xs font-semibold border ${
                provider.is_available ? 'bg-leaf/10 text-leaf border-leaf/30' : 'bg-paper text-ink-soft border-hairline'
              }`}
            >
              {provider.is_available ? 'Menerima pesanan' : 'Sedang tidak menerima pesanan'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
            {provider.base_area_name && (
              <span className="inline-flex items-center gap-1">
                <MapPinIcon className="w-3.5 h-3.5 text-brick" />
                {provider.base_area_name}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <StarIcon className="w-3.5 h-3.5 text-amber-500" filled />
              {hasReviews ? (
                <span>
                  <b className="text-ink tabular-nums">{Number(provider.rating).toFixed(1)}</b> dari {provider.reviews_count} ulasan
                </span>
              ) : (
                'Belum ada ulasan'
              )}
            </span>
            {provider.completed_orders > 0 && (
              <span className="inline-flex items-center gap-1">
                <CheckCircleIcon className="w-3.5 h-3.5 text-leaf" />
                {provider.completed_orders} pesanan selesai
              </span>
            )}
            {provider.experience_years ? <span>Pengalaman ±{provider.experience_years} tahun</span> : null}
            <span>Bergabung {formatDateWib(provider.member_since)}</span>
          </div>
          {provider.badges.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {provider.badges.map((b) => (
                <ProviderBadge key={b} type={BADGE_TYPES[b] || b} />
              ))}
            </div>
          )}
        </div>
      </header>

      {provider.bio && (
        <Section title="Tentang Penyedia">
          <p className="text-sm text-ink leading-relaxed whitespace-pre-line">{provider.bio}</p>
        </Section>
      )}

      <Section title={`Layanan (${provider.services.length})`}>
        {provider.services.length === 0 ? (
          <p className="p-5 bg-surface border border-hairline rounded-md text-sm text-ink-soft text-center">Belum ada layanan yang tayang.</p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {provider.services.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate(`/jasa/${s.id}`)}
                  className="group w-full h-full text-left bg-surface border border-hairline rounded-md overflow-hidden hover:border-border transition-colors flex flex-col"
                >
                  <img src={s.image_url} alt="" loading="lazy" className="w-full aspect-[16/10] object-cover bg-paper" />
                  <div className="p-3 flex flex-col gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brick">{s.category_name}</span>
                    <span className="text-sm font-bold text-ink group-hover:text-brick leading-snug line-clamp-2">{s.title}</span>
                    <span className="text-xs text-ink-soft">{serviceModeLabels[s.service_mode] || s.service_mode}</span>
                    <span className="text-sm font-bold text-ink tabular-nums mt-1">Mulai {formatRupiah(s.base_price)}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {provider.portfolios.length > 0 && (
        <Section title={`Portofolio Karya (${provider.portfolios.length})`}>
          <ul className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {provider.portfolios.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setPreview(p)}
                  className="group w-full text-left bg-surface border border-hairline rounded-md overflow-hidden hover:border-border transition-colors"
                >
                  <img src={p.image_url} alt={p.title} loading="lazy" className="w-full aspect-[4/3] object-cover bg-paper" />
                  <div className="p-2.5 flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-ink line-clamp-1">{p.title}</span>
                    {p.service_title && <span className="text-[11px] text-ink-soft line-clamp-1">{p.service_title}</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 flex flex-col gap-8">
          {(hasAreaPoint || hasWorkshop) && (
            <Section title="Wilayah & Jangkauan Layanan">
              {hasAreaPoint && (
                <ServiceCoverageMap
                  centerLat={provider.approximate_latitude}
                  centerLon={provider.approximate_longitude}
                  radiusKm={provider.service_radius_km}
                  districts={provider.coverage_districts}
                  baseArea={provider.base_area_name || '-'}
                />
              )}
              {hasWorkshop && (
                <WorkshopLocationMap
                  lat={provider.workshop_latitude}
                  lon={provider.workshop_longitude}
                  workshopAddress={provider.workshop_address}
                  providerName={provider.display_name}
                />
              )}
            </Section>
          )}

          <Section title={`Ulasan Pelanggan (${provider.reviews.length})`}>
            {provider.reviews.length === 0 ? (
              <p className="p-5 bg-surface border border-hairline rounded-md text-sm text-ink-soft text-center">
                Belum ada ulasan. Ulasan hanya bisa ditulis pelanggan setelah pesanannya selesai.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {provider.reviews.map((rev) => (
                  <li key={rev.id} className="p-3.5 bg-surface border border-hairline rounded-md flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-ink">{rev.buyer_name}</span>
                      <span className="text-ink-soft">{rev.created_at}</span>
                    </div>
                    <div className="flex items-center gap-0.5" aria-label={`Nilai ${rev.rating} dari 5`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <StarIcon key={n} className={`w-3.5 h-3.5 ${n <= rev.rating ? 'text-amber-500' : 'text-hairline'}`} filled={n <= rev.rating} />
                      ))}
                    </div>
                    {rev.comment && <p className="text-sm text-ink-soft leading-relaxed">{rev.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <aside className="flex flex-col gap-3">
          <h2 className="text-base font-bold text-ink uppercase tracking-wider pb-1 border-b border-hairline flex items-center gap-2">
            <ClockIcon className="w-4 h-4 text-brick" />
            Jam Operasional
          </h2>
          {provider.schedules.length === 0 ? (
            <p className="p-4 bg-surface border border-hairline rounded-md text-xs text-ink-soft">
              Penyedia belum menetapkan jam buka tetap. Waktu pengerjaan disepakati lewat penawaran.
            </p>
          ) : (
            <dl className="bg-surface border border-hairline rounded-md divide-y divide-hairline text-sm">
              {scheduleByDay.map(({ day, windows }) => (
                <div key={day} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-ink font-medium">{DAY_NAMES[day]}</dt>
                  <dd className={`tabular-nums ${windows.length ? 'text-ink' : 'text-ink-soft'}`}>
                    {windows.length ? windows.map((w) => `${w.start_time}–${w.end_time}`).join(', ') : 'Tutup'}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <p className="text-[11px] text-ink-soft">Waktu dalam WIB.</p>
        </aside>
      </div>

      <PhotoPreviewModal
        isOpen={Boolean(preview)}
        onClose={() => setPreview(null)}
        photoUrl={preview?.image_url}
        title={preview?.title}
        caption={preview?.description}
        roleText="Portofolio"
      />
    </div>
  );
};
