import React, { useState, useEffect } from 'react';
import { BookingTimeline } from '../../components/transaction/BookingTimeline';
import { Button } from '../../components/common/Button';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { useToast } from '../../context/ToastContext';
import {
  ArrowLeftIcon,
  MapPinIcon,
  ExternalLinkIcon,
  CheckIcon,
  XIcon,
  AlertCircleIcon,
  PhoneIcon,
  ClockIcon,
} from '../../components/common/Icons';
import { fetchBookingDetail, respondChangeRequest } from '../../api/buyer';
import { formatRupiah, formatDateTimeWib, messages } from '../../messages';

export const BookingDetailPage = ({ bookingId = 701, onNavigate }) => {
  const toast = useToast();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [changeConfirmModal, setChangeConfirmModal] = useState(false);
  const [changeActionType, setChangeActionType] = useState('approve');

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchBookingDetail(bookingId);
        if (isMounted) {
          setBooking(data);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setErrorMsg(err.message || 'Pesanan tidak ditemukan.');
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [bookingId]);

  const handleChangeRequestResponse = async () => {
    setChangeConfirmModal(false);
    setActionLoading(true);
    try {
      const isApproved = changeActionType === 'approve';
      const updated = await respondChangeRequest(booking.id, isApproved);
      setBooking({ ...updated });
      if (isApproved) {
        toast.success('Perubahan biaya disetujui! Total tagihan pesanan diperbarui secara resmi.');
      } else {
        toast.info('Perubahan biaya ditolak. Pengerjaan dilanjutkan dengan biaya awal.');
      }
    } catch (err) {
      toast.error(err.message || 'Gagal memproses persetujuan perubahan biaya.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto w-full flex flex-col gap-4 animate-pulse">
        <div className="w-32 h-6 bg-hairline rounded" />
        <div className="w-full h-80 bg-hairline rounded-md" />
      </div>
    );
  }

  if (errorMsg || !booking) {
    return (
      <div className="max-w-md mx-auto text-center py-16 flex flex-col items-center gap-3">
        <p className="text-sm text-rust-red font-semibold">{errorMsg || 'Pesanan tidak ditemukan'}</p>
        <Button variant="secondary" onClick={() => onNavigate && onNavigate('/')}>
          Kembali ke Beranda
        </Button>
      </div>
    );
  }

  const isOnsite = booking.service_mode_snapshot === 'onsite';
  const hasChangeRequest = booking.change_request && booking.change_request.status === 'pending';
  const mapDeepLink = `https://www.google.com/maps/search/?api=1&query=${booking.destination_latitude},${booking.destination_longitude}`;

  return (
    <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-brick">
            RINCIAN & PELACAKAN PESANAN
          </span>
          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500 text-ink">
            DEMO
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
          Pesanan #{booking.booking_code}
        </h1>
        <p className="text-xs text-ink-soft">
          Kontrak mikro kesepakatan kerja resmi yang dilindungi sistem SKILLOKA.
        </p>
      </div>

      <div className="p-4 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col">
          <span className="text-xs text-ink-soft font-semibold">Layanan Dipesan:</span>
          <span className="text-base font-bold text-ink">{booking.service_title}</span>
          <span className="text-xs text-ink-soft">
            Teknisi: <b className="text-ink">{booking.provider.display_name}</b> ({booking.provider.phone})
          </span>
        </div>

        <div className="flex flex-col sm:items-end">
          <span className="text-[11px] text-ink-soft uppercase tracking-wider">Total Tagihan Saat Ini</span>
          <span className="text-xl font-bold text-brick tabular-nums">
            {formatRupiah(booking.current_amount)}
          </span>
          <span className="text-[11px] text-ink-soft">
            Dibayar tunai/transfer langsung ke mitra
          </span>
        </div>
      </div>

      {hasChangeRequest && (
        <div className="p-5 bg-paper border-2 border-turmeric rounded-md flex flex-col gap-4">
          <div className="flex items-start gap-2.5">
            <AlertCircleIcon className="w-5 h-5 text-turmeric shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-turmeric">
                PENGAJUAN PERUBAHAN BIAYA TAMBAHAN
              </span>
              <h3 className="text-base font-bold text-ink">
                Mitra mengajukan penambahan biaya di lapangan
              </h3>
              <p className="text-xs text-ink-soft leading-relaxed mt-1">
                Alasan: <b className="text-ink">{booking.change_request.reason}</b>
              </p>
            </div>
          </div>

          <div className="p-3 bg-surface rounded border border-hairline text-xs flex flex-col gap-2">
            <span className="font-semibold text-ink">Rincian Komponen Tambahan:</span>
            {booking.change_request.items.map((it, idx) => (
              <div key={idx} className="flex justify-between items-center text-ink font-medium">
                <span>{it.label} ({it.quantity}x)</span>
                <span className="tabular-nums font-bold text-brick">{formatRupiah(it.subtotal)}</span>
              </div>
            ))}
            <div className="pt-2 border-t border-hairline flex justify-between items-center text-xs font-bold text-ink">
              <span>Total Baru Setelah Perubahan:</span>
              <span className="tabular-nums text-base text-brick">
                {formatRupiah(booking.change_request.new_total_amount)}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-ink-soft italic">
            Aturan SKILLOKA: Total tagihan tidak akan berubah sebelum Anda menyetujui penambahan ini secara tertulis.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button
              variant="secondary"
              size="sm"
              disabled={actionLoading}
              onClick={() => {
                setChangeActionType('reject');
                setChangeConfirmModal(true);
              }}
            >
              <XIcon className="w-4 h-4 text-ink-soft" />
              <span>Tolak Tambahan</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              disabled={actionLoading}
              onClick={() => {
                setChangeActionType('approve');
                setChangeConfirmModal(true);
              }}
            >
              <CheckIcon className="w-4 h-4 text-white" />
              <span>Setujui Biaya Tambahan</span>
            </Button>
          </div>
        </div>
      )}

      {isOnsite && (
        <div className="p-4 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <MapPinIcon className="w-5 h-5 text-brick shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Lokasi Pelaksanaan (Dibuka Resmi Karena Pesanan Confirmed)
              </span>
              <span className="text-sm font-semibold text-ink">{booking.address_snapshot}</span>
              <span className="text-xs text-ink-soft">Patokan: {booking.access_notes}</span>
            </div>
          </div>

          <a
            href={mapDeepLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-brick bg-paper hover:bg-hairline/60 border border-hairline rounded-md shrink-0 transition-colors"
          >
            <span>Buka di aplikasi peta</span>
            <ExternalLinkIcon className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      <BookingTimeline booking={booking} />

      <div className="p-4 bg-paper rounded-md border border-hairline text-xs text-ink-soft flex flex-col gap-1">
        <span className="font-semibold text-ink">Ketentuan Penyelesaian Transaksi:</span>
        <p className="leading-relaxed">
          {messages.disclaimer.payment} Periksa hasil kerja dengan teliti bersama teknisi. Jika ada ketidaksesuaian yang tidak disepakati, Anda berhak membuka komplain sebelum memberikan konfirmasi penyelesaian.
        </p>
      </div>

      <ConfirmationModal
        isOpen={changeConfirmModal}
        title={changeActionType === 'approve' ? 'Setujui Perubahan Biaya' : 'Tolak Perubahan Biaya'}
        message={
          changeActionType === 'approve'
            ? `Apakah Anda menyetujui penambahan biaya sebesar ${formatRupiah(
                booking.change_request?.additional_amount
              )}? Total pesanan akan menjadi ${formatRupiah(
                booking.change_request?.new_total_amount
              )}.`
            : 'Apakah Anda yakin ingin menolak pengajuan penambahan biaya ini? Teknisi akan menyelesaikan pengerjaan sesuai kesepakatan awal.'
        }
        confirmLabel={changeActionType === 'approve' ? 'Ya, Setujui Penambahan' : 'Ya, Tolak'}
        cancelLabel="Batal"
        onConfirm={handleChangeRequestResponse}
        onCancel={() => setChangeConfirmModal(false)}
      />
    </div>
  );
};
