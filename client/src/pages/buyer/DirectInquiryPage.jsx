import React, { useState, useEffect } from 'react';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { AlertModal } from '../../components/common/AlertModal';
import { useToast } from '../../context/ToastContext';
import { ArrowLeftIcon, MapPinIcon, InfoIcon, ShieldCheckIcon, ClockIcon } from '../../components/common/Icons';
import { fetchServiceDetail } from '../../api/catalog';
import { fetchUserAddresses, createInquiry } from '../../api/buyer';
import { serviceModeLabels, messages } from '../../messages';

export const DirectInquiryPage = ({ serviceId = 101, onNavigate }) => {
  const toast = useToast();
  const [service, setService] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [brief, setBrief] = useState('');
  const [desiredDate, setDesiredDate] = useState('2026-11-12');
  const [desiredTimeSlot, setDesiredTimeSlot] = useState('Pagi (08:00 - 12:00 WIB)');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [alertModal, setAlertModal] = useState({ isOpen: false, title: '', message: '' });

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const [servData, addrData] = await Promise.all([
          fetchServiceDetail(serviceId),
          fetchUserAddresses(),
        ]);
        if (isMounted) {
          setService(servData);
          setAddresses(addrData);
          if (addrData.length > 0) {
            setSelectedAddressId(String(addrData[0].id));
          }
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setErrorMsg(err.message || 'Gagal memuat data formulir.');
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [serviceId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!brief.trim()) {
      setAlertModal({
        isOpen: true,
        title: 'Uraian Kerusakan Diperlukan',
        message: 'Silakan tuliskan kronologi atau deskripsi kebutuhan Anda sebelum mengirimkan formulir.',
      });
      return;
    }

    if (service.service_mode === 'onsite' && !selectedAddressId) {
      setAlertModal({
        isOpen: true,
        title: 'Alamat Rumah Wajib',
        message: 'Layanan panggilan ke rumah (onsite) wajib memilih alamat tersimpan yang memiliki titik koordinat peta.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const selectedAddrObj = addresses.find((a) => String(a.id) === String(selectedAddressId));
      const res = await createInquiry({
        service_id: service.id,
        service_title: service.title,
        service_mode: service.service_mode,
        provider: service.provider,
        address_id: selectedAddressId || null,
        address: selectedAddrObj || null,
        brief,
        desired_date: desiredDate,
        desired_time_slot: desiredTimeSlot,
      });

      toast.success('Pertanyaan layanan berhasil dikirim langsung kepada mitra!');
      if (onNavigate) {
        // Penawaran baru ada setelah mitra membalas; sementara itu lanjutkan ke percakapan dengan mitra
        if (res.latest_offer_id) {
          onNavigate(`/penawaran/${res.latest_offer_id}`);
        } else if (res.conversation_id) {
          onNavigate(`/pesan/${res.conversation_id}`);
        } else {
          onNavigate('/pesanan');
        }
      }
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim pertanyaan.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto flex flex-col gap-4 animate-pulse">
        <div className="w-32 h-6 bg-hairline rounded" />
        <div className="w-full h-40 bg-hairline rounded-md" />
        <div className="w-full h-64 bg-hairline rounded-md" />
      </div>
    );
  }

  if (errorMsg || !service) {
    return (
      <div className="max-w-md mx-auto text-center py-12 flex flex-col gap-3">
        <p className="text-sm text-rust-red font-semibold">{errorMsg || 'Layanan tidak ditemukan'}</p>
        <Button variant="secondary" onClick={() => onNavigate && onNavigate('/jasa')}>
          Kembali ke Pencarian
        </Button>
      </div>
    );
  }

  const isOnsite = service.service_mode === 'onsite';
  const isWorkshop = service.service_mode === 'workshop';
  const modeLabel = serviceModeLabels[service.service_mode] || service.service_mode;

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={() => onNavigate && onNavigate(`/jasa/${service.id}`)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Detail Layanan</span>
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-brick">
            FORMULIR PERTANYAAN LAYANAN LANGSUNG
          </span>
          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500 text-ink">
            DEMO
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
          Tanyakan Kebutuhan ke Penyedia
        </h1>
        <p className="text-xs text-ink-soft">
          Pertanyaan dikirimkan langsung dan privat kepada satu mitra terpilih. Bukan pengumuman terbuka ke publik.
        </p>
      </div>

      <div className="p-4 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs text-ink-soft font-semibold">Layanan yang Ditanyakan:</span>
          <span className="text-base font-bold text-ink">{service.title}</span>
          <span className="text-xs text-ink-soft">
            Penyedia: <b className="text-ink">{service.provider.display_name}</b> ({service.provider.base_area_name})
          </span>
        </div>
        <span className="px-2.5 py-1 rounded text-xs font-semibold bg-paper text-ink border border-hairline self-start sm:self-auto">
          {modeLabel}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5 bg-surface border border-hairline rounded-md p-5 sm:p-6">
        {isOnsite && (
          <div className="flex flex-col gap-2 pb-4 border-b border-hairline">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-ink flex items-center gap-1">
                <MapPinIcon className="w-4 h-4 text-brick" />
                <span>Pilih Alamat Rumah Anda (Wajib Onsite)</span>
                <span className="text-rust-red">*</span>
              </label>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/alamat')}
                className="text-xs text-brick hover:underline font-semibold"
              >
                + Kelola Buku Alamat
              </button>
            </div>

            {addresses.length > 0 ? (
              <div className="flex flex-col gap-2">
                <select
                  value={selectedAddressId}
                  onChange={(e) => setSelectedAddressId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-ink bg-paper/60 border border-border rounded-md focus:border-brick"
                >
                  {addresses.map((addr) => (
                    <option key={addr.id} value={addr.id}>
                      {addr.label} &bull; {addr.full_address} ({addr.area_name})
                    </option>
                  ))}
                </select>

                <div className="p-3 bg-paper rounded border border-hairline text-xs text-ink-soft flex items-start gap-2">
                  <ShieldCheckIcon className="w-4 h-4 text-leaf shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    Alamat lengkap dan koordinat presisi rumah Anda <b>tidak akan dibuka</b> kepada penyedia sebelum pesanan disetujui (status Terkonfirmasi).
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-paper rounded border border-hairline text-xs text-ink-soft flex flex-col gap-2">
                <p>Anda belum menyimpan alamat dengan pin peta.</p>
                <Button variant="secondary" size="sm" onClick={() => onNavigate && onNavigate('/alamat')}>
                  Tambah Alamat Sekarang
                </Button>
              </div>
            )}
          </div>
        )}

        {isWorkshop && (
          <div className="p-4 bg-paper rounded-md border border-hairline text-xs text-ink flex flex-col gap-1.5">
            <div className="flex items-center gap-2 font-bold text-ink">
              <MapPinIcon className="w-4 h-4 text-brick" />
              <span>Layanan di Kios Usaha (Workshop)</span>
            </div>
            <p className="text-ink-soft leading-relaxed">
              Anda tidak perlu memasukkan alamat rumah. Pelanggan akan membawa barang ke kios mitra resmi di: <b className="text-ink">{service.workshop_address}</b>.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-bold text-ink flex items-center gap-1">
            <span>Uraian Kerusakan / Permintaan Spesifik</span>
            <span className="text-rust-red">*</span>
          </label>
          <textarea
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            rows={4}
            required
            placeholder="Jelaskan kondisi barang, gejala kerusakan, merk, atau model barang yang ingin diperbaiki..."
            className="w-full px-3.5 py-2.5 text-sm text-ink bg-paper/60 border border-border focus:border-brick rounded-md transition-colors placeholder:text-ink-soft/70 focus-visible:outline-2 focus-visible:outline-brick"
          />
          <span className="text-xs text-ink-soft">
            Makin jelas kronologi yang Anda tuliskan, makin akurat rincian penawaran biaya yang disiapkan mitra.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-ink">Perkiraan Tanggal Diinginkan</label>
            <input
              type="date"
              value={desiredDate}
              onChange={(e) => setDesiredDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm text-ink bg-paper/60 border border-border rounded-md"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-ink">Pilihan Waktu Kunjungan / Bertemu</label>
            <select
              value={desiredTimeSlot}
              onChange={(e) => setDesiredTimeSlot(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm text-ink bg-paper/60 border border-border rounded-md"
            >
              <option value="Pagi (08:00 - 12:00 WIB)">Pagi (08:00 - 12:00 WIB)</option>
              <option value="Siang (13:00 - 17:00 WIB)">Siang (13:00 - 17:00 WIB)</option>
              <option value="Sore (17:00 - 20:00 WIB)">Sore (17:00 - 20:00 WIB)</option>
            </select>
          </div>
        </div>

        <div className="p-3 bg-paper rounded border border-hairline text-xs text-ink-soft flex items-start gap-2">
          <InfoIcon className="w-4 h-4 text-brick shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {messages.disclaimer.payment} Setelah formulir ini dikirim, mitra akan memeriksa ketersediaan jadwal dan menerbitkan rincian biaya resmi untuk Anda setujui.
          </p>
        </div>

        <div className="pt-2 border-t border-hairline flex justify-end">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={submitting}
            className="w-full sm:w-auto px-8"
          >
            {submitting ? 'Mengirim...' : 'Kirim Pertanyaan Layanan'}
          </Button>
        </div>
      </form>

      <AlertModal
        isOpen={alertModal.isOpen}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() => setAlertModal({ isOpen: false, title: '', message: '' })}
      />
    </div>
  );
};
