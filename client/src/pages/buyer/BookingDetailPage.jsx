import React, { useState, useEffect, useCallback } from 'react';
import { BookingTimeline } from '../../components/transaction/BookingTimeline';
import { Button } from '../../components/common/Button';
import { StatusPill } from '../../components/common/StatusPill';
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
  StarIcon,
  ChatIcon,
  ShieldCheckIcon,
  PhotoIcon,
  ClockIcon,
} from '../../components/common/Icons';
import { fetchBookingDetail, respondChangeRequest, acceptBookingCompletion, cancelBooking } from '../../api/buyer';
import { startConversation } from '../../api/chat';
import { formatRupiah, formatDateTimeWib, messages, statusTranslations } from '../../messages';

const DISPUTE_CATEGORY_LABELS = {
  poor_quality: 'Kualitas pekerjaan tidak sesuai',
  technician_absent: 'Mitra tidak hadir sesuai jadwal',
  extra_charge_dispute: 'Biaya tambahan tanpa persetujuan',
  additional_damage: 'Kerusakan baru saat pengerjaan',
  other: 'Masalah lainnya',
};
const MEDIA_GROUPS = [
  { role: 'before', title: 'Sebelum dikerjakan' },
  { role: 'after', title: 'Hasil pekerjaan' },
  { role: 'evidence', title: 'Bukti pendukung' },
  { role: 'change_request', title: 'Bukti perubahan biaya' },
];

const PhotoGrid = ({ items, onOpen }) => (
  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
    {items.map((item) => (
      <button
        key={item.id}
        type="button"
        onClick={() => onOpen(item)}
        className="relative aspect-square rounded-md overflow-hidden border border-sage-pastel bg-cream hover:border-forest transition-colors"
        aria-label={item.caption ? `Perbesar foto: ${item.caption}` : 'Perbesar foto'}
      >
        <img src={item.file_url} alt={item.caption || ''} loading="lazy" className="w-full h-full object-cover" />
      </button>
    ))}
  </div>
);

