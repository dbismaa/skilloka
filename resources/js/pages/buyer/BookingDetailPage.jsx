import React, { useState, useEffect } from 'react';
import { BookingTimeline } from '../../components/transaction/BookingTimeline';
import { Button } from '../../components/common/Button';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { ReviewModal } from '../../components/booking/ReviewModal';
import { DisputeModal } from '../../components/booking/DisputeModal';
import { PhotoPreviewModal } from '../../components/common/PhotoPreviewModal';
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
  StarIcon,
  ChatIcon,
  ShieldCheckIcon,
  EyeIcon,
  PhotoIcon,
} from '../../components/common/Icons';
import {
  fetchBookingDetail,
  respondChangeRequest,
  acceptBookingCompletion,
} from '../../api/buyer';
import { startConversation } from '../../api/chat';
import { formatRupiah, formatDateTimeWib, messages } from '../../messages';

export const BookingDetailPage = ({ bookingId = 701, onNavigate }) => {
  const toast = useToast();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [changeConfirmModal, setChangeConfirmModal] = useState(false);
  const [changeActionType, setChangeActionType] = useState('approve');
  const [completeConfirmModal, setCompleteConfirmModal] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [photoPreview, setPhotoPreview] = useState({
    open: false,
    url: '',
    title: '',
    caption: '',
    roleText: '',
  });

  const loadBooking = async () => {
    try {
      const data = await fetchBookingDetail(bookingId);
      setBooking(data);
    } catch (err) {
      setErrorMsg(err.message || 'Pesanan tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBooking();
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

  const handleAcceptCompletion = async () => {
    setCompleteConfirmModal(false);
    setActionLoading(true);
    try {
      await acceptBookingCompletion(booking.id);
      toast.success('Pekerjaan berhasil dikonfirmasi selesai! Silakan berikan penilaian hasil servis.');
      await loadBooking();
      setReviewModalOpen(true);
    } catch (err) {
      toast.error(err.message || 'Gagal mengonfirmasi penyelesaian pekerjaan.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleChatWithProvider = async () => {
    if (!booking) return;
    try {
      const conv = await startConversation({ service_id: booking.service_id });
      if (onNavigate) {
        onNavigate(`/pesan/${conv.conversation_id}`);
      }
    } catch (e) {
      if (onNavigate) {
        onNavigate('/pesan');
      }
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

  const currentStatus = booking.booking_status || booking.status;
  const isAwaitingApproval = currentStatus === 'awaiting_buyer_approval';
  const isCompleted = currentStatus === 'completed';
  const isDisputed = currentStatus === 'disputed';
  const hasReview = Boolean(booking.review);
  const isOnsite = (booking.service_mode_snapshot || booking.service?.service_mode) === 'onsite';
  const hasChangeRequest = booking.change_request && booking.change_request.status === 'pending';
  const mapDeepLink = `https://www.google.com/maps/search/?api=1&query=${booking.destination_latitude || -6.6015},${booking.destination_longitude || 106.8052}`;

  return (
    <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('/pesanan')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Buku Pesanan</span>
        </button>

        <button
          type="button"
          onClick={handleChatWithProvider}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-ink bg-paper hover:bg-hairline/60 border border-hairline rounded-md transition-colors"
        >
          <ChatIcon className="w-4 h-4" />
          <span>Hubungi Teknisi di Obrolan</span>
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-brick">
            RINCIAN & PELACAKAN PESANAN
          </span>
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
            isCompleted
              ? 'bg-emerald-100 text-emerald-800'
              : isDisputed
              ? 'bg-brick text-white'
              : isAwaitingApproval
              ? 'bg-amber-100 text-amber-800'
              : 'bg-paper border border-hairline text-ink'
          }`}>
            {isCompleted
              ? 'SELESAI RESMI'
              : isDisputed
              ? 'DALAM SENGKETA'
              : isAwaitingApproval
              ? 'MENUNGGU PERSETUJUAN ANDA'
              : 'AKTIF BERJALAN'}
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
          Pesanan #{booking.booking_code || booking.id}
        </h1>
        <p className="text-xs text-ink-soft">
          Kontrak mikro kesepakatan kerja resmi yang dilindungi sistem SKILLOKA.
        </p>
      </div>

      <div className="p-4 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col">
          <span className="text-xs text-ink-soft font-semibold">Layanan Dipesan:</span>
          <span className="text-base font-bold text-ink">{booking.service_title || booking.service?.title}</span>
          <span className="text-xs text-ink-soft mt-0.5">
            Teknisi: <b className="text-ink">{booking.provider?.display_name}</b> ({booking.provider?.phone || 'Aktif'})
          </span>
        </div>

        <div className="flex flex-col sm:items-end">
          <span className="text-[11px] text-ink-soft uppercase tracking-wider">Total Tagihan Saat Ini</span>
          <span className="text-xl font-bold text-brick tabular-nums">
            {formatRupiah(booking.current_amount || booking.total_amount)}
          </span>
          <span className="text-[11px] text-ink-soft">
            Dibayar tunai/transfer langsung ke mitra
          </span>
        </div>
      </div>

      {((booking.media && booking.media.length > 0) || (booking.beforePhotos && booking.beforePhotos.length > 0) || (booking.afterPhotos && booking.afterPhotos.length > 0)) && (
        <div className="bg-surface border border-hairline p-5 rounded-lg space-y-4">
          <div className="border-b border-hairline pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PhotoIcon className="w-5 h-5 text-brick shrink-0" />
              <div>
                <h3 className="text-base font-bold text-ink">Dokumentasi & Bukti Pengerjaan Teknisi</h3>
                <p className="text-xs text-ink-soft">Foto fisik kondisi awal dan hasil akhir pengerjaan yang diunggah teknisi di lokasi.</p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-paper border border-hairline text-ink-soft">
              Bukti Terproteksi
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-hairline p-4 space-y-3 bg-paper rounded">
              <span className="text-xs font-bold text-ink uppercase tracking-wider block border-b border-hairline pb-2">
                Kondisi Awal (Sebelum Perbaikan)
              </span>
              {((booking.media || []).filter(m => m.media_role === 'before').length > 0 || (booking.beforePhotos && booking.beforePhotos.length > 0)) ? (
                <div className="grid grid-cols-2 gap-2">
                  {(booking.media || []).filter(m => m.media_role === 'before').map(item => (
                    <div key={item.id} className="relative group border border-hairline bg-surface p-1 space-y-1 rounded overflow-hidden">
                      <div className="relative aspect-video overflow-hidden bg-hairline/20">
                        <img
                          src={item.file_url || item.file_private_path}
                          alt={item.caption || 'Kondisi Awal'}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setPhotoPreview({
                            open: true,
                            url: item.file_url || item.file_private_path,
                            title: 'Foto Kondisi Awal',
                            caption: item.caption,
                            roleText: 'Sebelum Perbaikan',
                          })}
                          className="absolute inset-0 bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-surface font-bold text-xs gap-1"
                        >
                          <EyeIcon className="w-4 h-4" />
                          Perbesar
                        </button>
                      </div>
                      {item.caption && (
                        <p className="text-[11px] text-ink line-clamp-1 px-1">{item.caption}</p>
                      )}
                    </div>
                  ))}
                  {(!(booking.media || []).some(m => m.media_role === 'before') && booking.beforePhotos) && booking.beforePhotos.map((url, idx) => (
                    <div key={idx} className="relative group border border-hairline bg-surface p-1 space-y-1 rounded overflow-hidden">
                      <div className="relative aspect-video overflow-hidden bg-hairline/20">
                        <img src={url} alt="Kondisi Awal" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPhotoPreview({
                            open: true,
                            url,
                            title: 'Foto Kondisi Awal',
                            caption: '',
                            roleText: 'Sebelum Perbaikan',
                          })}
                          className="absolute inset-0 bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-surface font-bold text-xs gap-1"
                        >
                          <EyeIcon className="w-4 h-4" />
                          Perbesar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-ink-soft italic py-4 text-center">Belum ada foto kondisi awal yang diunggah.</p>
              )}
            </div>

            <div className="border border-hairline p-4 space-y-3 bg-paper rounded">
              <span className="text-xs font-bold text-ink uppercase tracking-wider block border-b border-hairline pb-2">
                Kondisi Selesai (Hasil Perbaikan)
              </span>
              {((booking.media || []).filter(m => m.media_role === 'after').length > 0 || (booking.afterPhotos && booking.afterPhotos.length > 0)) ? (
                <div className="grid grid-cols-2 gap-2">
                  {(booking.media || []).filter(m => m.media_role === 'after').map(item => (
                    <div key={item.id} className="relative group border border-hairline bg-surface p-1 space-y-1 rounded overflow-hidden">
                      <div className="relative aspect-video overflow-hidden bg-hairline/20">
                        <img
                          src={item.file_url || item.file_private_path}
                          alt={item.caption || 'Kondisi Selesai'}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setPhotoPreview({
                            open: true,
                            url: item.file_url || item.file_private_path,
                            title: 'Foto Hasil Perbaikan',
                            caption: item.caption,
                            roleText: 'Setelah Selesai',
                          })}
                          className="absolute inset-0 bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-surface font-bold text-xs gap-1"
                        >
                          <EyeIcon className="w-4 h-4" />
                          Perbesar
                        </button>
                      </div>
                      {item.caption && (
                        <p className="text-[11px] text-ink line-clamp-1 px-1">{item.caption}</p>
                      )}
                    </div>
                  ))}
                  {(!(booking.media || []).some(m => m.media_role === 'after') && booking.afterPhotos) && booking.afterPhotos.map((url, idx) => (
                    <div key={idx} className="relative group border border-hairline bg-surface p-1 space-y-1 rounded overflow-hidden">
                      <div className="relative aspect-video overflow-hidden bg-hairline/20">
                        <img src={url} alt="Kondisi Selesai" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPhotoPreview({
                            open: true,
                            url,
                            title: 'Foto Hasil Perbaikan',
                            caption: '',
                            roleText: 'Setelah Selesai',
                          })}
                          className="absolute inset-0 bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-surface font-bold text-xs gap-1"
                        >
                          <EyeIcon className="w-4 h-4" />
                          Perbesar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-ink-soft italic py-4 text-center">Belum ada foto hasil akhir yang diunggah.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {isAwaitingApproval && (
        <div className="p-5 bg-paper border-2 border-emerald-600 rounded-lg flex flex-col gap-4 animate-fade-in shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5 font-bold">
              <CheckIcon className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                PEKERJAAN DINYATAKAN SELESAI OLEH TEKNISI
              </span>
              <h3 className="text-base font-bold text-ink">
                Pemeriksaan Hasil Kerja & Konfirmasi Pembayaran
              </h3>
              <p className="text-xs text-ink-soft leading-relaxed">
                Teknisi telah menyelesaikan perbaikan di lokasi. Silakan uji coba fungsi mesin/perangkat bersama teknisi. Jika semua berfungsi baik, konfirmasi penyelesaian untuk menerbitkan bukti transaksi dan ulasan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-hairline">
            <Button
              variant="danger"
              size="sm"
              disabled={actionLoading}
              onClick={() => setDisputeModalOpen(true)}
            >
              <AlertCircleIcon className="w-4 h-4" />
              <span>Ada Masalah? Buka Komplain</span>
            </Button>

            <Button
              variant="primary"
              size="md"
              disabled={actionLoading}
              onClick={() => setCompleteConfirmModal(true)}
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              <CheckIcon className="w-4 h-4 text-white" />
              <span>Konfirmasi Selesai & Beri Nilai</span>
            </Button>
          </div>
        </div>
      )}

      {isDisputed && (
        <div className="p-5 bg-brick/5 border-2 border-brick rounded-lg flex flex-col gap-3 animate-fade-in">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-brick text-white flex items-center justify-center shrink-0 font-bold">
              !
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold uppercase tracking-wider text-brick">
                TIKET SENGKETA / KOMPLAIN AKTIF
              </span>
              <h3 className="text-base font-bold text-ink mt-0.5">
                Pesanan Ini Sedang Ditangani Administrator Platform
              </h3>
              <p className="text-xs text-ink-soft leading-relaxed mt-1">
                Kategori: <b className="text-ink">{booking.dispute?.dispute_category || 'Ketidaksesuaian Pekerjaan'}</b>
              </p>
              <p className="text-xs text-ink mt-1 bg-surface p-3 rounded border border-hairline">
                "{booking.dispute?.description || 'Kronologi sengketa tercatat di sistem.'}"
              </p>
              {booking.dispute?.resolution_note && (
                <div className="mt-2 p-3 rounded bg-paper border border-hairline text-xs">
                  <span className="font-bold text-brick block">Putusan Administrator:</span>
                  <span className="text-ink mt-0.5 block">{booking.dispute.resolution_note}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isCompleted && (
        <div className="p-5 bg-surface border border-hairline rounded-lg flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="w-5 h-5 text-emerald-600" />
              <span className="text-sm font-bold text-ink">Penilaian & Ulasan Pekerjaan</span>
            </div>
            {!hasReview && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setReviewModalOpen(true)}
              >
                Tulis Ulasan Sekarang
              </Button>
            )}
          </div>

          {hasReview ? (
            <div className="p-4 bg-paper/60 border border-hairline rounded-md flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <StarIcon
                      key={s}
                      className={`w-4 h-4 ${
                        s <= booking.review.rating
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-hairline'
                      }`}
                      filled={s <= booking.review.rating}
                    />
                  ))}
                  <span className="text-xs font-bold text-ink ml-1.5 tabular-nums">
                    {booking.review.rating} / 5
                  </span>
                </div>
                <span className="text-[10px] text-ink-soft tabular-nums">
                  {formatDateTimeWib(booking.review.created_at)}
                </span>
              </div>
              <p className="text-xs text-ink leading-relaxed italic mt-1">
                "{booking.review.comment || 'Pekerjaan diselesaikan dengan baik sesuai kesepakatan.'}"
              </p>
              <div className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1 mt-1">
                <CheckIcon className="w-3.5 h-3.5" /> Ulasan Resmi Terverifikasi Booking
              </div>
            </div>
          ) : (
            <div className="p-4 bg-paper/40 border border-dashed border-hairline rounded-md text-center py-6">
              <p className="text-xs font-bold text-ink">Belum Memberikan Ulasan</p>
              <p className="text-[11px] text-ink-soft max-w-sm mx-auto mt-1 mb-3">
                Bantu mitra membangun reputasi dan bantu pelanggan lain memilih penyedia terpercaya dengan ulasan jujur Anda.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setReviewModalOpen(true)}
              >
                Beri Bintang 1-5 & Ulasan
              </Button>
            </div>
          )}
        </div>
      )}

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
              <span className="text-sm font-semibold text-ink">{booking.address_snapshot || 'Alamat Terdaftar Pelanggan'}</span>
              <span className="text-xs text-ink-soft">Patokan: {booking.access_notes || 'Sesuai titik koordinat GPS'}</span>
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

      <ConfirmationModal
        isOpen={completeConfirmModal}
        title="Konfirmasi Pekerjaan Selesai"
        message="Apakah Anda memastikan bahwa teknisi telah menyelesaikan perbaikan dengan baik dan kondisi peralatan telah diperiksa secara memuaskan?"
        confirmLabel="Ya, Pekerjaan Selesai"
        cancelLabel="Periksa Lagi"
        onConfirm={handleAcceptCompletion}
        onCancel={() => setCompleteConfirmModal(false)}
      />

      <ReviewModal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        booking={booking}
        onSubmitSuccess={loadBooking}
      />

      <DisputeModal
        isOpen={disputeModalOpen}
        onClose={() => setDisputeModalOpen(false)}
        booking={booking}
        onSubmitSuccess={loadBooking}
      />

      <PhotoPreviewModal
        isOpen={photoPreview.open}
        onClose={() => setPhotoPreview(prev => ({ ...prev, open: false }))}
        photoUrl={photoPreview.url}
        title={photoPreview.title}
        caption={photoPreview.caption}
        roleText={photoPreview.roleText}
      />
    </div>
  );
};
