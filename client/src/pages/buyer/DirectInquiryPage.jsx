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
import { serviceModeLabels, messages, formatDateWib } from '../../messages';

const TIME_SLOTS = [
  { label: 'Pagi (08:00 - 12:00 WIB)', start: '08:00', end: '12:00' },
  { label: 'Siang (13:00 - 17:00 WIB)', start: '13:00', end: '17:00' },
  { label: 'Sore (17:00 - 20:00 WIB)', start: '17:00', end: '20:00' },
];
const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

/** Tanggal hari ini + n hari dalam format YYYY-MM-DD (WIB). */
const wibDate = (addDays = 0) => new Date(Date.now() + 7 * 3600000 + addDays * 86400000).toISOString().slice(0, 10);
/** 1 = Senin ... 7 = Minggu untuk tanggal YYYY-MM-DD. */
const weekdayOf = (ymd) => {
  const d = new Date(`${ymd}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};

/**
 * Ketersediaan mitra pada satu tanggal, dihitung dari jadwal mingguan & tanggal libur yang dikirim API.
 * Aturan yang sama diperiksa ulang oleh server saat permintaan dikirim.
 */
function availabilityOn(ymd, provider) {
  const schedules = (provider.schedules || []).filter((s) => s.is_active);
  const allSchedules = provider.schedules || [];
  const windows = schedules.filter((s) => Number(s.weekday) === weekdayOf(ymd));
  const flexible = allSchedules.length === 0; // mitra belum mengatur jadwal: tidak dibatasi jam
  const closed = !flexible && windows.length === 0;
  const slots = TIME_SLOTS.map((slot) => {
    const startAt = new Date(`${ymd}T${slot.start}:00+07:00`);
    const endAt = new Date(`${ymd}T${slot.end}:00+07:00`);
    const inHours = flexible || windows.some((w) => w.start_time < slot.end && slot.start < w.end_time);
    const onLeave = (provider.unavailabilities || []).some((u) => new Date(u.starts_at) <= endAt && new Date(u.ends_at) >= startAt);
    const past = endAt.getTime() < Date.now();
    return { ...slot, available: inHours && !onLeave && !past, reason: past ? 'sudah lewat' : onLeave ? 'mitra libur' : !inHours ? 'di luar jam buka' : '' };
  });
  return { flexible, closed, windows, slots };
}

export const DirectInquiryPage = ({ serviceId, onNavigate }) => {
  const toast = useToast();
  const [service, setService] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [brief, setBrief] = useState('');
  const [desiredDate, setDesiredDate] = useState(() => wibDate(1));
  const [desiredTimeSlot, setDesiredTimeSlot] = useState(TIME_SLOTS[0].label);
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

    if (brief.trim().length < 10) {
      setAlertModal({ isOpen: true, title: 'Uraian Terlalu Singkat', message: 'Jelaskan kebutuhan Anda minimal 10 karakter agar mitra bisa menyiapkan penawaran.' });
      return;
    }

    if (service.service_mode === 'onsite' && !selectedAddressId) {
      setAlertModal({
        isOpen: true,
        title: 'Alamat Diperlukan',
        message: 'Layanan panggilan memerlukan alamat tujuan. Tambahkan alamat di Buku Alamat terlebih dahulu.',
      });
      return;
    }

    const chosen = availabilityOn(desiredDate, service.provider).slots.find((s) => s.label === desiredTimeSlot);
    if (!chosen || !chosen.available) {
      setAlertModal({
        isOpen: true,
        title: 'Waktu Tidak Tersedia',
        message: 'Mitra tidak tersedia pada tanggal atau waktu yang dipilih. Pilih tanggal atau waktu lain yang ditandai tersedia.',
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

      toast.success('Permintaan terkirim ke mitra. Anda akan mendapat notifikasi saat penawaran masuk.');
      // Penawaran baru ada setelah mitra membalas; status permintaan dipantau di halaman "Permintaan Saya"
      if (onNavigate) onNavigate(res.latest_offer_id ? `/penawaran/${res.latest_offer_id}` : '/permintaan');
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim pertanyaan.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto flex flex-col gap-4 animate-pulse">
        <div className="w-32 h-6 bg-sage-pastel rounded" />
        <div className="w-full h-40 bg-sage-pastel rounded-md" />
        <div className="w-full h-64 bg-sage-pastel rounded-md" />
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
  const availability = availabilityOn(desiredDate, service.provider);
  const openDays = [1, 2, 3, 4, 5, 6, 7].filter((d) => (service.provider.schedules || []).some((s) => s.is_active && Number(s.weekday) === d));
  const upcomingLeave = (service.provider.unavailabilities || []).slice(0, 3);
  const selectedSlot = availability.slots.find((s) => s.label === desiredTimeSlot);
  const canSubmit = Boolean(selectedSlot && selectedSlot.available) && service.is_public && service.provider.is_available;

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={() => onNavigate && onNavigate(`/jasa/${service.id}`)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest-dark transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Detail Layanan</span>
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-forest">Permintaan Layanan</span>
        <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em]">
          Ajukan Permintaan ke Mitra
        </h1>
        <p className="text-xs sm:text-sm text-sage-muted">
          Permintaan dikirim hanya kepada mitra ini. Mitra akan membalas dengan penawaran berisi rincian biaya dan jadwal.
        </p>
      </div>

      <div className="p-4 sm:p-5 card-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs text-sage-muted">Layanan yang Ditanyakan</span>
          <span className="text-base font-semibold text-forest-dark">{service.title}</span>
          <span className="text-xs text-sage-muted">
            Penyedia: <span className="font-medium text-forest-dark">{service.provider.display_name}</span> ({service.provider.base_area_name})
          </span>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-cream text-forest-dark border border-hairline self-start sm:self-auto">
          {modeLabel}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5 card-surface p-5">
        {isOnsite && (
          <div className="flex flex-col gap-2 pb-4 border-b border-sage-pastel">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-forest-dark flex items-center gap-1">
                <MapPinIcon className="w-4 h-4 text-forest" />
                <span>Alamat Tujuan</span>
                <span className="text-rust-red">*</span>
              </label>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/alamat')}
                className="text-xs text-forest hover:underline font-semibold"
              >
                + Kelola Buku Alamat
              </button>
            </div>

            {addresses.length > 0 ? (
              <div className="flex flex-col gap-2">
                <select
                  value={selectedAddressId}
                  onChange={(e) => setSelectedAddressId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-forest-dark bg-cream/60 border border-sage-bar rounded-md focus:border-forest"
                >
                  {addresses.map((addr) => (
                    <option key={addr.id} value={addr.id}>
                      {addr.label} &bull; {addr.full_address} ({addr.area_name})
                    </option>
                  ))}
                </select>

                <div className="p-3 bg-cream rounded border border-sage-pastel text-xs text-sage-muted flex items-start gap-2">
                  <ShieldCheckIcon className="w-4 h-4 text-leaf shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    Sebelum Anda menyetujui penawaran, mitra hanya melihat kecamatan dan titik perkiraan. Alamat lengkap dan nomor HP baru dibuka setelah pesanan terbit.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-cream rounded border border-sage-pastel text-xs text-sage-muted flex flex-col gap-2">
                <p>Anda belum menyimpan alamat. Layanan panggilan memerlukan alamat tujuan.</p>
                <Button variant="secondary" size="sm" onClick={() => onNavigate && onNavigate('/alamat')}>
                  Tambah Alamat Sekarang
                </Button>
              </div>
            )}
          </div>
        )}

        {isWorkshop && (
          <div className="p-4 bg-cream rounded-md border border-sage-pastel text-xs text-forest-dark flex flex-col gap-1.5">
            <div className="flex items-center gap-2 font-bold text-forest-dark">
              <MapPinIcon className="w-4 h-4 text-forest" />
              <span>Layanan di Kios Usaha (Workshop)</span>
            </div>
            <p className="text-sage-muted leading-relaxed">
              Anda membawa barang ke kios mitra di: <b className="text-forest-dark">{service.workshop_address}</b>. Alamat rumah tidak diperlukan.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-bold text-forest-dark flex items-center gap-1">
            <span>Uraian Kerusakan / Permintaan Spesifik</span>
            <span className="text-rust-red">*</span>
          </label>
          <textarea
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            rows={4}
            required
            maxLength={2000}
            placeholder="Jelaskan kondisi barang, gejala kerusakan, merek, atau model yang ingin diperbaiki."
            className="w-full px-3.5 py-2.5 text-sm text-forest-dark bg-cream/60 border border-sage-bar focus:border-forest rounded-md transition-colors placeholder:text-sage-muted/70 focus-visible:outline-2 focus-visible:outline-forest"
          />
          <span className="text-xs text-sage-muted">
            Makin jelas kronologi yang Anda tuliskan, makin akurat rincian penawaran biaya yang disiapkan mitra.
          </span>
        </div>

        <div className="flex flex-col gap-3">
          <div className="p-3 bg-cream rounded border border-sage-pastel text-xs text-sage-muted flex items-start gap-2">
            <ClockIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1 leading-relaxed">
              {availability.flexible ? (
                <span>Mitra belum menetapkan jam buka tetap. Waktu final akan disepakati lewat penawaran.</span>
              ) : (
                <span>
                  Mitra buka pada hari <b className="text-forest-dark">{openDays.map((d) => DAY_NAMES[d]).join(', ') || '-'}</b>.
                </span>
              )}
              {upcomingLeave.length > 0 && (
                <span>
                  Libur mendatang:{' '}
                  {upcomingLeave
                    .map((u) => {
                      const a = formatDateWib(u.starts_at);
                      const b = formatDateWib(u.ends_at);
                      return a === b ? a : `${a} – ${b}`;
                    })
                    .join('; ')}
                  .
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-bold text-forest-dark" htmlFor="desired-date">
                Tanggal yang Diinginkan
              </label>
              <input
                id="desired-date"
                type="date"
                value={desiredDate}
                min={wibDate(0)}
                max={wibDate(90)}
                required
                onChange={(e) => setDesiredDate(e.target.value || wibDate(1))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm text-forest-dark bg-cream/60 border border-sage-bar rounded-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-bold text-forest-dark" htmlFor="desired-slot">
                Perkiraan Waktu
              </label>
              <select
                id="desired-slot"
                value={desiredTimeSlot}
                onChange={(e) => setDesiredTimeSlot(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm text-forest-dark bg-cream/60 border border-sage-bar rounded-md"
              >
                {availability.slots.map((slot) => (
                  <option key={slot.label} value={slot.label} disabled={!slot.available}>
                    {slot.label}
                    {slot.available ? '' : ` — ${slot.reason}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(!selectedSlot || !selectedSlot.available) && (
            <p className="text-xs font-semibold text-rust-red" role="alert">
              {availability.closed
                ? `Mitra tutup pada hari ${DAY_NAMES[weekdayOf(desiredDate)]}. Pilih tanggal lain.`
                : availability.slots.some((s) => s.available)
                ? 'Waktu yang dipilih tidak tersedia. Pilih waktu lain pada tanggal ini.'
                : 'Mitra tidak tersedia pada tanggal ini. Pilih tanggal lain.'}
            </p>
          )}
        </div>

        <div className="p-3 bg-cream rounded border border-sage-pastel text-xs text-sage-muted flex items-start gap-2">
          <InfoIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {messages.disclaimer.payment} Permintaan ini belum mengikat: pesanan baru terbit setelah Anda menyetujui penawaran dari mitra.
          </p>
        </div>

        <div className="pt-2 border-t border-sage-pastel flex justify-end">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={!canSubmit}
            loading={submitting}
            className="w-full sm:w-auto px-8"
          >
            Kirim Permintaan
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
