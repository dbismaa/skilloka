import React, { useState, useEffect } from 'react';
import { getProviderBookings } from '../../api/provider';
import { formatRupiah, serviceModeLabels, statusTranslations } from '../../messages';
import { StatusPill } from '../../components/common/StatusPill';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { Button } from '../../components/common/Button';
import { ArrowLeftIcon, ClockIcon, MapPinIcon, ArrowRightIcon } from '../../components/common/Icons';

// Cadangan bila kamus status bersama belum memuat status ini
const LOCAL_BOOKING_STATUS_LABELS = {
    on_the_way: 'Mitra Menuju Lokasi',
    awaiting_buyer_approval: 'Menunggu Konfirmasi Pelanggan',
};

const ACTIVE_STATUSES = ['confirmed', 'on_the_way', 'in_progress', 'awaiting_buyer_approval', 'disputed'];

const TABS = [
    { key: 'active', label: 'Berjalan', match: (b) => ACTIVE_STATUSES.includes(b.status) },
    { key: 'completed', label: 'Selesai', match: (b) => b.status === 'completed' },
    { key: 'cancelled', label: 'Dibatalkan', match: (b) => b.status === 'cancelled' },
    { key: 'all', label: 'Semua', match: () => true },
];

const NEXT_STEP_HINTS = {
    confirmed: 'Menunggu Anda berangkat atau mulai mengerjakan.',
    on_the_way: 'Anda sedang menuju lokasi. Tandai saat tiba.',
    in_progress: 'Sedang dikerjakan. Ajukan penyelesaian bila sudah beres.',
    awaiting_buyer_approval: 'Menunggu pelanggan mengonfirmasi hasil (otomatis selesai setelah 3×24 jam).',
    disputed: 'Sedang dimediasi admin.',
};

const BookingStatusBadge = ({ status }) => {
    if (statusTranslations.booking[status] || !LOCAL_BOOKING_STATUS_LABELS[status]) {
        return <StatusPill status={status} />;
    }
    return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border bg-turmeric/10 text-turmeric border-turmeric/30">
            <ClockIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{LOCAL_BOOKING_STATUS_LABELS[status]}</span>
        </span>
    );
};

export const ProviderBookingsPage = ({ onNavigate }) => {
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [bookings, setBookings] = useState([]);
    const [activeTab, setActiveTab] = useState('active');

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        getProviderBookings().then(data => {
            setBookings(data);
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
    const filteredBookings = bookings.filter(currentTab.match);

    return (
        <div className="w-full space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-sage-pastel pb-4">
                <div className="space-y-1">
                    <button 
                        type="button"
                        onClick={() => handleNav('/mitra')} 
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest mb-1"
                    >
                        <ArrowLeftIcon className="w-4 h-4" />
                        Kembali ke Ringkasan Kios
                    </button>
                    <h1 className="text-2xl font-bold tracking-tight text-forest-dark">Buku Pesanan Kerja Mitra</h1>
                    <p className="text-xs text-sage-muted">Pesanan yang sudah disepakati pelanggan, dari terkonfirmasi sampai selesai.</p>
                </div>

                <div className="flex flex-wrap border border-hairline bg-white p-1 text-xs font-medium rounded-xl shadow-xs">
                    {TABS.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setActiveTab(tab.key)}
                            className={`px-3 py-1.5 rounded-lg transition-colors tabular-nums ${activeTab === tab.key ? 'bg-forest text-white font-semibold' : 'text-sage-muted hover:text-forest-dark'}`}
                        >
                            {tab.label} ({bookings.filter(tab.match).length})
                        </button>
                    ))}
                </div>
            </div>

            {filteredBookings.length === 0 ? (
                <EmptyState 
                    title="Tidak ada pesanan pada filter ini"
                    description={`Belum ada pesanan pada tab "${currentTab.label}".`}
                />
            ) : (
                <div className="space-y-4">
                    {filteredBookings.map((bk) => (
                        <div key={bk.id} className="card-surface p-5 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-hairline pb-3">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <BookingStatusBadge status={bk.status} />
                                        <span className="text-xs font-medium text-sage-muted tabular-nums">
                                            {bk.bookingCode || `#${bk.id}`}
                                        </span>
                                        <span className="text-xs font-medium px-2.5 py-0.5 bg-cream text-forest-dark border border-hairline rounded-full">
                                            {serviceModeLabels[bk.mode] || bk.mode}
                                        </span>
                                    </div>
                                    <h2 className="text-base sm:text-lg font-semibold text-forest-dark">{bk.serviceTitle}</h2>
                                    {NEXT_STEP_HINTS[bk.status] && (
                                        <p className="text-xs text-sage-muted">{NEXT_STEP_HINTS[bk.status]}</p>
                                    )}
                                </div>
                                <div className="sm:text-right shrink-0">
                                    <p className="text-xs text-sage-muted">Total Biaya Saat Ini</p>
                                    <p className="text-lg font-bold text-forest-dark tabular-nums">{formatRupiah(bk.subtotal)}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs text-sage-muted">
                                <div>
                                    <p className="font-semibold text-forest-dark">Pemesan / Pelanggan:</p>
                                    <p>{bk.buyerName}</p>
                                    <p className="text-sage-muted">
                                        {bk.hasBuyerContact ? bk.buyerPhone : bk.status === 'cancelled' ? 'Kontak ditutup (pesanan dibatalkan)' : 'Nomor tidak tersedia'}
                                    </p>
                                </div>
                                <div>
                                    <p className="font-semibold text-forest-dark flex items-center gap-1">
                                        <ClockIcon className="w-3.5 h-3.5 text-sage-muted" />
                                        Jadwal Pelaksanaan:
                                    </p>
                                    <p className="text-forest-dark font-medium">{bk.scheduledStart}</p>
                                    <p>s.d. {bk.scheduledEnd}</p>
                                </div>
                                <div>
                                    <p className="font-semibold text-forest-dark flex items-center gap-1">
                                        <MapPinIcon className="w-3.5 h-3.5 text-sage-muted" />
                                        Alamat Pengerjaan:
                                    </p>
                                    <p className="text-forest-dark line-clamp-2">
                                        {bk.mode === 'onsite'
                                            ? bk.buyerAddress || 'Lihat di detail pesanan'
                                            : bk.mode === 'remote' ? 'Jarak jauh, tanpa kunjungan' : 'Di kios Anda'}
                                    </p>
                                </div>
                            </div>

                            <div className="border-t border-sage-pastel pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <span className="text-xs text-sage-muted min-w-0 break-words">
                                    {bk.status === 'cancelled' && bk.cancellationReason
                                        ? `Alasan batal: ${bk.cancellationReason}`
                                        : `Rincian: ${bk.items.length} item pekerjaan dicatat`}
                                </span>
                                <Button
                                    variant="primary"
                                    size="md"
                                    onClick={() => handleNav(`/mitra/pesanan/${bk.id}`)}
                                >
                                    Buka Lembar Kerja SPK
                                    <ArrowRightIcon className="w-4 h-4 ml-1.5" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
