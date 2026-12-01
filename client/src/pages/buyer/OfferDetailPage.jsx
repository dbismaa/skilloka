import React, { useState, useEffect } from 'react';
import { OfferBreakdown } from '../../components/transaction/OfferBreakdown';
import { Button } from '../../components/common/Button';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { useToast } from '../../context/ToastContext';
import { ArrowLeftIcon, CheckIcon, XIcon, InfoIcon } from '../../components/common/Icons';
import { fetchOfferDetail, acceptOffer, declineOffer } from '../../api/buyer';
import { formatRupiah, formatDateTimeWib, messages } from '../../messages';

export const OfferDetailPage = ({ offerId, onNavigate }) => {
  const toast = useToast();
  const [offer, setOffer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchOfferDetail(offerId);
        if (isMounted) {
          setOffer(data);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setErrorMsg(err.message || 'Penawaran tidak ditemukan.');
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [offerId]);

  const handleAcceptConfirm = async () => {
    setConfirmModalOpen(false);
    setActionLoading(true);
    try {
      const booking = await acceptOffer(offer.id);
      toast.success('Penawaran disetujui. Pesanan Anda sudah terbit.');
      if (onNavigate) {
        onNavigate(`/pesanan/${booking.id}`);
      }
    } catch (err) {
      toast.error(err.message || 'Gagal menyetujui penawaran.');
      // Penawaran bisa saja baru kedaluwarsa atau jadwalnya sudah terisi: muat ulang statusnya
      fetchOfferDetail(offerId).then(setOffer).catch(() => {});
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeclineConfirm = async () => {
    setRejectModalOpen(false);
    setActionLoading(true);
    try {
      await declineOffer(offer.id);
      toast.info('Penawaran ditolak. Mitra diberi tahu dan dapat mengirim penawaran baru.');
      const updated = await fetchOfferDetail(offerId);
      setOffer(updated);
    } catch (err) {
      toast.error(err.message || 'Gagal memproses penolakan.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto w-full flex flex-col gap-4 animate-pulse">
        <div className="w-32 h-6 bg-sage-pastel rounded" />
        <div className="w-full h-96 bg-sage-pastel rounded-md" />
      </div>
    );
  }

  if (errorMsg || !offer) {
    return (
      <div className="max-w-md mx-auto text-center py-16 flex flex-col items-center gap-3">
        <p className="text-sm text-rust-red font-semibold">{errorMsg || 'Penawaran tidak ditemukan'}</p>
        <Button variant="secondary" onClick={() => onNavigate && onNavigate('/permintaan')}>
          Kembali ke Permintaan Saya
        </Button>
      </div>
    );
  }

  const isAccepted = offer.status === 'accepted';
  const isDeclined = offer.status === 'declined';
  const isExpired = offer.status === 'expired' || offer.is_expired;
  const isSuperseded = offer.status === 'superseded';
  const isActionable = offer.status === 'sent' && !isExpired;

  return (
    <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('/permintaan')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest-dark transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Permintaan Saya</span>
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-forest">Surat Penawaran Resmi</span>
        <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em]">
          Tinjau Rincian Kesepakatan Biaya
        </h1>
        <p className="text-xs sm:text-sm text-sage-muted leading-relaxed">
          Penyedia telah memeriksa kebutuhan Anda dan menerbitkan rincian biaya resmi di bawah ini.
        </p>
      </div>

      <OfferBreakdown offer={offer} />

      {isActionable && (
        <div className="p-5 card-surface flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-xs text-sage-muted">Total yang Harus Dibayar Nanti</span>
            <span className="text-xl font-bold text-forest tabular-nums">
              {formatRupiah(offer.total_amount)}
            </span>
            <span className="text-xs text-sage-muted mt-0.5">
              Dibayarkan langsung kepada mitra setelah pekerjaan selesai & Anda setujui.
            </span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <Button
              variant="secondary"
              size="md"
              disabled={actionLoading}
              onClick={() => setRejectModalOpen(true)}
              className="flex-1 sm:flex-initial"
            >
              <XIcon className="w-4 h-4 text-sage-muted" />
              <span>Tolak / Minta Revisi</span>
            </Button>

            <Button
              variant="primary"
              size="md"
              disabled={actionLoading}
              onClick={() => setConfirmModalOpen(true)}
              className="flex-1 sm:flex-initial font-bold"
            >
              <CheckIcon className="w-4 h-4 text-white" />
              <span>Setujui Penawaran</span>
            </Button>
          </div>
        </div>
      )}

      {isAccepted && (
        <div className="p-4 bg-leaf/10 border border-leaf/30 rounded-md flex items-center justify-between gap-3 text-leaf">
          <div className="flex items-center gap-2.5">
            <CheckIcon className="w-5 h-5 text-leaf shrink-0" />
            <div className="flex flex-col">
              <span className="text-sm font-bold">Penawaran Ini Sudah Disetujui</span>
              <span className="text-xs text-leaf/80">Pesanan sudah terbit sesuai rincian dan jadwal di atas.</span>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => onNavigate && onNavigate(offer.booking_id ? `/pesanan/${offer.booking_id}` : '/pesanan')}>
            Lihat Pesanan
          </Button>
        </div>
      )}

      {isActionable && offer.valid_until && (
        <p className="text-xs text-sage-muted">
          Penawaran berlaku sampai <b className="text-forest-dark tabular-nums">{formatDateTimeWib(offer.valid_until)}</b>.
        </p>
      )}

      {(isExpired || isSuperseded) && (
        <div className="p-4 bg-turmeric/10 border border-turmeric/30 rounded-md text-xs text-forest-dark flex flex-col sm:flex-row sm:items-center justify-between gap-3" role="status">
          <div className="flex items-start gap-2">
            <InfoIcon className="w-5 h-5 shrink-0 text-turmeric" />
            <span>
              {isSuperseded
                ? 'Penawaran ini sudah digantikan versi yang lebih baru dari mitra.'
                : `Masa berlaku penawaran ini habis pada ${formatDateTimeWib(offer.valid_until)}. Minta mitra mengirim penawaran baru lewat chat.`}
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0"
            onClick={() => onNavigate && onNavigate(isSuperseded || !offer.conversation_id ? '/permintaan' : `/pesan/${offer.conversation_id}`)}
          >
            {isSuperseded ? 'Lihat Permintaan Saya' : 'Chat dengan Mitra'}
          </Button>
        </div>
      )}

      {isDeclined && (
        <div className="p-4 bg-rust-red/10 border border-rust-red/30 rounded-md text-xs text-rust-red flex items-center gap-2">
          <InfoIcon className="w-5 h-5 shrink-0" />
          <span>Anda menolak penawaran ini. Mitra dapat mengirim penawaran baru; pantau di halaman Permintaan Saya.</span>
        </div>
      )}

      <ConfirmationModal
        isOpen={confirmModalOpen}
        title="Setujui Penawaran"
        message={`Anda menyepakati total biaya ${formatRupiah(
          offer.total_amount
        )} dan jadwal yang tercantum. Setelah disetujui, pesanan langsung terbit dan alamat serta nomor HP Anda dibuka kepada mitra.`}
        confirmLabel="Ya, Setujui Penawaran"
        cancelLabel="Kembali Tinjau"
        onConfirm={handleAcceptConfirm}
        onCancel={() => setConfirmModalOpen(false)}
      />

      <ConfirmationModal
        isOpen={rejectModalOpen}
        title="Tolak Penawaran"
        message="Mitra akan diberi tahu dan dapat mengirim penawaran baru untuk permintaan yang sama."
        confirmLabel="Ya, Tolak Penawaran"
        cancelLabel="Batal"
        confirmVariant="secondary"
        onConfirm={handleDeclineConfirm}
        onCancel={() => setRejectModalOpen(false)}
      />
    </div>
  );
};