export const BookingDetailPage = ({ bookingId, onNavigate }) => {
  const toast = useToast();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [changeAction, setChangeAction] = useState(null); // 'approve' | 'reject'
  const [completeConfirm, setCompleteConfirm] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);

  const loadBooking = useCallback(async () => {
    try {
      setBooking(await fetchBookingDetail(bookingId));
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err.message || 'Pesanan tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    setLoading(true);
    loadBooking();
  }, [loadBooking]);

  const run = async (fn, successMessage) => {
    setActionLoading(true);
    try {
      await fn();
      if (successMessage) toast.success(successMessage);
      await loadBooking();
      return true;
    } catch (err) {
      toast.error(err.message || 'Tindakan gagal diproses.');
      return false;
    } finally {
      setActionLoading(false);
    }
  };

  const handleChangeResponse = async () => {
    const action = changeAction;
    setChangeAction(null);
    await run(
      () => respondChangeRequest(booking.change_request.id, action),
      action === 'approve' ? 'Perubahan biaya disetujui. Total pesanan diperbarui.' : 'Perubahan biaya ditolak. Total pesanan tidak berubah.'
    );
  };

  const handleAcceptCompletion = async () => {
    setCompleteConfirm(false);
    const ok = await run(() => acceptBookingCompletion(booking.id), 'Pekerjaan dikonfirmasi selesai.');
    if (ok) setReviewModalOpen(true);
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    if (cancelReason.trim().length < 10) return setCancelError('Tulis alasan pembatalan minimal 10 karakter.');
    setCancelError('');
    const ok = await run(() => cancelBooking(booking.id, cancelReason.trim()), 'Pesanan dibatalkan. Mitra sudah diberi tahu.');
    if (ok) {
      setCancelOpen(false);
      setCancelReason('');
    }
  };

  const handleChatWithProvider = async () => {
    try {
      const conv = await startConversation({ service_id: booking.service_id });
      if (onNavigate) onNavigate(`/pesan/${conv.conversation_id}`);
    } catch (err) {
      toast.error(err.message || 'Gagal membuka percakapan.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto w-full flex flex-col gap-4 animate-pulse">
        <div className="w-32 h-6 bg-sage-pastel rounded" />
        <div className="w-full h-80 bg-sage-pastel rounded-md" />
      </div>
    );
  }

  if (errorMsg || !booking) {
    return (
      <div className="max-w-md mx-auto text-center py-16 flex flex-col items-center gap-3">
        <p className="text-sm text-rust-red font-semibold">{errorMsg || 'Pesanan tidak ditemukan'}</p>
        <Button variant="secondary" onClick={() => onNavigate && onNavigate('/pesanan')}>
          Kembali ke Daftar Pesanan
        </Button>
      </div>
    );
  }

  const status = booking.status;
  const isOnsite = booking.service_mode_snapshot === 'onsite';
  const pendingChange = booking.change_request && booking.change_request.status === 'pending' ? booking.change_request : null;
  const pastChanges = booking.change_requests.filter((c) => c.status !== 'pending');
  const dispute = booking.dispute;
  // Komplain bisa diajukan satu kali, selama pesanan belum dibatalkan
  const canDispute = !dispute && ['on_the_way', 'in_progress', 'awaiting_buyer_approval', 'completed'].includes(status);
  const hasCoords = booking.destination_latitude !== null && booking.destination_longitude !== null;
  const mapDeepLink = hasCoords ? `https://www.google.com/maps/search/?api=1&query=${booking.destination_latitude},${booking.destination_longitude}` : null;
  const mediaGroups = MEDIA_GROUPS.map((g) => ({ ...g, items: booking.media.filter((m) => m.media_role === g.role) })).filter((g) => g.items.length);
  const openPhoto = (title) => (item) => setPhotoPreview({ url: item.file_url, title, caption: item.caption });

  return (
    <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('/pesanan')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest-dark transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Daftar Pesanan</span>
        </button>
        <Button variant="secondary" size="sm" onClick={handleChatWithProvider}>
          <ChatIcon className="w-4 h-4" />
          <span>Chat dengan Mitra</span>
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em] tabular-nums">Pesanan {booking.booking_code}</h1>
          <StatusPill domain="booking" status={status} />
        </div>
        <p className="text-xs text-sage-muted flex items-center gap-1.5">
          <ClockIcon className="w-3.5 h-3.5" />
          Jadwal: <span className="font-semibold text-forest-dark tabular-nums">{formatDateTimeWib(booking.planned_start_at)}</span>
        </p>
      </div>

      <div className="p-4 sm:p-5 card-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-sage-muted">Layanan</span>
          <span className="text-base font-semibold text-forest-dark">{booking.service_title}</span>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate(`/penyedia/${booking.provider.id}`)}
            className="self-start text-xs text-forest font-medium hover:underline mt-0.5"
          >
            {booking.provider.display_name}
          </button>
        </div>
        <div className="flex flex-col sm:items-end">
          <span className="text-xs text-sage-muted">Total Biaya Saat Ini</span>
          <span className="text-xl font-bold text-forest tabular-nums">{formatRupiah(booking.current_amount)}</span>
          {Number(booking.current_amount) !== Number(booking.initial_amount) && (
            <span className="text-xs text-sage-muted tabular-nums">Kesepakatan awal {formatRupiah(booking.initial_amount)}</span>
          )}
        </div>
      </div>

      {status === 'confirmed' && (
        <div className="p-4 card-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-sage-muted leading-relaxed">
            Pesanan terkonfirmasi dan menunggu jadwal. Bila rencana berubah, Anda masih bisa membatalkan sebelum mitra berangkat atau mulai bekerja.
          </p>
          <Button variant="secondary" size="sm" disabled={actionLoading} onClick={() => setCancelOpen(true)} className="shrink-0 text-rust-red">
            Batalkan Pesanan
          </Button>
        </div>
      )}

      {status === 'on_the_way' && (
        <div className="p-4 bg-turmeric/10 border border-turmeric/30 rounded-md text-xs text-forest-dark" role="status">
          Mitra sedang dalam perjalanan ke lokasi Anda. Pembatalan sudah tidak tersedia; gunakan chat bila ada perubahan mendesak.
        </div>
      )}

      {status === 'cancelled' && (
        <div className="p-4 bg-rust-red/5 border border-rust-red/30 rounded-md flex flex-col gap-1" role="status">
          <span className="text-xs font-bold text-rust-red uppercase tracking-wider">Pesanan Dibatalkan</span>
          {booking.cancelled_at && <span className="text-xs text-sage-muted">{formatDateTimeWib(booking.cancelled_at)}</span>}
          {booking.cancellation_reason && <p className="text-sm text-forest-dark">{booking.cancellation_reason}</p>}
        </div>
      )}

      {status === 'awaiting_buyer_approval' && (
        <div className="p-5 bg-leaf/5 border-2 border-leaf rounded-lg flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-leaf/15 text-leaf flex items-center justify-center shrink-0 mt-0.5">
              <CheckIcon className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-bold text-forest-dark">Mitra mengajukan pekerjaan selesai</h2>
              <p className="text-xs text-sage-muted leading-relaxed">
                Periksa hasilnya dan foto bukti di bawah. Bila sudah sesuai, konfirmasi selesai. Bila ada masalah, ajukan komplain sebelum
                mengonfirmasi. Tanpa tanggapan selama 3×24 jam, pesanan ditandai selesai secara otomatis.
              </p>
            </div>
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-sage-pastel">
            <Button variant="secondary" size="md" disabled={actionLoading} onClick={() => setDisputeModalOpen(true)}>
              <AlertCircleIcon className="w-4 h-4" />
              <span>Ada Masalah, Ajukan Komplain</span>
            </Button>
            <Button variant="primary" size="md" loading={actionLoading} onClick={() => setCompleteConfirm(true)}>
              <CheckIcon className="w-4 h-4" />
              <span>Konfirmasi Selesai</span>
            </Button>
          </div>
        </div>
      )}

      {pendingChange && (
        <div className="p-5 bg-cream border-2 border-turmeric rounded-md flex flex-col gap-4">
          <div className="flex items-start gap-2.5">
            <AlertCircleIcon className="w-5 h-5 text-turmeric shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-bold text-forest-dark">
                {pendingChange.type === 'reduction' ? 'Mitra mengajukan potongan harga' : 'Mitra mengajukan biaya tambahan'}
              </h2>
              <p className="text-xs text-sage-muted leading-relaxed">
                Alasan: <b className="text-forest-dark">{pendingChange.reason}</b>
              </p>
            </div>
          </div>
          <div className="p-3 bg-white rounded border border-sage-pastel text-xs flex flex-col gap-2">
            {pendingChange.items.map((it) => (
              <div key={it.id} className="flex justify-between items-center gap-3 text-forest-dark">
                <span>
                  {it.label} <span className="text-sage-muted tabular-nums">({it.quantity}×)</span>
                </span>
                <span className="tabular-nums font-semibold">
                  {pendingChange.type === 'reduction' ? '−' : '+'}
                  {formatRupiah(it.subtotal)}
                </span>
              </div>
            ))}
            <div className="pt-2 border-t border-sage-pastel flex justify-between items-center font-bold text-forest-dark">
              <span>Total bila disetujui</span>
              <span className="tabular-nums text-base text-forest">{formatRupiah(pendingChange.new_total_amount)}</span>
            </div>
          </div>
          <p className="text-[11px] text-sage-muted">Total pesanan tidak berubah sebelum Anda menyetujuinya.</p>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="secondary" size="sm" disabled={actionLoading} onClick={() => setChangeAction('reject')}>
              <XIcon className="w-4 h-4" />
              <span>Tolak</span>
            </Button>
            <Button variant="primary" size="sm" disabled={actionLoading} onClick={() => setChangeAction('approve')}>
              <CheckIcon className="w-4 h-4" />
              <span>Setujui Perubahan</span>
            </Button>
          </div>
        </div>
      )}

      {dispute && (
        <div className="p-5 bg-rust-red/5 border border-rust-red/40 rounded-lg flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-forest-dark flex items-center gap-2">
              <AlertCircleIcon className="w-5 h-5 text-rust-red" />
              Komplain Anda
            </h2>
            <StatusPill domain="dispute" status={dispute.dispute_status} />
          </div>
          <p className="text-xs text-sage-muted">
            {DISPUTE_CATEGORY_LABELS[dispute.dispute_category] || dispute.dispute_category} · diajukan {formatDateTimeWib(dispute.opened_at)}
          </p>
          <p className="text-sm text-forest-dark bg-white p-3 rounded border border-sage-pastel whitespace-pre-line">{dispute.description}</p>
          {dispute.media && dispute.media.length > 0 && <PhotoGrid items={dispute.media} onOpen={openPhoto('Bukti komplain')} />}
          {dispute.resolution_note ? (
            <div className="p-3 rounded bg-white border border-sage-pastel text-sm">
              <span className="text-xs font-bold text-forest-dark block mb-1">Putusan administrator</span>
              <span className="text-forest-dark whitespace-pre-line">{dispute.resolution_note}</span>
            </div>
          ) : (
            <p className="text-xs text-sage-muted">Administrator sedang meninjau komplain ini. Anda akan mendapat notifikasi saat putusan terbit.</p>
          )}
        </div>
      )}

      {status === 'completed' && (
        <div className="p-5 card-surface flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="w-5 h-5 text-leaf" />
              <h2 className="text-sm font-semibold text-forest-dark">Ulasan Anda</h2>
            </div>
            {!booking.review && (
              <Button variant="primary" size="sm" onClick={() => setReviewModalOpen(true)}>
                Tulis Ulasan
              </Button>
            )}
          </div>
          {booking.review ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1" aria-label={`Nilai ${booking.review.rating} dari 5`}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <StarIcon key={s} className={`w-4 h-4 ${s <= booking.review.rating ? 'text-amber-500' : 'text-sage-pastel'}`} filled={s <= booking.review.rating} />
                ))}
                <span className="text-xs text-sage-muted ml-2 tabular-nums">{formatDateTimeWib(booking.review.created_at)}</span>
              </div>
              {booking.review.comment && <p className="text-sm text-forest-dark leading-relaxed">{booking.review.comment}</p>}
            </div>
          ) : (
            <p className="text-xs text-sage-muted">Ulasan Anda membantu pelanggan lain memilih dan membantu mitra membangun reputasi.</p>
          )}
        </div>
      )}

      {mediaGroups.length > 0 && (
        <div className="card-surface p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-hairline pb-3">
            <PhotoIcon className="w-5 h-5 text-forest shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-forest-dark">Foto Bukti Pengerjaan</h2>
              <p className="text-xs text-sage-muted">Diunggah mitra. Hanya Anda, mitra, dan administrator yang dapat melihatnya.</p>
            </div>
          </div>
          {mediaGroups.map((g) => (
            <div key={g.role} className="flex flex-col gap-2">
              <span className="text-xs font-medium text-forest-dark">{g.title}</span>
              <PhotoGrid items={g.items} onOpen={openPhoto(g.title)} />
            </div>
          ))}
        </div>
      )}

      {booking.address_snapshot && (
        <div className="p-4 sm:p-5 card-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <MapPinIcon className="w-5 h-5 text-forest shrink-0 mt-0.5" />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-medium text-sage-muted">{isOnsite ? 'Lokasi Pengerjaan' : 'Lokasi Kios Mitra'}</span>
              <span className="text-sm font-semibold text-forest-dark">{booking.address_snapshot}</span>
              {booking.access_notes && <span className="text-xs text-sage-muted">Patokan: {booking.access_notes}</span>}
            </div>
          </div>
          {mapDeepLink && (
            <a
              href={mapDeepLink}
              target="_blank"
              rel="noreferrer"
              className="btn-tactile inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium text-forest bg-cream hover:bg-sage-pastel/70 border border-hairline-strong rounded-lg shrink-0"
            >
              <span>{messages.detail.openInMapApp}</span>
              <ExternalLinkIcon className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {booking.items.length > 0 && (
        <div className="p-4 sm:p-5 card-surface flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold text-forest-dark">Rincian Biaya yang Disepakati</h2>
          {booking.items.map((it) => (
            <div key={it.id} className="flex justify-between gap-3 text-xs text-forest-dark">
              <span>
                {it.label} <span className="text-sage-muted tabular-nums">({it.quantity}×)</span>
              </span>
              <span className="tabular-nums font-semibold">{formatRupiah(it.subtotal)}</span>
            </div>
          ))}
          {pastChanges.map((c) => (
            <div key={c.id} className="flex justify-between gap-3 text-xs pt-2 border-t border-sage-pastel">
              <span className="text-forest-dark">
                {c.type === 'reduction' ? 'Potongan harga' : 'Biaya tambahan'}: {c.reason}{' '}
                <span className="text-sage-muted">({statusTranslations.change_request[c.status] || c.status})</span>
              </span>
              <span className={`tabular-nums font-semibold ${c.status === 'approved' ? 'text-forest-dark' : 'text-sage-muted line-through'}`}>
                {c.type === 'reduction' ? '−' : '+'}
                {formatRupiah(c.total_change)}
              </span>
            </div>
          ))}
          <div className="flex justify-between gap-3 text-sm font-bold text-forest-dark pt-2 border-t border-sage-pastel">
            <span>Total saat ini</span>
            <span className="tabular-nums text-forest">{formatRupiah(booking.current_amount)}</span>
          </div>
        </div>
      )}

      <BookingTimeline booking={booking} />

      <div className="p-4 bg-cream rounded-md border border-sage-pastel text-xs text-sage-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="leading-relaxed">{messages.disclaimer.payment}</p>
        {canDispute && status !== 'awaiting_buyer_approval' && (
          <button type="button" onClick={() => setDisputeModalOpen(true)} className="shrink-0 text-xs font-semibold text-rust-red hover:underline self-start">
            Ada masalah? Ajukan komplain
          </button>
        )}
      </div>

      <ConfirmationModal
        isOpen={Boolean(changeAction)}
        title={changeAction === 'approve' ? 'Setujui Perubahan Biaya' : 'Tolak Perubahan Biaya'}
        message={
          changeAction === 'approve'
            ? `Total pesanan akan menjadi ${formatRupiah(pendingChange?.new_total_amount)}. Lanjutkan?`
            : 'Total pesanan tetap seperti kesepakatan saat ini. Lanjutkan menolak?'
        }
        confirmLabel={changeAction === 'approve' ? 'Ya, Setujui' : 'Ya, Tolak'}
        cancelLabel="Batal"
        onConfirm={handleChangeResponse}
        onCancel={() => setChangeAction(null)}
      />

      <ConfirmationModal
        isOpen={completeConfirm}
        title="Konfirmasi Pekerjaan Selesai"
        message="Setelah dikonfirmasi, pesanan ditutup sebagai selesai. Pastikan hasil pekerjaan sudah Anda periksa."
        confirmLabel="Ya, Pekerjaan Selesai"
        cancelLabel="Periksa Lagi"
        onConfirm={handleAcceptCompletion}
        onCancel={() => setCompleteConfirm(false)}
      />

      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="cancel-title">
          <div className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in" onClick={() => !actionLoading && setCancelOpen(false)} />
          <form onSubmit={handleCancel} className="relative w-full sm:max-w-md bg-white border border-hairline rounded-t-2xl sm:rounded-2xl p-5 shadow-floating flex flex-col gap-4 animate-modal-in">
            <h2 id="cancel-title" className="text-base font-bold text-forest-dark">
              Batalkan Pesanan {booking.booking_code}
            </h2>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-forest-dark">Alasan pembatalan</span>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value.slice(0, 500))}
                rows={3}
                autoFocus
                placeholder="Mis. jadwal saya berubah dan tidak bisa di rumah pada hari itu."
                className="w-full px-3 py-2 text-sm text-forest-dark bg-cream/60 border border-sage-bar rounded-md focus:border-forest resize-y"
              />
            </label>
            {cancelError && (
              <p className="text-xs text-rust-red font-semibold" role="alert">
                {cancelError}
              </p>
            )}
            <p className="text-[11px] text-sage-muted">Alasan ini dikirim ke mitra dan tercatat di riwayat pesanan. Pembatalan tidak dapat diurungkan.</p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button variant="secondary" size="md" disabled={actionLoading} onClick={() => setCancelOpen(false)}>
                Tidak Jadi
              </Button>
              <Button type="submit" variant="danger" size="md" loading={actionLoading}>
                Batalkan Pesanan
              </Button>
            </div>
          </form>
        </div>
      )}

      <ReviewModal isOpen={reviewModalOpen} onClose={() => setReviewModalOpen(false)} booking={booking} onSubmitSuccess={loadBooking} />
      <DisputeModal isOpen={disputeModalOpen} onClose={() => setDisputeModalOpen(false)} booking={booking} onSubmitSuccess={loadBooking} />
      <PhotoPreviewModal
        isOpen={Boolean(photoPreview)}
        onClose={() => setPhotoPreview(null)}
        photoUrl={photoPreview?.url}
        title={photoPreview?.title}
        caption={photoPreview?.caption}
        roleText="Foto Bukti"
      />
    </div>
  );
};
