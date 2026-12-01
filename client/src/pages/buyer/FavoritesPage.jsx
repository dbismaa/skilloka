import React, { useState, useEffect, useCallback } from 'react';
import { ServiceCard } from '../../components/catalog/ServiceCard';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { HeartIcon } from '../../components/common/Icons';
import { fetchFavorites } from '../../api/catalog';

/** Halaman "Tersimpan": layanan yang ditandai favorit oleh pengguna. */
export const FavoritesPage = ({ onNavigate }) => {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const load = useCallback(async () => {
    try {
      setServices(await fetchFavorites());
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memuat layanan tersimpan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="flex flex-col gap-6 animate-fade-in-up">
      <div className="flex flex-col gap-1 border-b border-hairline pb-5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-forest">
          <HeartIcon className="w-4 h-4" filled />
          <span>Tersimpan</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em]">Layanan Tersimpan</h1>
        <p className="text-sm text-sage-muted">Layanan yang Anda simpan untuk dibandingkan atau dipesan nanti.</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <LoadingSkeleton count={3} />
        </div>
      ) : errorMsg ? (
        <ErrorState message={errorMsg} onRetry={load} />
      ) : services.length === 0 ? (
        <EmptyState
          title="Belum ada layanan tersimpan"
          description="Tekan ikon hati pada kartu layanan untuk menyimpannya di sini."
          actionLabel="Cari Jasa"
          onAction={() => onNavigate && onNavigate('/jasa')}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              onSelect={(id) => onNavigate && onNavigate(`/jasa/${id}`)}
              onFavoriteChange={(id, saved) => !saved && setServices((list) => list.filter((s) => s.id !== id))}
            />
          ))}
        </div>
      )}
    </div>
  );
};
