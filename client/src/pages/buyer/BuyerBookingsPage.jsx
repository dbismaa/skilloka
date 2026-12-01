import React, { useState, useEffect } from 'react';
import { Button } from '../../components/common/Button';
import { StatusPill } from '../../components/common/StatusPill';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import {
  ReceiptIcon,
  ClockIcon,
  MapPinIcon,
  ArrowRightIcon,
  StoreIcon,
  CheckCircleIcon,
  StarIcon,
} from '../../components/common/Icons';
import { fetchBookings } from '../../api/buyer';
import { formatRupiah, formatDateTimeWib, serviceModeLabels } from '../../messages';

const ACTIVE_STATUSES = ['confirmed', 'on_the_way', 'in_progress', 'awaiting_buyer_approval', 'disputed'];

export const BuyerBookingsPage = ({ onNavigate }) => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const data = await fetchBookings();
        if (isMounted) {
          setBookings(data);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setErrorMsg(err.message || 'Gagal memuat daftar pesanan.');
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  const filteredBookings = bookings.filter((b) => {
    if (activeTab === 'active') {
      return ACTIVE_STATUSES.includes(b.status);
    }
    if (activeTab === 'completed') {
      return b.status === 'completed';
    }
    if (activeTab === 'cancelled') {
      return b.status === 'cancelled';
    }
    return true;
  });

  const counts = {
    all: bookings.length,
    active: bookings.filter((b) => ACTIVE_STATUSES.includes(b.status)).length,
    completed: bookings.filter((b) => b.status === 'completed').length,
    cancelled: bookings.filter((b) => b.status === 'cancelled').length,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brick mb-1">
            <ReceiptIcon className="w-4 h-4" />
            <span>Pusat Transaksi & SPK</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Daftar Pesanan Saya
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Pantau status pengerjaan, kesepakatan lembar kerja SPK, dan riwayat pesanan jasa Anda.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => onNavigate && onNavigate('/permintaan')}>
            Permintaan Saya
          </Button>
          <Button variant="secondary" onClick={() => onNavigate && onNavigate('/jasa')}>
            Cari Jasa Lain
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-hairline overflow-x-auto pb-px">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'all'
              ? 'border-brick text-brick'
              : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          Semua ({counts.all})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'active'
              ? 'border-brick text-brick'
              : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          Sedang Berjalan ({counts.active})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('completed')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'completed'
              ? 'border-brick text-brick'
              : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          Selesai ({counts.completed})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cancelled')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'cancelled'
              ? 'border-brick text-brick'
              : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          Dibatalkan ({counts.cancelled})
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col gap-4">
          <LoadingSkeleton lines={4} />
          <LoadingSkeleton lines={4} />
        </div>
      ) : errorMsg ? (
        <ErrorState message={errorMsg} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          icon={ReceiptIcon}
          title="Belum Ada Pesanan"
          description={
            activeTab === 'all'
              ? 'Pesanan terbit setelah Anda menyetujui penawaran mitra. Lihat "Permintaan Saya" untuk permintaan yang masih menunggu penawaran.'
              : 'Tidak ada pesanan pada filter status ini.'
          }
          actionLabel="Eksplor Katalog Jasa"
          onAction={() => onNavigate && onNavigate('/jasa')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredBookings.map((booking) => {
            const modeText = serviceModeLabels[booking.service_mode_snapshot] || booking.service_mode_snapshot;
            const amount = Number(booking.current_amount || 0);

            return (
              <div
                key={booking.id}
                className="bg-surface border border-hairline rounded-lg p-5 flex flex-col justify-between gap-5 hover:border-border transition-colors shadow-sm"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 border-b border-hairline/60 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink bg-paper px-2 py-0.5 rounded border border-hairline tabular-nums">
                        {booking.booking_code}
                      </span>
                      <span className="text-xs text-ink-soft px-2 py-0.5 bg-paper rounded">
                        {modeText}
                      </span>
                    </div>
                    <StatusPill status={booking.status} />
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-ink leading-snug">
                      {booking.service_title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-ink-soft mt-1">
                      <StoreIcon className="w-3.5 h-3.5 text-brick shrink-0" />
                      <span className="font-medium text-ink">
                        {booking.provider?.display_name || 'Mitra'}
                      </span>
                      {booking.provider?.base_area_name && booking.provider.base_area_name !== '-' && (
                        <>
                          <span>•</span>
                          <span>{booking.provider.base_area_name}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="bg-paper/70 rounded-md p-3 flex flex-col gap-1.5 text-xs text-ink-soft border border-hairline/40">
                    <div className="flex items-center gap-2">
                      <ClockIcon className="w-3.5 h-3.5 text-ink-soft shrink-0" />
                      <span>
                        Jadwal: <strong className="text-ink font-semibold tabular-nums">{formatDateTimeWib(booking.planned_start_at)}</strong>
                      </span>
                    </div>
                    {booking.status === 'awaiting_buyer_approval' && (
                      <div className="text-turmeric font-semibold">Mitra mengajukan selesai. Periksa hasilnya dan konfirmasi.</div>
                    )}
                    {booking.address_snapshot && (
                      <div className="flex items-start gap-2">
                        <MapPinIcon className="w-3.5 h-3.5 text-brick shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{booking.address_snapshot}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pt-3 border-t border-hairline/60">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-ink-soft block font-medium">
                      Total Biaya SPK
                    </span>
                    <span className="text-lg font-bold text-brick tabular-nums">
                      {formatRupiah(amount)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="primary"
                      onClick={() => onNavigate && onNavigate(`/pesanan/${booking.id}`)}
                      className="inline-flex items-center gap-1.5 text-xs px-3.5 py-2"
                    >
                      <span>Buka Lembar Kerja</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
