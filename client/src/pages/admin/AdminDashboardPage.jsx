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
  XIcon,
} from '../../components/common/Icons';
import { formatRupiah, formatDateTimeWib, serviceModeLabels } from '../../messages';

export const AdminDashboardPage = ({ onNavigate }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('bookings');
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const [selectedDispute, setSelectedDispute] = useState(null);
  const [resolutionStatus, setResolutionStatus] = useState('resolved');
  const [resolutionNote, setResolutionNote] = useState('');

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

  const handleResolveDispute = async (e) => {
    e.preventDefault();
    if (!selectedDispute) return;
    if (resolutionNote.trim().length < 10) {
      showToast('Catatan putusan minimal 10 karakter.');
      return;
    }

    setActionLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/disputes/${selectedDispute.id}/resolve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Id': '7',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          status: resolutionStatus,
          resolution_note: resolutionNote.trim(),
        }),
      });

      if (res.ok) {
        showToast('Putusan sengketa berhasil diterbitkan!');
        setSelectedDispute(null);
        setResolutionNote('');
        loadData();
      } else {
        const err = await res.json();
        showToast(err.message || 'Gagal menerbitkan putusan');
      }
    } catch (e) {
      showToast('Gagal memproses penyelesaian sengketa');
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

  const disputeCategoryLabels = {
    poor_quality: 'Kualitas Buruk / Tidak Sesuai',
    technician_absent: 'Teknisi Tidak Hadir',
    extra_charge_dispute: 'Sengketa Biaya Tambahan',
    additional_damage: 'Kerusakan Baru Pada Barang',
    other: 'Masalah Lainnya',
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
          <span className={`text-2xl font-bold tabular-nums mt-1 ${metrics.active_disputes > 0 ? 'text-brick' : 'text-ink'}`}>
            {metrics.active_disputes}
          </span>
          <span className="text-[11px] text-leaf font-semibold mt-2">
            {metrics.active_disputes === 0 ? 'Kondisi aman' : 'Perlu atensi'}
          </span>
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
          onClick={() => setActiveTab('disputes')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'disputes'
              ? 'border-brick text-brick'
              : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          Pusat Resolusi Komplain ({data?.disputes?.filter(d => d.dispute_status === 'open').length || metrics.active_disputes})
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
                        {b.booking_code || b.id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink line-clamp-1 max-w-[220px]">
                        {b.service_title_snapshot || b.service?.title}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold block">{b.buyer?.full_name}</span>
                        <span className="text-ink-soft">{b.buyer?.phone}</span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold block">{b.provider_name_snapshot || b.provider?.display_name}</span>
                        <span className="text-ink-soft">{b.provider?.base_area?.name}</span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="px-2 py-0.5 rounded bg-paper border border-hairline text-ink-soft">
                          {serviceModeLabels[b.service_mode_snapshot || b.service?.service_mode] || b.service_mode_snapshot}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={b.booking_status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-brick tabular-nums">
                        {formatRupiah(b.current_amount || b.total_amount)}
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
      ) : activeTab === 'disputes' ? (
        <div className="flex flex-col gap-4">
          {(!data?.disputes || data.disputes.length === 0) ? (
            <div className="bg-surface border border-hairline rounded-lg p-10 text-center flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-paper flex items-center justify-center text-leaf border border-hairline">
                <CheckCircleIcon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-ink">Tidak Ada Sengketa Aktif</h3>
              <p className="text-xs text-ink-soft max-w-md">
                Seluruh transaksi pelanggan dan mitra berjalan lancar tanpa laporan komplain yang membutuhkan mediasi admin.
              </p>
            </div>
          ) : (
            <div className="bg-surface border border-hairline rounded-lg overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-ink">
                  <thead className="bg-paper text-xs uppercase font-bold text-ink-soft border-b border-hairline">
                    <tr>
                      <th className="px-4 py-3">ID Sengketa</th>
                      <th className="px-4 py-3">No. Booking</th>
                      <th className="px-4 py-3">Pelapor (Pelanggan)</th>
                      <th className="px-4 py-3">Kategori Komplain</th>
                      <th className="px-4 py-3">Kronologi Masalah</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-center">Aksi Mediasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {data.disputes.map((d) => (
                      <tr key={d.id} className="hover:bg-paper/40 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-xs tabular-nums text-ink">
                          #{d.id}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink font-semibold">
                          #{d.booking?.booking_code || d.booking_id}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className="font-semibold block">{d.opener?.full_name}</span>
                          <span className="text-ink-soft">{d.opener?.phone}</span>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-brick">
                          {disputeCategoryLabels[d.dispute_category] || d.dispute_category}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-soft max-w-xs truncate" title={d.description}>
                          {d.description}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            d.dispute_status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : d.dispute_status === 'rejected'
                              ? 'bg-hairline text-ink-soft'
                              : 'bg-brick text-white'
                          }`}>
                            {d.dispute_status === 'resolved' ? 'SELESAI' : d.dispute_status === 'rejected' ? 'DITOLAK' : 'MENUNGGU MEDIASI'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {d.dispute_status === 'open' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDispute(d);
                                setResolutionNote('');
                                setResolutionStatus('resolved');
                              }}
                              className="px-2.5 py-1 text-xs font-semibold bg-brick text-white hover:bg-brick/90 rounded transition-colors"
                            >
                              Beri Putusan
                            </button>
                          ) : (
                            <span className="text-[11px] text-ink-soft">
                              Telah diputus
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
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

      {selectedDispute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-sm"
            onClick={() => setSelectedDispute(null)}
          />
          <div className="relative w-full max-w-lg bg-surface border border-hairline rounded-lg p-6 shadow-2xl flex flex-col gap-4 z-10 animate-fade-in">
            <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
              <div>
                <h3 className="text-base font-bold text-ink">Putusan Mediasi Sengketa #{selectedDispute.id}</h3>
                <p className="text-xs text-ink-soft mt-0.5">
                  Pelapor: {selectedDispute.opener?.full_name} • Pesanan #{selectedDispute.booking_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDispute(null)}
                className="p-1 rounded text-ink-soft hover:text-ink"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-paper rounded border border-hairline text-xs">
              <span className="font-bold text-ink block mb-1">Kronologi dari Pelanggan:</span>
              <p className="text-ink-soft leading-relaxed italic">
                "{selectedDispute.description}"
              </p>
            </div>

            {selectedDispute.booking?.media && selectedDispute.booking.media.length > 0 && (
              <div className="p-3 bg-paper rounded border border-hairline space-y-2">
                <span className="font-bold text-xs text-ink block">Bukti Pengerjaan Fisik Teknisi ({selectedDispute.booking.media.length} Foto):</span>
                <div className="grid grid-cols-2 gap-2">
                  {selectedDispute.booking.media.map((m) => (
                    <div key={m.id} className="border border-hairline bg-surface p-1 rounded space-y-1">
                      <div className="aspect-video bg-hairline/20 overflow-hidden">
                        <img
                          src={m.file_url || m.file_private_path}
                          alt={m.caption || 'Bukti'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="text-[10px] text-ink-soft flex items-center justify-between px-1">
                        <span className="font-bold uppercase text-brick">{m.media_role === 'before' ? 'Sebelum' : 'Sesudah'}</span>
                        <span className="truncate">{m.caption || '-'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleResolveDispute} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-ink">Keputusan Administrator:</label>
                <select
                  value={resolutionStatus}
                  onChange={(e) => setResolutionStatus(e.target.value)}
                  className="w-full p-2 text-xs bg-paper border border-hairline rounded font-medium text-ink"
                >
                  <option value="resolved">Sengketa Diselesaikan (Pengembalian / Kompromi Disepakati)</option>
                  <option value="rejected">Komplain Ditolak (Klaim Pelanggan Tidak Berdasar)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-ink">Catatan Putusan Resmi Platform (Min. 10 Karakter):</label>
                <textarea
                  rows={4}
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="Instruksi mediasi: kompensasi, arahan pengerjaan ulang, atau alasan penolakan komplain..."
                  className="w-full p-2.5 text-xs bg-paper border border-hairline rounded resize-none"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setSelectedDispute(null)}
                >
                  Batal
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  type="submit"
                  loading={actionLoading}
                >
                  Terbitkan Putusan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
