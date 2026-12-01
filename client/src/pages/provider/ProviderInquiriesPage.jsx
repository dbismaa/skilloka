import React, { useState, useEffect } from 'react';
import { getProviderInquiries } from '../../api/provider';
import { formatRupiah, formatDateTimeWib, serviceModeLabels, statusTranslations } from '../../messages';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { Button } from '../../components/common/Button';
import { ArrowLeftIcon, MapPinIcon, ClockIcon, LockIcon, PhoneIcon } from '../../components/common/Icons';

// Label status permintaan dari sudut pandang mitra (kamus bersama ditulis untuk pelanggan)
const INQUIRY_STATUS = {
    open: { label: 'Menunggu Penawaran Anda', className: 'bg-turmeric/10 text-turmeric border-turmeric/20' },
    quoted: { label: 'Penawaran Terkirim', className: 'bg-leaf/10 text-leaf border-leaf/20' },
    accepted: { label: 'Disetujui, Menjadi Pesanan', className: 'bg-leaf/10 text-leaf border-leaf/20' },
    declined: { label: 'Ditolak Pelanggan', className: 'bg-rust-red/10 text-rust-red border-rust-red/30' },
    closed: { label: 'Ditutup Pelanggan', className: 'bg-paper text-ink-soft border-hairline' },
};

const LOCAL_OFFER_STATUS_LABELS = {
    sent: 'Menunggu Jawaban Pelanggan',
    accepted: 'Disetujui Pelanggan',
    declined: 'Ditolak Pelanggan',
    expired: 'Kedaluwarsa',
    superseded: 'Diganti Versi Baru',
};

const offerStatusLabel = (status) =>
    LOCAL_OFFER_STATUS_LABELS[status] || (statusTranslations.offer || {})[status] || status;

const OFFER_STATUS_CLASS = {
    sent: 'text-turmeric',
    accepted: 'text-leaf',
    declined: 'text-rust-red',
    expired: 'text-ink-soft',
    superseded: 'text-ink-soft',
};

const FINISHED_STATUSES = ['accepted', 'declined', 'closed'];

const TABS = [
    { key: 'all', label: 'Semua', match: () => true },
    { key: 'open', label: 'Perlu Ditanggapi', match: (i) => i.status === 'open' },
    { key: 'quoted', label: 'Sudah Ditawar', match: (i) => i.status === 'quoted' },
    { key: 'finished', label: 'Selesai / Ditutup', match: (i) => FINISHED_STATUSES.includes(i.status) },
];

const toWhatsappNumber = (phone) => {
    const digits = String(phone).replace(/[^0-9]/g, '');
    return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
};

