import React, { useState, useEffect } from 'react';
import { SearchBar } from '../../components/catalog/SearchBar';
import { CategoryChips } from '../../components/catalog/CategoryChips';
import { ServiceCard } from '../../components/catalog/ServiceCard';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { AreaOptions } from '../../components/catalog/AreaOptions';
import { Button } from '../../components/common/Button';
import { MapIcon } from '../../components/common/Icons';
import { fetchAreas, fetchCities, fetchCategories, fetchServices } from '../../api/catalog';
import { useToast } from '../../context/ToastContext';
import { messages } from '../../messages';

export const HomePage = ({ onNavigate }) => {
  const toast = useToast();
  const [areas, setAreas] = useState([]);
  const [cities, setCities] = useState([]);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedAreaId, setSelectedAreaId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      try {
        const [areasData, citiesData, categoriesData, servicesData] = await Promise.all([
          fetchAreas(),
          fetchCities(),
          fetchCategories(),
          fetchServices(),
        ]);
        if (isMounted) {
          setAreas(areasData);
          setCities(citiesData);
          setCategories(categoriesData);
          setServices(servicesData);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setLoading(false);
          toast.error(err.message || 'Gagal memuat katalog layanan.');
        }
      }
    };
    init();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleFilterChange = async (areaId, categoryId) => {
    setLoading(true);
    setSelectedAreaId(areaId);
    setSelectedCategoryId(categoryId);
    try {
      const results = await fetchServices({
        area_id: areaId,
        category_id: categoryId || '',
      });
      setServices(results);
    } catch (err) {
      setServices([]);
      toast.error(err.message || 'Gagal memuat daftar layanan.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (filterValues) => {
    if (onNavigate) {
      const params = new URLSearchParams();
      if (filterValues.keyword) params.set('q', filterValues.keyword);
      if (filterValues.category_id) params.set('kategori', filterValues.category_id);
      if (filterValues.area_id) params.set('area', filterValues.area_id);
      if (filterValues.service_mode) params.set('mode', filterValues.service_mode);
      onNavigate(`/jasa?${params.toString()}`);
    }
  };

  const selectedAreaObj = areas.find((a) => String(a.id) === String(selectedAreaId));
  const currentAreaName = selectedAreaObj ? selectedAreaObj.name : 'Semua Kecamatan';

  const countsByCategory = {};
  for (const s of services) {
    if (s.category_id) {
      countsByCategory[s.category_id] = (countsByCategory[s.category_id] || 0) + 1;
    }
  }

  return (
    <div className="flex flex-col gap-10 animate-fade-in-up">
      <section>
        <div className="relative rounded-2xl overflow-hidden bg-forest-deep min-h-[320px] sm:min-h-[390px] flex items-center">
          <img
            src="/images/services/photo-1581578731548-c64695cc6952.jpg"
            alt=""
            className="absolute inset-0 w-full h-full object-cover object-[65%_center]"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-forest-dark/88 via-forest-dark/60 to-forest-dark/10" />
          <div className="relative z-10 px-6 sm:px-10 lg:px-14 py-12 pb-20 sm:pb-24 max-w-2xl flex flex-col gap-4">
            <span className="self-start px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white text-xs font-medium">
              Jasa lokal di sekitar Anda
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-white tracking-[-0.025em] leading-[1.12]">
              Temukan penyedia jasa tepercaya di dekat rumah
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-lg">
              Servis elektronik, permak, kebersihan, sampai perbaikan rumah. Lihat rincian biaya lebih dulu, baru sepakati pesanan.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Button variant="primary" onClick={() => onNavigate && onNavigate('/jasa')}>
                Cari Jasa
              </Button>
              <Button
                variant="secondary"
                className="!bg-white/10 !border-white/40 !text-white hover:!bg-white/20 backdrop-blur-sm"
                onClick={() => onNavigate && onNavigate('/jasa?tampilan=peta')}
              >
                <MapIcon className="w-4 h-4" />
                <span>Lihat di Peta</span>
              </Button>
            </div>
          </div>
        </div>

        <div className="-mt-12 sm:-mt-14 relative z-30 px-3 sm:px-8 lg:px-14">
          <SearchBar areas={areas} cities={cities} categories={categories} initialArea={selectedAreaId} onSearch={handleSearchSubmit} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-bold text-forest-dark tracking-[-0.02em]">Kategori Jasa</h2>
        </div>
        <CategoryChips
          categories={categories}
          selectedCategory={selectedCategoryId}
          countsByCategory={countsByCategory}
          totalCount={services.length}
          onSelectCategory={(catId) => handleFilterChange(selectedAreaId, catId)}
        />
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-hairline">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-forest-dark tracking-[-0.02em]">
              Layanan di {currentAreaName}
            </h2>
            <p className="text-xs text-sage-muted mt-0.5">
              Layanan dari mitra yang sudah disetujui dan melayani wilayah ini.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-sage-muted">Ganti area:</span>
            <select
              value={selectedAreaId}
              onChange={(e) => handleFilterChange(e.target.value, selectedCategoryId)}
              aria-label="Ganti area"
              className="text-sm font-medium px-3.5 min-h-[38px] bg-white border border-hairline-strong rounded-full text-forest-dark hover:border-forest/40 transition-colors"
            >
              <option value="">Semua Kecamatan</option>
              <AreaOptions areas={areas} cities={cities} />
            </select>
            <Button variant="secondary" size="sm" onClick={() => onNavigate && onNavigate(`/jasa?tampilan=peta${selectedAreaId ? `&area=${selectedAreaId}` : ''}`)}>
              <MapIcon className="w-4 h-4" />
              <span>Lihat di peta</span>
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <LoadingSkeleton count={3} />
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
            title={messages.empty.noServicesInArea}
            description={messages.empty.noServicesSuggestion}
            actionLabel="Tampilkan Semua Kecamatan"
            onAction={() => handleFilterChange('', null)}
          />
        )}
      </section>

      <section className="p-5 sm:p-7 bg-sage-pastel/85 border border-hairline rounded-2xl flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg sm:text-xl font-bold text-forest-dark tracking-[-0.02em]">{messages.steps.title}</h2>
          <p className="text-xs sm:text-sm text-sage-muted">{messages.steps.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-surface flex flex-col h-full gap-2 p-5">
            <span className="text-xs font-medium text-forest tabular-nums">01 &bull; Cari</span>
            <h3 className="text-[15px] font-semibold text-forest-dark">{messages.steps.step1Title}</h3>
            <p className="text-xs text-sage-muted leading-relaxed">{messages.steps.step1Desc}</p>
          </div>

          <div className="card-surface flex flex-col h-full gap-2 p-5">
            <span className="text-xs font-medium text-forest tabular-nums">02 &bull; Tanya</span>
            <h3 className="text-[15px] font-semibold text-forest-dark">{messages.steps.step2Title}</h3>
            <p className="text-xs text-sage-muted leading-relaxed">{messages.steps.step2Desc}</p>
          </div>

          <div className="card-surface flex flex-col h-full gap-2 p-5">
            <span className="text-xs font-medium text-forest tabular-nums">03 &bull; Sepakat</span>
            <h3 className="text-[15px] font-semibold text-forest-dark">{messages.steps.step3Title}</h3>
            <p className="text-xs text-sage-muted leading-relaxed">{messages.steps.step3Desc}</p>
          </div>

          <div className="card-surface flex flex-col h-full gap-2 p-5">
            <span className="text-xs font-medium text-forest tabular-nums">04 &bull; Selesai</span>
            <h3 className="text-[15px] font-semibold text-forest-dark">{messages.steps.step4Title}</h3>
            <p className="text-xs text-sage-muted leading-relaxed">{messages.steps.step4Desc}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-hairline-strong/60 text-xs text-sage-muted">
          <span className="font-semibold text-forest-dark">Catatan penting: </span>
          <span>{messages.disclaimer.payment}</span>
        </div>
      </section>
    </div>
  );
};
