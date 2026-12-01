import React, { useState, useEffect, useRef } from 'react';
import { ServiceCard } from '../../components/catalog/ServiceCard';
import { AreaOptions } from '../../components/catalog/AreaOptions';
import { NearbyServicesMap } from '../../components/map/NearbyServicesMap';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { Pagination } from '../../components/common/Pagination';
import { Button } from '../../components/common/Button';
import {
  FilterIcon,
  XIcon,
  SearchIcon,
  MapPinIcon,
  WrenchIcon,
  CheckIcon,
  ListIcon,
  MapIcon,
  ColumnsIcon,
} from '../../components/common/Icons';
import { fetchAreas, fetchCities, fetchCategories, searchServices } from '../../api/catalog';
import { useToast } from '../../context/ToastContext';
import { serviceModeLabels } from '../../messages';

const SORT_OPTIONS = [
  { value: 'latest', label: 'Terbaru' },
  { value: 'nearest', label: 'Terdekat' },
  { value: 'lowest_price', label: 'Harga Terendah' },
  { value: 'highest_price', label: 'Harga Tertinggi' },
  { value: 'rating', label: 'Rating Tertinggi' },
];
const VIEWS = [
  { value: 'list', label: 'Daftar', icon: ListIcon },
  { value: 'map', label: 'Peta', icon: MapIcon },
  { value: 'split', label: 'Daftar + Peta', icon: ColumnsIcon, desktopOnly: true },
];
const MODE_HINTS = {
  onsite: 'Mitra datang ke lokasi Anda',
  workshop: 'Anda membawa barang ke kios mitra',
  remote: 'Dikerjakan secara daring',
};
const MAP_PAGE_SIZE = 60;

/** Filter katalog <-> query string, mis. /jasa?q=ac&kota=20&area=201&min=50000&urut=rating&tampilan=peta */
const fromParams = (sp) => ({
  q: sp.q || '',
  category: sp.kategori || '',
  city: sp.kota || '',
  area: sp.area || '',
  mode: sp.mode || '',
  min: sp.min || '',
  max: sp.max || '',
  available: sp.tersedia === '1',
  sort: SORT_OPTIONS.some((o) => o.value === sp.urut) && sp.urut !== 'nearest' ? sp.urut : 'latest',
  page: Math.max(1, parseInt(sp.hal, 10) || 1),
  view: sp.tampilan === 'peta' ? 'map' : sp.tampilan === 'gabung' ? 'split' : 'list',
});

const toQuery = (f) => {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.category) p.set('kategori', f.category);
  if (f.city) p.set('kota', f.city);
  if (f.area) p.set('area', f.area);
  if (f.mode) p.set('mode', f.mode);
  if (f.min) p.set('min', f.min);
  if (f.max) p.set('max', f.max);
  if (f.available) p.set('tersedia', '1');
  if (f.sort !== 'latest' && f.sort !== 'nearest') p.set('urut', f.sort);
  if (f.page > 1 && f.view === 'list') p.set('hal', f.page);
  if (f.view === 'map') p.set('tampilan', 'peta');
  if (f.view === 'split') p.set('tampilan', 'gabung');
  return p.toString();
};

const digitsOnly = (v) => String(v).replace(/\D/g, '').slice(0, 10);

