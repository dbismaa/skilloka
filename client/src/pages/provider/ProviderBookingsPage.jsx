import React, { useState, useEffect } from 'react';
import { getProviderBookings } from '../../api/provider';
import { formatRupiah } from '../../messages';
import { StatusPill } from '../../components/common/StatusPill';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { Button } from '../../components/common/Button';
import { ArrowLeftIcon, ClockIcon, MapPinIcon, ArrowRightIcon } from '../../components/common/Icons';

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

    const filteredBookings = bookings.filter(item => {
        if (activeTab === 'active') return item.status === 'confirmed' || item.status === 'in_progress';
        if (activeTab === 'completed') return item.status === 'completed';
        if (activeTab === 'cancelled') return item.status === 'cancelled';
        return true;
    });

    return (
        <div className="w-full space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-hairline pb-4">
                <div className="space-y-1">
                    <button 
                        type="button"
                        onClick={() => handleNav('/mitra')} 
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-brick mb-1"
                    >
                        <ArrowLeftIcon className="w-4 h-4" />
                        Kembali ke Ringkasan Kios
                    </button>
                    <h1 className="text-2xl font-bold tracking-tight text-ink">Buku Pesanan Kerja Mitra</h1>
                    <p className="text-xs text-ink-soft">Daftar Surat Perintah Kerja (SPK) yang telah disepakati dan siap dieksekusi</p>
                </div>

                <div className="flex border border-hairline bg-surface p-1 text-xs font-medium">
                    <button
                        onClick={() => setActiveTab('active')}
                        className={`px-3 py-1.5 transition-colors ${activeTab === 'active' ? 'bg-brick text-white font-bold' : 'text-ink-soft hover:text-ink'}`}
                    >
                        Aktif / Berjalan ({bookings.filter(b => b.status === 'confirmed' || b.status === 'in_progress').length})
                    </button>
                    <button
                        onClick={() => setActiveTab('completed')}
                        className={`px-3 py-1.5 transition-colors ${activeTab === 'completed' ? 'bg-brick text-white font-bold' : 'text-ink-soft hover:text-ink'}`}
                    >
                        Selesai ({bookings.filter(b => b.status === 'completed').length})
                    </button>
                    <button
                        onClick={() => setActiveTab('all')}
                        className={`px-3 py-1.5 transition-colors ${activeTab === 'all' ? 'bg-brick text-white font-bold' : 'text-ink-soft hover:text-ink'}`}
                    >
                        Semua ({bookings.length})
                    </button>
                </div>
            </div>

            {filteredBookings.length === 0 ? (
                <EmptyState 
                    title="Tidak ada pesanan pada filter ini"
                    description="Belum ada catatan pesanan kerja dengan status yang Anda pilih."
                />
            ) : (
                <div className="space-y-4">
                    {filteredBookings.map((bk) => (
                        <div key={bk.id} className="bg-surface border border-hairline p-5 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-hairline pb-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <StatusPill status={bk.status} />
                                        <span className="text-xs font-bold text-ink-soft uppercase tracking-wider">
                                            #{bk.id}
                                        </span>
                                        <span className="text-xs font-semibold px-2 py-0.5 bg-paper text-ink border border-hairline">
                                            {bk.mode === 'onsite' ? 'Panggilan Datang ke Alamat' : 'Dikerjakan di Kios Bengkel'}
                                        </span>
                                    </div>
                                    <h2 className="text-lg font-bold text-ink">{bk.serviceTitle}</h2>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-xs text-ink-soft">Nilai Kesepakatan</p>
                                    <p className="text-lg font-bold text-ink tabular-nums">{formatRupiah(bk.subtotal)}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs text-ink-soft">
                                <div>
                                    <p className="font-semibold text-ink">Pemesan / Pelanggan:</p>
                                    <p>{bk.buyerName}</p>
                                    <p className="text-ink-soft">{bk.buyerPhone}</p>
                                </div>
                                <div>
                                    <p className="font-semibold text-ink flex items-center gap-1">
                                        <ClockIcon className="w-3.5 h-3.5 text-ink-soft" />
                                        Jadwal Pelaksanaan:
                                    </p>
                                    <p className="text-ink font-medium">{bk.scheduledStart}</p>
                                    <p>s.d. {bk.scheduledEnd}</p>
                                </div>
                                <div>
                                    <p className="font-semibold text-ink flex items-center gap-1">
                                        <MapPinIcon className="w-3.5 h-3.5 text-ink-soft" />
                                        Alamat Pengerjaan:
                                    </p>
                                    <p className="text-ink line-clamp-2">
                                        {bk.mode === 'onsite' ? bk.buyerAddress : 'Di Kios Bengkel Mitra'}
                                    </p>
                                </div>
                            </div>

                            <div className="border-t border-hairline pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <span className="text-xs text-ink-soft">
                                    Rincian: {bk.items.length} item pekerjaan dicatat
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
