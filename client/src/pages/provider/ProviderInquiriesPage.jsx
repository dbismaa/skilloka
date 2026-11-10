import React, { useState, useEffect } from 'react';
import { getProviderInquiries } from '../../api/provider';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { Button } from '../../components/common/Button';
import { ArrowLeftIcon, MapPinIcon, ClockIcon } from '../../components/common/Icons';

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

    const filteredInquiries = inquiries.filter(item => {
        if (activeTab === 'open') return item.status === 'open';
        if (activeTab === 'quoted') return item.status === 'quoted';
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
                    <h1 className="text-2xl font-bold tracking-tight text-ink">Antrean Pertanyaan Layanan</h1>
                    <p className="text-xs text-ink-soft">Daftar calon pelanggan yang mengajukan pertanyaan dan meminta taksiran harga</p>
                </div>

                <div className="flex border border-hairline bg-surface p-1 text-xs font-medium">
                    <button
                        onClick={() => setActiveTab('all')}
                        className={`px-3 py-1.5 transition-colors ${activeTab === 'all' ? 'bg-brick text-white font-bold' : 'text-ink-soft hover:text-ink'}`}
                    >
                        Semua ({inquiries.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('open')}
                        className={`px-3 py-1.5 transition-colors ${activeTab === 'open' ? 'bg-brick text-white font-bold' : 'text-ink-soft hover:text-ink'}`}
                    >
                        Perlu Ditanggapi ({inquiries.filter(i => i.status === 'open').length})
                    </button>
                    <button
                        onClick={() => setActiveTab('quoted')}
                        className={`px-3 py-1.5 transition-colors ${activeTab === 'quoted' ? 'bg-brick text-white font-bold' : 'text-ink-soft hover:text-ink'}`}
                    >
                        Sudah Dikutip ({inquiries.filter(i => i.status === 'quoted').length})
                    </button>
                </div>
            </div>

            {filteredInquiries.length === 0 ? (
                <EmptyState 
                    title="Tidak ada pertanyaan pada filter ini"
                    description="Belum ada pertanyaan pelanggan yang sesuai dengan status saringan yang dipilih."
                />
            ) : (
                <div className="space-y-4">
                    {filteredInquiries.map((inq) => (
                        <div key={inq.id} className="bg-surface border border-hairline p-5 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className={`text-xs font-bold px-2 py-0.5 uppercase tracking-wider ${inq.status === 'open' ? 'bg-turmeric/10 text-turmeric border border-turmeric/20' : 'bg-leaf/10 text-leaf border border-leaf/20'}`}>
                                            {inq.status === 'open' ? 'Menunggu Penawaran' : 'Penawaran Terkirim'}
                                        </span>
                                        <span className="text-xs font-semibold px-2 py-0.5 bg-paper text-ink-soft border border-hairline">
                                            {inq.mode === 'onsite' ? 'Panggilan ke Lokasi' : 'Pengerjaan di Kios'}
                                        </span>
                                    </div>
                                    <h2 className="text-lg font-bold text-ink">{inq.serviceTitle}</h2>
                                </div>
                                <div className="text-right text-xs text-ink-soft shrink-0">
                                    ID: <span className="font-semibold text-ink">{inq.id}</span>
                                </div>
                            </div>

                            <div className="bg-paper p-3.5 border border-hairline space-y-1 text-sm">
                                <p className="text-xs font-bold text-ink-soft uppercase tracking-wider">Uraian Masalah / Kebutuhan Pelanggan:</p>
                                <p className="text-ink leading-relaxed">{inq.problemDescription}</p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs text-ink-soft pt-1">
                                <div>
                                    <p className="font-medium text-ink">Nama Pelanggan:</p>
                                    <p>{inq.buyerName}</p>
                                </div>
                                <div>
                                    <p className="font-medium text-ink flex items-center gap-1">
                                        <MapPinIcon className="w-3.5 h-3.5" />
                                        Lokasi Pelanggan:
                                    </p>
                                    <p>{inq.district} <span className="text-brick font-semibold">({inq.distanceEstimate})</span></p>
                                    <p className="text-[11px] text-ink-soft mt-0.5">*Alamat presisi tertutup demi privasi hingga pesanan disetujui.</p>
                                </div>
                                <div>
                                    <p className="font-medium text-ink flex items-center gap-1">
                                        <ClockIcon className="w-3.5 h-3.5" />
                                        Jadwal yang Diharapkan:
                                    </p>
                                    <p>{inq.preferredDate} ({inq.preferredTime})</p>
                                </div>
                            </div>

                            <div className="border-t border-hairline pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <span className="text-xs text-ink-soft">
                                    Diterima pada {new Date(inq.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} WIB
                                </span>

                                <div className="flex gap-2">
                                    {inq.status === 'open' ? (
                                        <Button
                                            variant="primary"
                                            size="md"
                                            onClick={() => handleNav(`/mitra/permintaan-langsung/${inq.id}/buat-penawaran`)}
                                        >
                                            Buat Nota Penawaran Formal
                                        </Button>
                                    ) : (
                                        <span className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-leaf bg-leaf/10 border border-leaf/20">
                                            ✓ Penawaran Sudah Terbit
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
