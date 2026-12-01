import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '../../components/common/Button';
import { StatusPill } from '../../components/common/StatusPill';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { ClipboardIcon, ChatIcon, StoreIcon, ClockIcon, ArrowRightIcon } from '../../components/common/Icons';
import { useToast } from '../../context/ToastContext';
import { fetchInquiries, closeInquiry } from '../../api/buyer';
import { formatRupiah, formatDateTimeWib, statusTranslations } from '../../messages';

const TABS = [
  { key: 'open', label: 'Berjalan', match: (i) => ['open', 'quoted'].includes(i.status) },
  { key: 'accepted', label: 'Menjadi Pesanan', match: (i) => i.status === 'accepted' },
  { key: 'closed', label: 'Ditutup', match: (i) => ['closed', 'declined'].includes(i.status) },
  { key: 'all', label: 'Semua', match: () => true },
];

const nextStepText = (i) => {
  if (i.status === 'accepted') return 'Penawaran sudah Anda setujui dan menjadi pesanan.';
  if (i.status === 'closed') return 'Permintaan ini sudah Anda tutup.';
  if (i.open_offer_id) return 'Mitra sudah mengirim penawaran. Tinjau lalu setujui atau tolak.';
  if (i.latest_offer && i.latest_offer.status === 'expired') return 'Penawaran terakhir sudah kedaluwarsa. Minta penawaran baru lewat chat.';
  if (i.latest_offer && i.latest_offer.status === 'declined') return 'Anda menolak penawaran terakhir. Mitra dapat mengirim penawaran baru.';
  return 'Menunggu mitra mengirim penawaran. Anda bisa menindaklanjuti lewat chat.';
};

/** Halaman "Permintaan Saya": memantau permintaan layanan yang dikirim pelanggan dan penawaran yang masuk. */
export const BuyerInquiriesPage = ({ onNavigate }) => {
  const toast = useToast();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [tab, setTab] = useState('open');
  const [closing, setClosing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setInquiries(await fetchInquiries());
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memuat daftar permintaan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleClose = async () => {
    const target = closing;
    setClosing(null);
    setBusyId(target.id);
    try {
      const res = await closeInquiry(target.id);
      toast.success(res.message || 'Permintaan ditutup.');
      await load();
    } catch (err) {
      toast.error(err.message || 'Gagal menutup permintaan.');
    } finally {
      setBusyId(null);
    }
  };

  const active = TABS.find((t) => t.key === tab);
  const visible = inquiries.filter(active.match);

  return (
    <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-forest mb-1">
            <ClipboardIcon className="w-4 h-4" />
            <span>Permintaan Layanan</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em]">Permintaan Saya</h1>
          <p className="text-sm text-sage-muted mt-1">Pantau permintaan yang Anda kirim ke mitra dan penawaran yang masuk.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => onNavigate && onNavigate('/pesanan')}>
            Pesanan Saya
          </Button>
          <Button variant="primary" onClick={() => onNavigate && onNavigate('/jasa')}>
            Cari Jasa
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-hairline overflow-x-auto pb-px" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap tabular-nums ${
              tab === t.key ? 'border-forest text-forest font-semibold' : 'border-transparent text-sage-muted hover:text-forest-dark'
            }`}
          >
            {t.label} ({inquiries.filter(t.match).length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex flex-col gap-4">
          <LoadingSkeleton lines={4} />
          <LoadingSkeleton lines={4} />
        </div>
      ) : errorMsg ? (
        <ErrorState message={errorMsg} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          title={inquiries.length === 0 ? 'Belum ada permintaan' : 'Tidak ada permintaan di tab ini'}
          description={
            inquiries.length === 0
              ? 'Buka sebuah layanan lalu tekan "Ajukan Permintaan". Mitra akan membalas dengan penawaran biaya dan jadwal.'
              : 'Pilih tab lain untuk melihat permintaan dengan status berbeda.'
          }
          actionLabel={inquiries.length === 0 ? 'Cari Jasa' : undefined}
          onAction={inquiries.length === 0 ? () => onNavigate && onNavigate('/jasa') : undefined}
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {visible.map((i) => (
            <li key={i.id} className="card-surface p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onNavigate && onNavigate(`/jasa/${i.service_id}`)}
                    className="text-base font-semibold text-forest-dark hover:text-forest text-left leading-snug transition-colors"
                  >
                    {i.service_title}
                  </button>
                  <div className="flex items-center gap-1.5 text-xs text-sage-muted mt-0.5">
                    <StoreIcon className="w-3.5 h-3.5 text-forest shrink-0" />
                    <span>{i.provider_name}</span>
                  </div>
                </div>
                <StatusPill domain="inquiry" status={i.status} />
              </div>

              <p className="text-sm text-sage-muted line-clamp-2">{i.brief}</p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sage-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ClockIcon className="w-3.5 h-3.5" />
                  Dikirim {formatDateTimeWib(i.created_at)}
                </span>
                {i.desired_start_at && <span>Diinginkan: {formatDateTimeWib(i.desired_start_at)}</span>}
              </div>

              {i.latest_offer && (
                <div className="p-3 bg-cream rounded border border-sage-pastel flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-forest-dark">
                    Penawaran versi {i.latest_offer.version}:{' '}
                    <b className="tabular-nums">{formatRupiah(i.latest_offer.total_amount)}</b>{' '}
                    <span className="text-sage-muted">({statusTranslations.offer[i.latest_offer.status] || i.latest_offer.status})</span>
                  </span>
                  {i.latest_offer.status === 'sent' && (
                    <span className="text-sage-muted">Berlaku sampai {formatDateTimeWib(i.latest_offer.valid_until)}</span>
                  )}
                </div>
              )}

              <p className="text-xs font-semibold text-forest-dark">{nextStepText(i)}</p>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-sage-pastel">
                {i.booking_id ? (
                  <Button variant="primary" size="sm" onClick={() => onNavigate && onNavigate(`/pesanan/${i.booking_id}`)}>
                    <span>Lihat Pesanan {i.booking_code}</span>
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Button>
                ) : i.open_offer_id ? (
                  <Button variant="primary" size="sm" onClick={() => onNavigate && onNavigate(`/penawaran/${i.open_offer_id}`)}>
                    <span>Lihat Penawaran</span>
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Button>
                ) : i.latest_offer ? (
                  <Button variant="secondary" size="sm" onClick={() => onNavigate && onNavigate(`/penawaran/${i.latest_offer.id}`)}>
                    Lihat Penawaran Terakhir
                  </Button>
                ) : null}
                <Button variant="secondary" size="sm" onClick={() => onNavigate && onNavigate(`/pesan/${i.conversation_id}`)}>
                  <ChatIcon className="w-4 h-4" />
                  <span>Buka Chat</span>
                </Button>
                {['open', 'quoted'].includes(i.status) && (
                  <Button variant="subtle" size="sm" loading={busyId === i.id} onClick={() => setClosing(i)} className="ml-auto text-rust-red">
                    Tutup Permintaan
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmationModal
        isOpen={Boolean(closing)}
        title="Tutup Permintaan"
        message={`Permintaan untuk "${closing?.service_title || ''}" akan ditutup dan penawaran yang belum dijawab dianggap ditolak. Mitra diberi tahu agar tidak perlu menindaklanjuti.`}
        confirmLabel="Ya, Tutup Permintaan"
        cancelLabel="Batal"
        onConfirm={handleClose}
        onCancel={() => setClosing(null)}
      />
    </div>
  );
};
