import React, { useState, useEffect, useId } from 'react';
import { SearchBar } from '../../components/catalog/SearchBar';
import { CategoryChips } from '../../components/catalog/CategoryChips';
import { ServiceCard } from '../../components/catalog/ServiceCard';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { fetchAreas, fetchCategories, fetchServices } from '../../api/catalog';
import { useToast } from '../../context/ToastContext';
import { messages } from '../../messages';

export const HomePage = ({ onNavigate }) => {
  const toast = useToast();
  const areaSelectId = useId();
  const [areas, setAreas] = useState([]);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedAreaId, setSelectedAreaId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      try {
        const [areasData, categoriesData, servicesData] = await Promise.all([
          fetchAreas(),
          fetchCategories(),
          fetchServices(),
        ]);
        if (isMounted) {
          setAreas(areasData);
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

  const processSteps = [
    {
      title: 'Temukan Layanan & Wilayah',
      desc: 'Pilih jasa berdasarkan keahlian dan kecamatan yang melayani alamat Anda.',
    },
    {
      title: 'Tanyakan Kebutuhan Langsung',
      desc: 'Jelaskan kendala atau kerusakan secara privat kepada satu mitra pilihan.',
    },
    {
      title: 'Sepakati Penawaran Tertulis',
      desc: 'Tinjau rincian jasa, transport, dan bahan sebelum jadwal pengerjaan dikunci.',
    },
    {
      title: 'Bayar Setelah Pekerjaan Selesai',
      desc: 'Selesaikan pembayaran langsung kepada mitra setelah hasil kerja Anda setujui.',
    },
  ];

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-5 pt-2">
        <div className="max-w-2xl flex flex-col gap-2">
          <h1 className="fluid-display font-bold text-ink tracking-tight">
            Cari teknisi dan perajin lokal dengan biaya yang jelas sejak awal.
          </h1>
          <p className="text-sm sm:text-base text-ink-soft leading-relaxed">
            Bandingkan keahlian mitra di sekitar Kota Bogor, kirim pertanyaan langsung, dan kunci jadwal hanya setelah penawaran tertulis Anda setujui.
          </p>
        </div>

        <SearchBar
          areas={areas}
          categories={categories}
          initialArea={selectedAreaId}
          onSearch={handleSearchSubmit}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-ink">Kategori Jasa</h2>
        <CategoryChips
          categories={categories}
          selectedCategory={selectedCategoryId}
          countsByCategory={countsByCategory}
          totalCount={services.length}
          onSelectCategory={(catId) => handleFilterChange(selectedAreaId, catId)}
        />
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-hairline">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-ink">
              Penyedia Aktif di {currentAreaName}
            </h2>
            <p className="text-xs sm:text-sm text-ink-soft mt-0.5">
              Mitra terverifikasi yang siap melayani area pilihan Anda.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor={areaSelectId} className="text-xs font-medium text-ink-soft">
              Area:
            </label>
            <select
              id={areaSelectId}
              value={selectedAreaId}
              onChange={(e) => handleFilterChange(e.target.value, selectedCategoryId)}
              className="min-h-[40px] text-sm font-medium px-3 py-1.5 bg-surface border border-border rounded-lg text-ink"
            >
              <option value="">Semua Kecamatan</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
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

      <section className="p-6 sm:p-8 bg-surface border border-hairline rounded-xl flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink">{messages.steps.title}</h2>
            <p className="text-sm text-ink-soft mt-0.5">{messages.steps.subtitle}</p>
          </div>
          <a
            href="/cara-kerja"
            onClick={(e) => {
              if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onNavigate('/cara-kerja');
            }}
            className="text-xs font-semibold text-brick hover:underline shrink-0"
          >
            Pelajari selengkapnya →
          </a>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {processSteps.map((step, idx) => (
            <li key={step.title} className="flex flex-col gap-2 p-4 bg-paper/70 rounded-lg border border-hairline">
              <span className="w-7 h-7 rounded-full bg-brick/12 text-brick text-xs font-bold flex items-center justify-center tabular-nums">
                {idx + 1}
              </span>
              <h3 className="text-sm font-bold text-ink">{step.title}</h3>
              <p className="text-xs text-ink-soft leading-relaxed">{step.desc}</p>
            </li>
          ))}
        </ol>

        <p className="pt-3 border-t border-hairline text-xs text-ink-soft">
          <strong className="text-ink">Catatan:</strong> {messages.disclaimer.payment}
        </p>
      </section>
    </div>
  );
};