export const ProviderInquiriesPage = ({ onNavigate }) => {
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [inquiries, setInquiries] = useState([]);
    const [activeTab, setActiveTab] = useState('all');

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        getProviderInquiries().then(data => {
            setInquiries(data);
            setLoading(false);
        }).catch(err => {
            setLoadError(err.message || 'Gagal memuat data.');
            setLoading(false);
        });
    }, [reloadKey]);

    const handleNav = (path) => {
        if (onNavigate) {
            onNavigate(path);
        } else {
            window.location.href = path;
        }
    };

    if (loading) {
        return (
            <div className="w-full space-y-4">
                <LoadingSkeleton lines={4} />
                <LoadingSkeleton lines={6} />
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="w-full">
                <ErrorState message={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
            </div>
        );
    }

    const currentTab = TABS.find((t) => t.key === activeTab) || TABS[0];
    const filteredInquiries = inquiries.filter(currentTab.match);

    return (
        <div className="w-full space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-hairline pb-4">
                <div className="space-y-1">
                    <button
                        type="button"
                        onClick={() => handleNav('/mitra')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-brick mb-1"
                    >
                        <ArrowLeftIcon className="w-4 h-4" />
                        Kembali ke Ringkasan Kios
                    </button>
                    <h1 className="text-2xl font-bold tracking-tight text-ink">Antrean Pertanyaan Layanan</h1>
                    <p className="text-xs text-ink-soft">Daftar calon pelanggan yang mengajukan pertanyaan dan meminta taksiran harga</p>
                </div>

                <div className="flex flex-wrap border border-hairline bg-surface p-1 text-xs font-medium">
                    {TABS.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setActiveTab(tab.key)}
                            className={`px-3 py-1.5 transition-colors ${activeTab === tab.key ? 'bg-brick text-white font-bold' : 'text-ink-soft hover:text-ink'}`}
                        >
                            {tab.label} ({inquiries.filter(tab.match).length})
                        </button>
                    ))}
                </div>
            </div>

            {filteredInquiries.length === 0 ? (
                <EmptyState
                    title="Tidak ada pertanyaan pada filter ini"
                    description={`Belum ada pertanyaan pelanggan pada tab "${currentTab.label}".`}
                />
            ) : (
                <div className="space-y-4">
                    {filteredInquiries.map((inq) => {
                        const st = INQUIRY_STATUS[inq.status] || { label: inq.status, className: 'bg-paper text-ink-soft border-hairline' };
                        const canOffer = inq.status === 'open' || inq.status === 'quoted';
                        return (
                            <div key={inq.id} className="bg-surface border border-hairline p-5 space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`text-xs font-bold px-2 py-0.5 uppercase tracking-wider border ${st.className}`}>
                                                {st.label}
                                            </span>
                                            <span className="text-xs font-semibold px-2 py-0.5 bg-paper text-ink-soft border border-hairline">
                                                {serviceModeLabels[inq.mode] || inq.mode || 'Mode belum ditentukan'}
                                            </span>
                                        </div>
                                        <h2 className="text-lg font-bold text-ink break-words">{inq.serviceTitle}</h2>
                                    </div>
                                    <div className="sm:text-right text-xs text-ink-soft shrink-0">
                                        Permintaan <span className="font-semibold text-ink">#{inq.id}</span>
                                    </div>
                                </div>

                                <div className="bg-paper p-3.5 border border-hairline space-y-1 text-sm">
                                    <p className="text-xs font-bold text-ink-soft uppercase tracking-wider">Uraian Masalah / Kebutuhan Pelanggan:</p>
                                    <p className="text-ink leading-relaxed break-words">{inq.problemDescription}</p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs text-ink-soft pt-1">
                                    <div>
                                        <p className="font-medium text-ink">Nama Pelanggan:</p>
                                        <p>{inq.buyerName}</p>
                                        {inq.contactUnlocked && inq.buyerPhone && (
                                            <a
                                                href={`https://wa.me/${toWhatsappNumber(inq.buyerPhone)}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 font-bold text-brick hover:underline mt-0.5"
                                            >
                                                <PhoneIcon className="w-3.5 h-3.5" />
                                                {inq.buyerPhone}
                                            </a>
                                        )}
                                    </div>
                                    <div>
                                        <p className="font-medium text-ink flex items-center gap-1">
                                            <MapPinIcon className="w-3.5 h-3.5" />
                                            Lokasi Pelanggan:
                                        </p>
                                        {inq.contactUnlocked && inq.fullAddress ? (
                                            <>
                                                <p className="text-ink break-words">{inq.fullAddress}</p>
                                                {inq.accessNotes && <p className="mt-0.5">Patokan: {inq.accessNotes}</p>}
                                            </>
                                        ) : inq.areaName ? (
                                            <p>Kecamatan {inq.areaName}</p>
                                        ) : (
                                            <p>{inq.mode === 'workshop' ? 'Pelanggan datang ke kios Anda' : 'Tanpa alamat kunjungan'}</p>
                                        )}
                                    </div>
                                    <div>
                                        <p className="font-medium text-ink flex items-center gap-1">
                                            <ClockIcon className="w-3.5 h-3.5" />
                                            Jadwal yang Diharapkan:
                                        </p>
                                        <p>{inq.preferredDate} ({inq.preferredTime})</p>
                                    </div>
                                </div>

                                {!inq.contactUnlocked && (
                                    <p className="flex items-start gap-1.5 text-[11px] text-ink-soft bg-paper border border-hairline p-2.5">
                                        <LockIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                        <span>
                                            Alamat lengkap dan nomor HP pelanggan terbuka setelah pelanggan menyetujui penawaran Anda.
                                            {inq.hasAddress ? ' Untuk sekarang hanya kecamatan yang ditampilkan.' : ''}
                                        </span>
                                    </p>
                                )}

                                {inq.offers.length > 0 && (
                                    <div className="border-t border-hairline pt-3 space-y-1.5">
                                        <p className="text-xs font-bold text-ink-soft uppercase tracking-wider">Riwayat Penawaran Anda</p>
                                        <ul className="space-y-1.5">
                                            {inq.offers.map((o) => (
                                                <li key={o.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs bg-paper border border-hairline px-3 py-2">
                                                    <span className="text-ink min-w-0">
                                                        <span className="font-bold">Versi {o.versionNo}</span>
                                                        <span className="text-ink-soft"> · {formatDateTimeWib(o.plannedStartAt)}</span>
                                                    </span>
                                                    <span className="flex items-center gap-3 shrink-0">
                                                        <span className="font-semibold text-ink tabular-nums">{formatRupiah(o.total)}</span>
                                                        <span className={`font-bold ${OFFER_STATUS_CLASS[o.status] || 'text-ink-soft'}`}>
                                                            {offerStatusLabel(o.status)}
                                                        </span>
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                <div className="border-t border-hairline pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <span className="text-xs text-ink-soft">
                                        Diterima {formatDateTimeWib(inq.createdAt)}
                                    </span>

                                    <div className="flex flex-col sm:flex-row gap-2">
                                        {canOffer && (
                                            <Button
                                                variant={inq.status === 'open' ? 'primary' : 'secondary'}
                                                size="md"
                                                onClick={() => handleNav(`/mitra/permintaan-langsung/${inq.id}/buat-penawaran`)}
                                            >
                                                {inq.status === 'open' ? 'Buat Penawaran' : 'Kirim Penawaran Revisi'}
                                            </Button>
                                        )}
                                        {inq.status === 'accepted' && inq.bookingId && (
                                            <Button
                                                variant="secondary"
                                                size="md"
                                                onClick={() => handleNav(`/mitra/pesanan/${inq.bookingId}`)}
                                            >
                                                Buka Pesanan
                                            </Button>
                                        )}
                                        {inq.status === 'declined' && (
                                            <span className="text-xs text-ink-soft">Pelanggan menolak penawaran. Permintaan ini sudah berakhir.</span>
                                        )}
                                        {inq.status === 'closed' && (
                                            <span className="text-xs text-ink-soft">Pelanggan menutup permintaan ini. Penawaran baru tidak bisa dikirim.</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
