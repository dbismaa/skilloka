import React, { useState, useEffect } from 'react';
import { OfferBreakdown } from '../../components/transaction/OfferBreakdown';
import { Button } from '../../components/common/Button';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { useToast } from '../../context/ToastContext';
import { ArrowLeftIcon, CheckIcon, XIcon, InfoIcon } from '../../components/common/Icons';
import { fetchOfferDetail, acceptOffer, declineOffer } from '../../api/buyer';
import { formatRupiah, messages } from '../../messages';

export const OfferDetailPage = ({ offerId = 301, onNavigate }) => {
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
      toast.success('Penawaran disetujui! Slot jadwal kerja resmi dikunci dan pesanan diterbitkan.');
      if (onNavigate) {
        onNavigate(`/pesanan/${booking.id}`);
      }
    } catch (err) {
      toast.error(err.message || 'Gagal menyetujui penawaran.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeclineConfirm = async () => {
    setRejectModalOpen(false);
    setActionLoading(true);
    try {
      await declineOffer(offer.id);
      toast.info('Penawaran ditolak. Mitra telah diberitahu untuk merevisi penawaran.');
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
        <div className="w-32 h-6 bg-hairline rounded" />
        <div className="w-full h-96 bg-hairline rounded-md" />
      </div>
    );
  }

  if (errorMsg || !offer) {
    return (
      <div className="max-w-md mx-auto text-center py-16 flex flex-col items-center gap-3">
        <p className="text-sm text-rust-red font-semibold">{errorMsg || 'Penawaran tidak ditemukan'}</p>
        <Button variant="secondary" onClick={() => onNavigate && onNavigate('/')}>
          Kembali ke Beranda
        </Button>
      </div>
    );
  }

  const isAccepted = offer.status === 'accepted';
  const isDeclined = offer.status === 'declined';
  const isActionable = offer.status === 'sent';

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
            SURAT PENAWARAN RESMI
          </span>
          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500 text-ink">
            DEMO
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
          Tinjau Rincian Kesepakatan Biaya
        </h1>
        <p className="text-xs text-ink-soft leading-relaxed">
          Penyedia telah memeriksa kebutuhan Anda dan menerbitkan rincian biaya resmi di bawah ini.
        </p>
      </div>

      <OfferBreakdown offer={offer} />

      {isActionable && (
        <div className="p-5 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-xs text-ink-soft uppercase tracking-wider">Total yang Harus Dibayar Nanti:</span>
            <span className="text-xl font-bold text-brick tabular-nums">
              {formatRupiah(offer.total_amount)}
            </span>
            <span className="text-[11px] text-ink-soft mt-0.5">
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
              <XIcon className="w-4 h-4 text-ink-soft" />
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
              <span className="text-xs text-leaf/80">Jadwal resmi telah dikunci dalam kontrak pesanan.</span>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => onNavigate && onNavigate('/pesanan/701')}>
            Lihat Pesanan
          </Button>
        </div>
      )}

      {isDeclined && (
        <div className="p-4 bg-rust-red/10 border border-rust-red/30 rounded-md text-xs text-rust-red flex items-center gap-2">
          <InfoIcon className="w-5 h-5 shrink-0" />
          <span>Penawaran ini telah ditolak. Silakan tunggu versi revisi dari penyedia atau cari penyedia lain.</span>
        </div>
      )}

      <ConfirmationModal
        isOpen={confirmModalOpen}
        title="Setujui Penawaran & Kunci Jadwal"
        message={`Dengan menyetujui, Anda menyepakati rincian biaya sebesar ${formatRupiah(
          offer.total_amount
        )} dan jadwal pelaksanaan yang tercantum. Sistem akan mengunci slot waktu mitra untuk Anda.`}
        confirmLabel="Ya, Setujui Penawaran"
        cancelLabel="Kembali Tinjau"
        onConfirm={handleAcceptConfirm}
        onCancel={() => setConfirmModalOpen(false)}
      />

      <ConfirmationModal
        isOpen={rejectModalOpen}
        title="Tolak / Minta Revisi Penawaran"
        message="Apakah Anda yakin ingin menolak penawaran ini? Mitra akan diberitahu agar dapat menerbitkan rincian penawaran versi baru."
        confirmLabel="Ya, Tolak Penawaran"
        cancelLabel="Batal"
        confirmVariant="secondary"
        onConfirm={handleDeclineConfirm}
        onCancel={() => setRejectModalOpen(false)}
      />
    </div>
  );
};
