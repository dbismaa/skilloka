import React, { useState, useEffect } from 'react';
import { Button } from '../../components/common/Button';
import { StatusPill } from '../../components/common/StatusPill';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import {
  StoreIcon,
  ReceiptIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  ClockIcon,
  MapPinIcon,
  ArrowRightIcon,
  SearchIcon,
  CheckIcon,
} from '../../components/common/Icons';
import { formatRupiah, formatDateTimeWib, serviceModeLabels } from '../../messages';

export const AdminDashboardPage = ({ onNavigate }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('bookings');
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/admin/dashboard', {
        headers: { 'X-Admin-Id': '7', 'Accept': 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setData(json.data);
        }
      }
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleApproveProvider = async (providerId) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/providers/${providerId}/approve`, {
        method: 'POST',
        headers: { 'X-Admin-Id': '7', 'Accept': 'application/json' },
      });
      if (res.ok) {
        showToast('Mitra berhasil disetujui & diverifikasi!');
        loadData();
      }
    } catch (e) {
    } finally {
      setActionLoading(false);
    }
  };

  const metrics = data?.metrics || {
    total_providers: 5,
    pending_onboarding: 0,
    total_services: 6,
    total_bookings: 2,
    active_disputes: 0,
    total_gmv: 250000,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-ink text-white px-4 py-3 rounded shadow-lg text-sm font-semibold flex items-center gap-2 border border-hairline animate-fade-in">
          <CheckCircleIcon className="w-5 h-5 text-leaf" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brick mb-1">
            <span className="w-2 h-2 rounded-full bg-brick" />
            <span>Pusat Kendali Operasional</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Panel Administrator
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Pengawasan alur transaksi, moderasi onboarding kios mitra, dan jaminan kepatuhan platform.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => onNavigate && onNavigate('/')}>
            Lihat Beranda Pelanggan
          </Button>
          <Button variant="primary" onClick={() => onNavigate && onNavigate('/mitra')}>
            Lihat Kios Mitra
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-surface border border-hairline rounded-lg p-4 flex flex-col justify-between">
          <span className="text-xs text-ink-soft font-medium">Total Mitra</span>
          <span className="text-2xl font-bold text-ink tabular-nums mt-1">{metrics.total_providers}</span>
          <span className="text-[11px] text-ink-soft mt-2">Terdaftar resmi</span>
        </div>
        <div className="bg-surface border border-hairline rounded-lg p-4 flex flex-col justify-between">
          <span className="text-xs text-ink-soft font-medium">Antrean Mitra</span>
          <span className={`text-2xl font-bold tabular-nums mt-1 ${metrics.pending_onboarding > 0 ? 'text-brick' : 'text-ink'}`}>
            {metrics.pending_onboarding}
          </span>
          <span className="text-[11px] text-ink-soft mt-2">Verifikasi berkas</span>
        </div>
        <div className="bg-surface border border-hairline rounded-lg p-4 flex flex-col justify-between">
          <span className="text-xs text-ink-soft font-medium">Layanan Listing</span>
          <span className="text-2xl font-bold text-ink tabular-nums mt-1">{metrics.total_services}</span>
          <span className="text-[11px] text-ink-soft mt-2">Katalog aktif</span>
        </div>
        <div className="bg-surface border border-hairline rounded-lg p-4 flex flex-col justify-between">
          <span className="text-xs text-ink-soft font-medium">Total Booking</span>
          <span className="text-2xl font-bold text-ink tabular-nums mt-1">{metrics.total_bookings}</span>
          <span className="text-[11px] text-ink-soft mt-2">Seluruh transaksi</span>
        </div>
        <div className="bg-surface border border-hairline rounded-lg p-4 flex flex-col justify-between">
          <span className="text-xs text-ink-soft font-medium">Sengketa / Komplain</span>
          <span className="text-2xl font-bold text-ink tabular-nums mt-1">{metrics.active_disputes}</span>
          <span className="text-[11px] text-leaf font-semibold mt-2">Kondisi aman</span>
        </div>
        <div className="bg-surface border border-hairline rounded-lg p-4 flex flex-col justify-between">
          <span className="text-xs text-ink-soft font-medium">Estimasi GMV</span>
          <span className="text-lg font-bold text-brick tabular-nums mt-1">{formatRupiah(metrics.total_gmv)}</span>
          <span className="text-[11px] text-ink-soft mt-2">Order selesai</span>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-hairline pb-px overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('bookings')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'bookings'
              ? 'border-brick text-brick'
              : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          Monitoring Pesanan & SPK
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('onboarding')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'onboarding'
              ? 'border-brick text-brick'
              : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          Antrean Onboarding Mitra ({metrics.pending_onboarding})
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col gap-4">
          <LoadingSkeleton lines={4} />
          <LoadingSkeleton lines={4} />
        </div>
      ) : activeTab === 'bookings' ? (
        <div className="flex flex-col gap-4">
          <div className="bg-surface border border-hairline rounded-lg overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-ink">
                <thead className="bg-paper text-xs uppercase font-bold text-ink-soft border-b border-hairline">
                  <tr>
                    <th className="px-4 py-3">Kode SPK</th>
                    <th className="px-4 py-3">Layanan</th>
                    <th className="px-4 py-3">Pelanggan</th>
                    <th className="px-4 py-3">Penyedia</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Biaya</th>
                    <th className="px-4 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {(data?.recent_bookings || []).map((b) => (
                    <tr key={b.id} className="hover:bg-paper/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-xs tabular-nums text-ink">
                        {b.booking_code}
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink line-clamp-1 max-w-[220px]">
                        {b.service_title_snapshot}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold block">{b.buyer?.full_name}</span>
                        <span className="text-ink-soft">{b.buyer?.phone}</span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold block">{b.provider_name_snapshot}</span>
                        <span className="text-ink-soft">{b.provider?.base_area?.name}</span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="px-2 py-0.5 rounded bg-paper border border-hairline text-ink-soft">
                          {serviceModeLabels[b.service_mode_snapshot] || b.service_mode_snapshot}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={b.booking_status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-brick tabular-nums">
                        {formatRupiah(b.current_amount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => onNavigate && onNavigate(`/pesanan/${b.id}`)}
                          className="px-2.5 py-1 text-xs font-semibold bg-paper hover:bg-hairline rounded border border-hairline transition-colors text-ink"
                        >
                          Lihat SPK
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {(!data?.pending_providers || data.pending_providers.length === 0) ? (
            <div className="bg-surface border border-hairline rounded-lg p-10 text-center flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-paper flex items-center justify-center text-leaf border border-hairline">
                <CheckCircleIcon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-ink">Semua Mitra Telah Diverifikasi</h3>
              <p className="text-xs text-ink-soft max-w-md">
                Tidak ada antrean pendaftaran mitra baru saat ini. Seluruh penyedia aktif telah terverifikasi identitas dan cakupan wilayahnya.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.pending_providers.map((p) => (
                <div key={p.user_id} className="bg-surface border border-hairline rounded-lg p-5 flex flex-col justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-brick uppercase tracking-wider block mb-1">
                      Menunggu Persetujuan
                    </span>
                    <h3 className="text-base font-bold text-ink">{p.display_name}</h3>
                    <p className="text-xs text-ink-soft mt-1">{p.bio || 'Tidak ada deskripsi singkat.'}</p>
                    <div className="mt-3 text-xs text-ink-soft flex flex-col gap-1">
                      <span>Pemilik: <strong className="text-ink">{p.user?.full_name}</strong> ({p.user?.phone})</span>
                      <span>Pangkalan: <strong className="text-ink">{p.base_area?.name || 'Bogor'}</strong></span>
                      <span>Pengalaman: <strong className="text-ink">{p.experience_years || 0} tahun</strong></span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-3 border-t border-hairline">
                    <Button
                      variant="primary"
                      disabled={actionLoading}
                      onClick={() => handleApproveProvider(p.user_id)}
                      className="text-xs px-3 py-1.5"
                    >
                      Setujui & Aktifkan
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