export const CatalogPage = ({ searchParams = {}, onNavigate }) => {
  const toast = useToast();
  const [areas, setAreas] = useState([]);
  const [cities, setCities] = useState([]);
  const [categories, setCategories] = useState([]);

  const [filters, setFilters] = useState(() => fromParams(searchParams));
  const [keywordDraft, setKeywordDraft] = useState(filters.q);
  const [minDraft, setMinDraft] = useState(filters.min);
  const [maxDraft, setMaxDraft] = useState(filters.max);

  // Lokasi pengguna tidak ditaruh di URL (tautan yang dibagikan tidak membawa posisi orang lain)
  const [geo, setGeo] = useState(null);
  const [locating, setLocating] = useState(false);
  const [bounds, setBounds] = useState(null);

  const [result, setResult] = useState({ items: [], total: 0, page: 1, lastPage: 1 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [fitKey, setFitKey] = useState(0);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const requestId = useRef(0);

  const showsMap = filters.view !== 'list';
  const update = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  useEffect(() => {
    Promise.all([fetchAreas(), fetchCities(), fetchCategories()])
      .then(([a, c, k]) => {
        setAreas(a);
        setCities(c);
        setCategories(k);
      })
      .catch((err) => toast.error(err.message || 'Gagal memuat pilihan filter.'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Alamat halaman mengikuti filter agar hasil pencarian bisa di-bookmark / dibagikan
  useEffect(() => {
    const query = toQuery(filters);
    window.history.replaceState({}, '', query ? `/jasa?${query}` : '/jasa');
  }, [filters]);

  useEffect(() => {
    const id = ++requestId.current;
    setLoading(true);
    searchServices({
      keyword: filters.q,
      category_id: filters.category,
      city_id: filters.city,
      area_id: filters.area,
      service_mode: filters.mode,
      min_price: filters.min,
      max_price: filters.max,
      available: filters.available,
      sort: filters.sort,
      page: showsMap ? 1 : filters.page,
      per_page: showsMap ? MAP_PAGE_SIZE : '',
      lat: geo ? geo.lat : null,
      lng: geo ? geo.lng : null,
      bounds: showsMap ? bounds : null,
    })
      .then((res) => {
        if (id !== requestId.current) return;
        setResult(res);
        setFailed(false);
        // Pencarian "area peta ini" tidak menggeser peta; pencarian lain menyesuaikan tampilan ke hasil
        if (!bounds) setFitKey((k) => k + 1);
      })
      .catch((err) => {
        if (id !== requestId.current) return;
        setResult({ items: [], total: 0, page: 1, lastPage: 1 });
        setFailed(true);
        toast.error(err.message || 'Gagal memuat katalog layanan.');
      })
      .finally(() => id === requestId.current && setLoading(false));
  }, [filters, geo, bounds, showsMap]); // eslint-disable-line react-hooks/exhaustive-deps

  const requestLocation = (onReady) => {
    if (!navigator.geolocation) {
      toast.error('Browser ini tidak mendukung deteksi lokasi.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setBounds(null);
        onReady();
      },
      (err) => {
        setLocating(false);
        toast.error(
          err.code === 1
            ? 'Izin lokasi ditolak. Izinkan akses lokasi di browser untuk mencari jasa terdekat.'
            : 'Lokasi Anda tidak dapat ditentukan. Coba lagi sebentar.'
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleToggleNearest = () => {
    if (geo) {
      setGeo(null);
      update({ sort: filters.sort === 'nearest' ? 'latest' : filters.sort });
      return;
    }
    requestLocation(() => update({ sort: 'nearest' }));
  };

  const handleSortChange = (value) => {
    if (value === 'nearest' && !geo) requestLocation(() => update({ sort: 'nearest' }));
    else update({ sort: value });
  };

  const applyTextFilters = () => {
    let min = minDraft;
    let max = maxDraft;
    if (min && max && Number(min) > Number(max)) [min, max] = [max, min];
    setMinDraft(min);
    setMaxDraft(max);
    setBounds(null);
    update({ q: keywordDraft.trim(), min, max });
    setMobileDrawerOpen(false);
  };

  const handleReset = () => {
    setKeywordDraft('');
    setMinDraft('');
    setMaxDraft('');
    setBounds(null);
    setFilters((f) => ({ ...fromParams({}), view: f.view, sort: geo ? 'nearest' : 'latest' }));
    setMobileDrawerOpen(false);
  };

  const changeFilter = (patch) => {
    setBounds(null);
    update(patch);
  };

  const cityAreas = filters.city ? areas.filter((a) => String(a.parent_id) === String(filters.city)) : areas;
  const selectedArea = areas.find((a) => String(a.id) === String(filters.area));
  const selectedCity = cities.find((c) => String(c.id) === String(filters.city));
  const place = selectedArea || selectedCity;
  // Titik acuan di peta: posisi pengguna, atau pusat wilayah yang dipilih
  const userPoint = geo
    ? { lat: geo.lat, lng: geo.lng }
    : place && place.center_latitude !== null
    ? { lat: place.center_latitude, lng: place.center_longitude }
    : null;
  const userPointLabel = geo ? 'Lokasi Anda' : place ? `Pusat ${place.name}` : '';

  const activeFiltersCount = [filters.q, filters.category, filters.city, filters.area, filters.mode, filters.min, filters.max, filters.available].filter(Boolean).length;
  const openService = (id) => onNavigate && onNavigate(`/jasa/${id}`);

  const selectClass = 'w-full min-h-[42px] px-3 py-2 text-sm text-forest-dark bg-cream/60 border border-hairline-strong rounded-lg focus:border-forest transition-colors';
  const labelClass = 'text-xs font-medium text-forest-dark flex items-center gap-1.5';

  const renderFilters = (idPrefix) => (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label className={labelClass} htmlFor={`${idPrefix}-kota`}>
          <MapPinIcon className="w-3.5 h-3.5 text-forest" />
          <span>Kota</span>
        </label>
        <select id={`${idPrefix}-kota`} value={filters.city} onChange={(e) => changeFilter({ city: e.target.value, area: '' })} className={selectClass}>
          <option value="">Semua Kota</option>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelClass} htmlFor={`${idPrefix}-area`}>
          Kecamatan
        </label>
        <select id={`${idPrefix}-area`} value={filters.area} onChange={(e) => changeFilter({ area: e.target.value })} className={selectClass}>
          <option value="">{selectedCity ? `Semua kecamatan di ${selectedCity.name}` : 'Semua Kecamatan'}</option>
          <AreaOptions areas={cityAreas} cities={selectedCity ? [selectedCity] : cities} />
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelClass} htmlFor={`${idPrefix}-kategori`}>
          <WrenchIcon className="w-3.5 h-3.5 text-forest" />
          <span>Kategori</span>
        </label>
        <select id={`${idPrefix}-kategori`} value={filters.category} onChange={(e) => changeFilter({ category: e.target.value })} className={selectClass}>
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-xs font-medium text-forest-dark mb-1.5">Cara Layanan</legend>
        {[['', 'Semua cara layanan', ''], ...Object.entries(serviceModeLabels).map(([k, l]) => [k, l, MODE_HINTS[k]])].map(([value, label, hint]) => {
          const active = filters.mode === value;
          return (
            <button
              key={value || 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => changeFilter({ mode: value })}
              className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 ${
                active ? 'bg-sage-pastel/60 border-forest text-forest-dark font-semibold' : 'bg-white border-hairline text-sage-muted hover:bg-cream/60'
              }`}
            >
              <span className="flex flex-col">
                <span className="text-forest-dark font-medium">{label}</span>
                {hint && <span className="text-[11px] text-sage-muted font-normal">{hint}</span>}
              </span>
              {active && <CheckIcon className="w-4 h-4 text-forest shrink-0" />}
            </button>
          );
        })}
      </fieldset>

      <form
        className="flex flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          applyTextFilters();
        }}
      >
        <span className="text-xs font-medium text-forest-dark">Rentang Harga Mulai (Rp)</span>
        <div className="flex items-center gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={minDraft}
            onChange={(e) => setMinDraft(digitsOnly(e.target.value))}
            placeholder="Minimum"
            aria-label="Harga minimum"
            className="w-full min-h-[40px] px-3 py-2 text-sm text-forest-dark bg-cream/60 border border-hairline-strong rounded-lg focus:border-forest tabular-nums"
          />
          <span className="text-sage-muted">–</span>
          <input
            type="text"
            inputMode="numeric"
            value={maxDraft}
            onChange={(e) => setMaxDraft(digitsOnly(e.target.value))}
            placeholder="Maksimum"
            aria-label="Harga maksimum"
            className="w-full min-h-[40px] px-3 py-2 text-sm text-forest-dark bg-cream/60 border border-hairline-strong rounded-lg focus:border-forest tabular-nums"
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" className="w-full">
          Terapkan Harga
        </Button>
      </form>

      <button
        type="button"
        aria-pressed={filters.available}
        onClick={() => changeFilter({ available: !filters.available })}
        className={`w-full p-2.5 rounded-lg border text-xs flex items-center justify-between transition-colors ${
          filters.available ? 'bg-leaf/10 border-leaf text-leaf font-medium' : 'bg-cream border-hairline text-sage-muted hover:text-forest-dark'
        }`}
      >
        <span className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${filters.available ? 'bg-leaf' : 'bg-sage-bar'}`} />
          <span>Hanya mitra yang sedang menerima pesanan</span>
        </span>
        {filters.available && <CheckIcon className="w-3.5 h-3.5 text-leaf" />}
      </button>
    </div>
  );

  const list = loading ? (
    <div className={`grid grid-cols-1 sm:grid-cols-2 ${filters.view === 'split' ? '' : 'lg:grid-cols-3'} gap-5`}>
      <LoadingSkeleton count={6} />
    </div>
  ) : result.items.length > 0 ? (
    <div className={`grid grid-cols-1 sm:grid-cols-2 ${filters.view === 'split' ? '' : 'lg:grid-cols-3'} gap-5`}>
      {result.items.map((service) => (
        <ServiceCard key={service.id} service={service} onSelect={openService} />
      ))}
    </div>
  ) : (
    <EmptyState
      title={failed ? 'Katalog tidak dapat dimuat' : 'Layanan tidak ditemukan'}
      description={
        failed
          ? 'Terjadi gangguan saat mengambil data. Periksa koneksi Anda lalu coba lagi.'
          : bounds
          ? 'Belum ada layanan di area peta yang sedang ditampilkan. Geser atau perkecil peta, lalu cari lagi.'
          : 'Tidak ada layanan yang cocok dengan filter ini. Coba pilih wilayah sekitar atau longgarkan rentang harga.'
      }
      actionLabel={failed ? 'Coba Lagi' : 'Hapus Semua Filter'}
      onAction={failed ? () => setFilters((f) => ({ ...f })) : handleReset}
    />
  );

  const map = (
    <NearbyServicesMap
      services={result.items}
      userPoint={userPoint}
      userPointLabel={userPointLabel}
      fitKey={fitKey}
      loading={loading}
      onSearchArea={setBounds}
      onOpenService={openService}
    />
  );

  return (
    <div className="flex flex-col gap-6 animate-fade-in-up">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em]">Cari Jasa di Sekitar Anda</h1>
        <p className="text-sm text-sage-muted">
          Saring berdasarkan wilayah, kategori, dan harga, atau lihat sebaran penyedia jasa langsung di peta.
        </p>
      </div>

      <form
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-3 card-surface"
        onSubmit={(e) => {
          e.preventDefault();
          applyTextFilters();
        }}
      >
        <div className="relative flex-1">
          <input
            type="search"
            value={keywordDraft}
            onChange={(e) => setKeywordDraft(e.target.value)}
            placeholder="Cari jasa atau nama penyedia, mis. servis AC"
            aria-label="Kata kunci pencarian"
            className="w-full min-h-[42px] pl-10 pr-3 py-2 text-sm text-forest-dark bg-cream/60 border border-hairline-strong focus:border-forest rounded-lg transition-colors placeholder:text-sage-muted/70"
          />
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-sage-muted">
            <SearchIcon className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="md" onClick={() => setMobileDrawerOpen(true)} className="md:hidden flex-1">
            <FilterIcon className="w-4 h-4" />
            <span>Filter</span>
            {activeFiltersCount > 0 && (
              <span className="ml-1 w-5 h-5 rounded-full bg-forest text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">{activeFiltersCount}</span>
            )}
          </Button>
          <Button type="submit" variant="primary" size="md" className="flex-1 sm:flex-initial">
            Cari
          </Button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        <aside className="hidden md:flex flex-col gap-4 p-4 card-surface sticky top-20">
          <div className="flex items-center justify-between pb-3 border-b border-hairline">
            <span className="text-sm font-semibold text-forest-dark">Filter</span>
            {activeFiltersCount > 0 && (
              <button type="button" onClick={handleReset} className="text-xs text-forest hover:underline font-medium">
                Hapus semua
              </button>
            )}
          </div>
          {renderFilters('side')}
        </aside>

        <section className="md:col-span-3 flex flex-col gap-4 min-w-0">
          <div className="flex flex-col gap-3 pb-3 border-b border-hairline">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-sage-muted" aria-live="polite">
                {loading ? (
                  'Memuat layanan…'
                ) : (
                  <>
                    <b className="text-forest-dark font-semibold tabular-nums">{result.total}</b> layanan ditemukan
                    {bounds && showsMap ? ' di area peta ini' : ''}
                    {showsMap && result.total > result.items.length ? `, menampilkan ${result.items.length} teratas` : ''}
                  </>
                )}
              </span>

              <div className="inline-flex rounded-lg border border-hairline-strong overflow-hidden" role="group" aria-label="Tampilan hasil">
                {VIEWS.map(({ value, label, icon: Icon, desktopOnly }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filters.view === value}
                    onClick={() => {
                      if (value === 'list') setBounds(null);
                      setFilters((f) => ({ ...f, view: value, page: 1 }));
                    }}
                    className={`min-h-[36px] px-3 text-xs font-medium items-center gap-1.5 transition-colors border-r border-hairline-strong last:border-r-0 ${
                      desktopOnly ? 'hidden lg:inline-flex' : 'inline-flex'
                    } ${filters.view === value ? 'bg-forest-dark text-white' : 'bg-white text-forest-dark hover:bg-cream'}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleNearest}
                disabled={locating}
                aria-pressed={Boolean(geo)}
                className={`btn-tactile min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 disabled:opacity-60 ${
                  geo ? 'bg-forest border-forest text-white' : 'bg-white border-hairline-strong text-forest-dark hover:border-forest hover:text-forest'
                }`}
              >
                <MapPinIcon className="w-3.5 h-3.5" />
                <span>{locating ? 'Mencari lokasi…' : geo ? 'Memakai lokasi saya' : 'Pakai lokasi saya'}</span>
              </button>

              <label className="flex items-center gap-2 text-xs text-sage-muted ml-auto">
                <span>Urutkan</span>
                <select
                  value={filters.sort}
                  onChange={(e) => handleSortChange(e.target.value)}
                  className="min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-forest-dark bg-white border border-hairline-strong rounded-lg focus:border-forest"
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {filters.view === 'list' && (
            <>
              {list}
              <Pagination
                page={result.page}
                lastPage={result.lastPage}
                disabled={loading}
                onChange={(p) => {
                  setFilters((f) => ({ ...f, page: p }));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="pt-2"
              />
            </>
          )}

          {filters.view === 'map' && (
            <>
              {map}
              {!loading && result.items.length === 0 && list}
            </>
          )}

          {filters.view === 'split' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <div className="lg:sticky lg:top-20 lg:order-2">{map}</div>
              <div className="lg:order-1">{list}</div>
            </div>
          )}
        </section>
      </div>

      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Filter pencarian">
          <div className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in" onClick={() => setMobileDrawerOpen(false)} />
          <div className="relative ml-auto w-full max-w-xs bg-white h-full p-5 overflow-y-auto flex flex-col gap-4 shadow-floating animate-drawer-in">
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <span className="text-sm font-semibold text-forest-dark">Filter</span>
              <button type="button" onClick={() => setMobileDrawerOpen(false)} className="p-2 -m-2 rounded text-sage-muted hover:text-forest-dark" aria-label="Tutup filter">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            {renderFilters('drawer')}
            <div className="pt-4 border-t border-sage-pastel flex flex-col gap-2 mt-auto">
              <Button variant="primary" size="md" onClick={applyTextFilters} className="w-full">
                Lihat {loading ? '' : result.total} Layanan
              </Button>
              {activeFiltersCount > 0 && (
                <Button variant="subtle" size="sm" onClick={handleReset} className="w-full text-xs">
                  Hapus Semua Filter
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
