import React, { useState, useEffect } from 'react';
import { ServiceCard } from '../../components/catalog/ServiceCard';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { Button } from '../../components/common/Button';
import {
  FilterIcon,
  XIcon,
  SearchIcon,
  HomeIcon,
  StoreIcon,
  PhoneIcon,
  MapPinIcon,
  WrenchIcon,
  CheckIcon,
} from '../../components/common/Icons';
import { fetchAreas, fetchCategories, fetchServices } from '../../api/catalog';
import { useToast } from '../../context/ToastContext';
import { serviceModeLabels, messages } from '../../messages';

export const CatalogPage = ({ searchParams = {}, onNavigate }) => {
  const toast = useToast();
  const [areas, setAreas] = useState([]);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [keyword, setKeyword] = useState(searchParams.q || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.kategori || '');
  const [selectedArea, setSelectedArea] = useState(searchParams.area || '');
  const [selectedMode, setSelectedMode] = useState(searchParams.mode || '');
  const [availableOnly, setAvailableOnly] = useState(false);
  // Titik lokasi pengguna ({ lat, lng }) saat mode "Terdekat dari saya" aktif
  const [geo, setGeo] = useState(null);
  const [locating, setLocating] = useState(false);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      setLoading(true);
      try {
        const [areasData, categoriesData, servicesData] = await Promise.all([
          fetchAreas(),
          fetchCategories(),
          fetchServices({
            keyword,
            category_id: selectedCategory,
            area_id: selectedArea,
            service_mode: selectedMode,
            lat: geo ? geo.lat : null,
            lng: geo ? geo.lng : null,
          }),
        ]);

        if (isMounted) {
          setAreas(areasData);
          setCategories(categoriesData);
          let filtered = servicesData;
          if (availableOnly) {
            filtered = filtered.filter((s) => s.provider && s.provider.is_available);
          }
          setServices(filtered);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setServices([]);
          setLoading(false);
          toast.error(err.message || 'Gagal memuat katalog layanan.');
        }
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, [keyword, selectedCategory, selectedArea, selectedMode, availableOnly, geo]);

  // Minta lokasi ke browser, lalu katalog dimuat ulang dan diurutkan dari mitra terdekat
  const handleToggleNearest = () => {
    if (geo) {
      setGeo(null);
      return;
    }
    if (!navigator.geolocation) {
      toast.error('Browser ini tidak mendukung deteksi lokasi.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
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

  const handleApplyFilter = async () => {
    setMobileDrawerOpen(false);
    setLoading(true);
    try {
      const results = await fetchServices({
        keyword,
        category_id: selectedCategory,
        area_id: selectedArea,
        service_mode: selectedMode,
        lat: geo ? geo.lat : null,
        lng: geo ? geo.lng : null,
      });
      let filtered = results;
      if (availableOnly) {
        filtered = filtered.filter((s) => s.provider && s.provider.is_available);
      }
      setServices(filtered);
    } catch (err) {
      setServices([]);
      toast.error(err.message || 'Gagal memuat daftar layanan.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilter = async () => {
    setKeyword('');
    setSelectedCategory('');
    setSelectedArea('');
    setSelectedMode('');
    setAvailableOnly(false);
    setMobileDrawerOpen(false);
    setLoading(true);
    try {
      const results = await fetchServices({ lat: geo ? geo.lat : null, lng: geo ? geo.lng : null });
      setServices(results);
    } catch (err) {
      setServices([]);
      toast.error(err.message || 'Gagal memuat daftar layanan.');
    } finally {
      setLoading(false);
    }
  };

  const activeFiltersCount = [
    Boolean(selectedCategory),
    Boolean(selectedArea),
    Boolean(selectedMode),
    Boolean(availableOnly),
    Boolean(keyword),
  ].filter(Boolean).length;

  const renderModeSelector = (isMobile = false) => (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={() => setSelectedMode('')}
        className={`w-full text-left p-2.5 rounded-md border text-xs transition-colors flex items-center justify-between ${
          selectedMode === ''
            ? 'bg-paper border-brick text-ink font-bold shadow-[inset_2px_0_0_0_#C2410C]'
            : 'bg-surface border-hairline text-ink-soft hover:bg-paper/50'
        }`}
      >
        <span>Semua Mode Layanan</span>
        {selectedMode === '' && <CheckIcon className="w-4 h-4 text-brick" />}
      </button>

      <button
        type="button"
        onClick={() => setSelectedMode('onsite')}
        className={`w-full text-left p-2.5 rounded-md border text-xs transition-colors flex items-start gap-2.5 ${
          selectedMode === 'onsite'
            ? 'bg-paper border-brick text-ink font-bold shadow-[inset_2px_0_0_0_#C2410C]'
            : 'bg-surface border-hairline text-ink-soft hover:bg-paper/50'
        }`}
      >
        <div className="w-5 h-5 rounded bg-brick/10 text-brick flex items-center justify-center shrink-0 mt-0.5">
          <HomeIcon className="w-3.5 h-3.5" />
        </div>
        <div className="flex flex-col flex-1">
          <span className="text-ink font-semibold">Panggilan (Onsite)</span>
          <span className="text-[11px] text-ink-soft font-normal">Mitra datang ke lokasi rumah Anda</span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => setSelectedMode('workshop')}
        className={`w-full text-left p-2.5 rounded-md border text-xs transition-colors flex items-start gap-2.5 ${
          selectedMode === 'workshop'
            ? 'bg-paper border-brick text-ink font-bold shadow-[inset_2px_0_0_0_#C2410C]'
            : 'bg-surface border-hairline text-ink-soft hover:bg-paper/50'
        }`}
      >
        <div className="w-5 h-5 rounded bg-brick/10 text-brick flex items-center justify-center shrink-0 mt-0.5">
          <StoreIcon className="w-3.5 h-3.5" />
        </div>
        <div className="flex flex-col flex-1">
          <span className="text-ink font-semibold">Kios (Workshop)</span>
          <span className="text-[11px] text-ink-soft font-normal">Pelanggan membawa barang ke kios mitra</span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => setSelectedMode('remote')}
        className={`w-full text-left p-2.5 rounded-md border text-xs transition-colors flex items-start gap-2.5 ${
          selectedMode === 'remote'
            ? 'bg-paper border-brick text-ink font-bold shadow-[inset_2px_0_0_0_#C2410C]'
            : 'bg-surface border-hairline text-ink-soft hover:bg-paper/50'
        }`}
      >
        <div className="w-5 h-5 rounded bg-brick/10 text-brick flex items-center justify-center shrink-0 mt-0.5">
          <PhoneIcon className="w-3.5 h-3.5" />
        </div>
        <div className="flex flex-col flex-1">
          <span className="text-ink font-semibold">Jarak Jauh (Remote)</span>
          <span className="text-[11px] text-ink-soft font-normal">Layanan konsultasi atau pengerjaan daring</span>
        </div>
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">Katalog Layanan Jasa</h1>
        <p className="text-sm text-ink-soft">
          Menampilkan penyedia lokal berdasarkan keahlian dan wilayah layanan di Kota Bogor.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-surface border border-hairline rounded-md">
        <div className="relative flex-1">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleApplyFilter()}
            placeholder="Cari kata kunci atau jenis servis..."
            className="w-full min-h-[44px] pl-10 pr-3 py-2 text-sm text-ink bg-paper/60 border border-border focus:border-brick rounded-md transition-colors placeholder:text-ink-soft/70 focus-visible:outline-2 focus-visible:outline-brick"
          />
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-soft">
            <SearchIcon className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            onClick={() => setMobileDrawerOpen(true)}
            className="md:hidden flex-1 sm:flex-initial"
          >
            <FilterIcon className="w-4 h-4" />
            <span>Saringan Layanan</span>
            {activeFiltersCount > 0 && (
              <span className="ml-1 w-5 h-5 rounded-full bg-brick text-white text-[11px] font-bold flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={handleApplyFilter}
            className="hidden sm:inline-flex"
          >
            Terapkan
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        <aside className="hidden md:flex flex-col gap-4 p-4 bg-surface border border-hairline rounded-md sticky top-20 shadow-none">
          <div className="flex flex-col gap-1 pb-3 border-b border-hairline">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-ink tracking-wider uppercase">
                LEMBAR SARINGAN JASA
              </span>
              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetFilter}
                  className="text-xs text-brick hover:underline font-semibold"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-ink-soft">
              <span className="inline-block w-2 h-2 rounded-full bg-brick" />
              <span>POS WILAYAH: KOTA BOGOR</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink flex items-center gap-1.5">
              <MapPinIcon className="w-3.5 h-3.5 text-brick" />
              <span>Pilihan Kecamatan</span>
            </label>
            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-xs text-ink bg-paper/60 border border-border rounded-md focus:border-brick"
            >
              <option value="">Semua Kecamatan (Area Pilot)</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink flex items-center gap-1.5">
              <WrenchIcon className="w-3.5 h-3.5 text-brick" />
              <span>Kategori Keahlian</span>
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-xs text-ink bg-paper/60 border border-border rounded-md focus:border-brick"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <label className="text-xs font-bold text-ink">
              Mode Pelaksanaan Layanan
            </label>
            {renderModeSelector(false)}
          </div>

          <div className="pt-2 border-t border-hairline">
            <button
              type="button"
              onClick={() => setAvailableOnly(!availableOnly)}
              className={`w-full p-2.5 rounded-md border text-xs flex items-center justify-between transition-colors ${
                availableOnly
                  ? 'bg-leaf/10 border-leaf text-leaf font-semibold'
                  : 'bg-paper border-hairline text-ink-soft hover:text-ink'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    availableOnly ? 'bg-leaf animate-pulse' : 'bg-border'
                  }`}
                />
                <span>Hanya yang siap terima order</span>
              </div>
              {availableOnly && <CheckIcon className="w-3.5 h-3.5 text-leaf" />}
            </button>
          </div>

          <div className="pt-3 border-t border-dashed border-border flex flex-col gap-2">
            <Button variant="primary" size="sm" onClick={handleApplyFilter} className="w-full">
              Terapkan Saringan
            </Button>
            {activeFiltersCount > 0 && (
              <Button variant="subtle" size="sm" onClick={handleResetFilter} className="w-full text-xs">
                Hapus Saringan
              </Button>
            )}
          </div>
        </aside>

        <section className="md:col-span-3 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-hairline text-xs text-ink-soft">
            <span>
              Menampilkan <b className="text-ink font-semibold tabular-nums">{services.length}</b> layanan tersedia
              {geo && ', diurutkan dari yang terdekat'}
            </span>
            <button
              type="button"
              onClick={handleToggleNearest}
              disabled={locating}
              aria-pressed={Boolean(geo)}
              className={`min-h-[36px] px-3 py-1.5 rounded-md border text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                geo
                  ? 'bg-brick border-brick text-white'
                  : 'bg-surface border-border text-ink hover:border-brick hover:text-brick'
              }`}
            >
              <MapPinIcon className="w-3.5 h-3.5" />
              <span>{locating ? 'Mencari lokasi...' : geo ? 'Terdekat dari saya: aktif' : 'Terdekat dari saya'}</span>
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <LoadingSkeleton count={6} />
            </div>
          ) : services.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {services.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  onSelect={(id) => onNavigate && onNavigate(`/jasa/${id}`)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Layanan tidak ditemukan"
              description="Tidak ada penyedia yang cocok dengan kombinasi filter Anda. Silakan coba pilih kecamatan sekitar atau ganti kategori."
              actionLabel="Reset Semua Filter"
              onAction={handleResetFilter}
            />
          )}
        </section>
      </div>

      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative ml-auto w-full max-w-xs bg-surface h-full p-5 overflow-y-auto flex flex-col justify-between shadow-xl">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1 pb-3 border-b border-hairline">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink tracking-wider uppercase">
                    LEMBAR SARINGAN JASA
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="p-1 rounded text-ink-soft hover:text-ink"
                  >
                    <XIcon className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-ink-soft">
                  <span className="inline-block w-2 h-2 rounded-full bg-brick" />
                  <span>POS WILAYAH: KOTA BOGOR</span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <MapPinIcon className="w-3.5 h-3.5 text-brick" />
                  <span>Kecamatan</span>
                </label>
                <select
                  value={selectedArea}
                  onChange={(e) => setSelectedArea(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm text-ink bg-paper/60 border border-border rounded-md"
                >
                  <option value="">Semua Kecamatan</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <WrenchIcon className="w-3.5 h-3.5 text-brick" />
                  <span>Kategori Jasa</span>
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm text-ink bg-paper/60 border border-border rounded-md"
                >
                  <option value="">Semua Kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <label className="text-xs font-bold text-ink">
                  Mode Pelaksanaan Layanan
                </label>
                {renderModeSelector(true)}
              </div>

              <div className="pt-2 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => setAvailableOnly(!availableOnly)}
                  className={`w-full p-2.5 rounded-md border text-xs flex items-center justify-between transition-colors ${
                    availableOnly
                      ? 'bg-leaf/10 border-leaf text-leaf font-semibold'
                      : 'bg-paper border-hairline text-ink-soft hover:text-ink'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        availableOnly ? 'bg-leaf animate-pulse' : 'bg-border'
                      }`}
                    />
                    <span>Hanya yang siap terima order</span>
                  </div>
                  {availableOnly && <CheckIcon className="w-3.5 h-3.5 text-leaf" />}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-dashed border-border flex flex-col gap-2 mt-4">
              <Button variant="primary" size="md" onClick={handleApplyFilter} className="w-full">
                Terapkan Saringan
              </Button>
              {activeFiltersCount > 0 && (
                <Button variant="subtle" size="sm" onClick={handleResetFilter} className="w-full text-xs">
                  Hapus Saringan
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
