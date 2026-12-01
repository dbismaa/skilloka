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
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
            Cari Jasa di Sekitarmu
          </h1>
          <p className="text-sm text-ink-soft">
            Temukan tukang, teknisi, dan perajin terpercaya yang melayani kecamatan Anda.
          </p>
        </div>

        <SearchBar
          areas={areas}
          cities={cities}
          categories={categories}
          initialArea={selectedAreaId}
          onSearch={handleSearchSubmit}
        />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink uppercase tracking-wider">Kategori Jasa Populer</h2>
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-hairline">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Penyedia Aktif di {currentAreaName}
            </h2>
            <p className="text-xs text-ink-soft">
Layanan dari mitra yang sudah disetujui dan melayani wilayah ini.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-soft">Ganti area:</span>
            <select
              value={selectedAreaId}
              onChange={(e) => handleFilterChange(e.target.value, selectedCategoryId)}
              className="text-xs font-semibold px-2.5 py-1.5 bg-surface border border-hairline rounded-md text-ink"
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

      <section className="p-6 bg-surface border border-hairline rounded-md flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-bold text-ink">{messages.steps.title}</h2>
          <p className="text-xs text-ink-soft">{messages.steps.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="flex flex-col gap-2 p-3.5 bg-paper rounded-md border border-hairline">
            <span className="text-xs font-bold text-brick tracking-wider uppercase">Langkah 1</span>
            <h3 className="text-sm font-bold text-ink">{messages.steps.step1Title}</h3>
            <p className="text-xs text-ink-soft leading-relaxed">{messages.steps.step1Desc}</p>
          </div>

          <div className="flex flex-col gap-2 p-3.5 bg-paper rounded-md border border-hairline">
            <span className="text-xs font-bold text-brick tracking-wider uppercase">Langkah 2</span>
            <h3 className="text-sm font-bold text-ink">{messages.steps.step2Title}</h3>
            <p className="text-xs text-ink-soft leading-relaxed">{messages.steps.step2Desc}</p>
          </div>

          <div className="flex flex-col gap-2 p-3.5 bg-paper rounded-md border border-hairline">
            <span className="text-xs font-bold text-brick tracking-wider uppercase">Langkah 3</span>
            <h3 className="text-sm font-bold text-ink">{messages.steps.step3Title}</h3>
            <p className="text-xs text-ink-soft leading-relaxed">{messages.steps.step3Desc}</p>
          </div>

          <div className="flex flex-col gap-2 p-3.5 bg-paper rounded-md border border-hairline">
            <span className="text-xs font-bold text-brick tracking-wider uppercase">Langkah 4</span>
            <h3 className="text-sm font-bold text-ink">{messages.steps.step4Title}</h3>
            <p className="text-xs text-ink-soft leading-relaxed">{messages.steps.step4Desc}</p>
          </div>
        </div>

        <div className="pt-3 border-t border-hairline text-xs text-ink-soft">
          <span className="font-semibold text-ink">Catatan penting: </span>
          <span>{messages.disclaimer.payment}</span>
        </div>
      </section>
    </div>
  );
};
