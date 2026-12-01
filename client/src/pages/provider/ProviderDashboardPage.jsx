import React, { useState, useEffect } from 'react';
import { getProviderProfile, updateProviderAvailability, getProviderMetrics, getProviderInquiries, getProviderBookings } from '../../api/provider';
import { formatRupiah } from '../../messages';
import { useToast } from '../../context/ToastContext';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { Button } from '../../components/common/Button';
import { StatusPill } from '../../components/common/StatusPill';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { ClockIcon, MapPinIcon, CheckCircleIcon, ArrowRightIcon, AlertCircleIcon, InfoIcon } from '../../components/common/Icons';
import { fetchProviderProfileSettings } from '../../api/account';

export const ProviderDashboardPage = ({ onNavigate }) => {
    const { showToast: addToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [profile, setProfile] = useState(null);
    const [metrics, setMetrics] = useState(null);
    const [inquiries, setInquiries] = useState([]);
    const [bookings, setBookings] = useState([]);
    const [toggleModalOpen, setToggleModalOpen] = useState(false);

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        Promise.all([
            getProviderProfile(),
            getProviderMetrics(),
            getProviderInquiries(),
            getProviderBookings()
        ]).then(([prof, met, inqs, bks]) => {
            setProfile(prof);
            setMetrics(met);
            setInquiries(inqs);
            setBookings(bks);
            setLoading(false);
        }).catch(err => {
            setLoadError(err.message || 'Gagal memuat ringkasan kios.');
            setLoading(false);
        });
    }, [reloadKey]);

    // getProviderProfile() belum meneruskan alasan penolakan, jadi diambil terpisah hanya saat status ditolak.
    const [rejectionReason, setRejectionReason] = useState('');
    const onboardingStatus = profile ? profile.onboardingStatus : null;
    const mappedRejectionReason = profile ? profile.rejectionReason : null;
    useEffect(() => {
        if (onboardingStatus !== 'rejected') return undefined;
        if (mappedRejectionReason) {
            setRejectionReason(mappedRejectionReason);
            return undefined;
        }
        let active = true;
        fetchProviderProfileSettings()
            .then((data) => active && setRejectionReason((data.profile && data.profile.rejection_reason) || ''))
            .catch(() => {});
        return () => { active = false; };
    }, [onboardingStatus, mappedRejectionReason]);

    const handleConfirmToggleAvailability = () => {
        // Server membalik status; tampilan mengikuti nilai baru dari server
        updateProviderAvailability().then(({ isAvailable }) => {
            setProfile(prev => ({ ...prev, isAvailable }));
            setToggleModalOpen(false);
            addToast({
                type: 'success',
                message: isAvailable 
                    ? 'Status ketersediaan aktif: Kios Anda sekarang menerima pesanan baru.' 
                    : 'Status ketersediaan ditutup: Kios Anda sedang istirahat dari pesanan baru.'
            });
        }).catch(err => {
            setToggleModalOpen(false);
            addToast({ type: 'error', message: err.message || 'Gagal mengubah status ketersediaan.' });
        });
    };

    const handleNav = (path) => {
        if (onNavigate) {
            onNavigate(path);
        } else {
            window.location.href = path;
        }
    };

    if (loading) {
        return (
            <div className="w-full space-y-6">
                <LoadingSkeleton lines={4} />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <LoadingSkeleton lines={2} />
                    <LoadingSkeleton lines={2} />
                    <LoadingSkeleton lines={2} />
                    <LoadingSkeleton lines={2} />
                </div>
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

    const urgentInquiries = inquiries.filter(i => i.status === 'open');
    const activeBookings = bookings.filter(b => b.status === 'confirmed' || b.status === 'in_progress');

    return (
        <div className="w-full space-y-8">
            {(onboardingStatus === 'draft' || onboardingStatus === 'rejected') && (
                <div className={`p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${onboardingStatus === 'rejected' ? 'bg-rust-red/10 border-rust-red/30' : 'bg-turmeric/10 border-turmeric/40'}`}>
                    <div className="flex items-start gap-3 min-w-0">
                        {onboardingStatus === 'rejected'
                            ? <AlertCircleIcon className="w-5 h-5 text-rust-red shrink-0 mt-0.5" />
                            : <InfoIcon className="w-5 h-5 text-turmeric shrink-0 mt-0.5" />}
                        <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-bold text-forest-dark">
                                {onboardingStatus === 'rejected' ? 'Pengajuan verifikasi Anda ditolak admin' : 'Layanan Anda belum tampil di katalog'}
                            </p>
                            <p className="text-xs text-sage-muted leading-relaxed break-words">
                                {onboardingStatus === 'rejected'
                                    ? `${rejectionReason ? `Alasan: ${rejectionReason.replace(/[.\s]+$/, '')}. ` : ''}Perbaiki profil atau dokumen, lalu ajukan ulang.`
                                    : 'Profil masih draf. Lengkapi profil kios dan ajukan verifikasi agar admin bisa menyetujuinya.'}
                            </p>
                        </div>
                    </div>
                    <Button variant="primary" size="sm" onClick={() => handleNav('/mitra/profil')} className="shrink-0 self-start sm:self-auto">
                        {onboardingStatus === 'rejected' ? 'Perbaiki dan Ajukan Ulang' : 'Lengkapi Profil'}
                    </Button>
                </div>
            )}
            {onboardingStatus === 'pending' && (
                <div className="p-4 bg-cream border border-sage-bar flex items-start gap-3 rounded-2xl">
                    <ClockIcon className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                        <p className="text-sm font-bold text-forest-dark">Profil Anda sedang ditinjau admin</p>
                        <p className="text-xs text-sage-muted leading-relaxed">
                            Layanan tampil di katalog setelah profil disetujui. Anda akan menerima notifikasi begitu ada keputusan.
                        </p>
                    </div>
                </div>
            )}

            <div className="card-surface p-5 sm:p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-forest-dark">{profile.name}</h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium text-leaf bg-leaf/10 border border-leaf/25 rounded-full">
                                <CheckCircleIcon className="w-3.5 h-3.5" />
                                Mitra Terverifikasi
                            </span>
                        </div>
                        <p className="text-sm text-sage-muted mt-1 flex items-center gap-1.5">
                            <MapPinIcon className="w-4 h-4 text-sage-muted shrink-0" />
                            {profile.district} • {profile.category}
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="text-right">
                            <p className="text-xs text-sage-muted">Status Penerimaan Pesanan</p>
                            <p className={`text-sm font-semibold ${profile.isAvailable ? 'text-leaf' : 'text-rust-red'}`}>
                                {profile.isAvailable ? 'Menerima Pesanan' : 'Sedang Istirahat'}
                            </p>
                        </div>
                        <Button 
                            variant={profile.isAvailable ? 'secondary' : 'primary'}
                            size="sm"
                            onClick={() => setToggleModalOpen(true)}
                        >
                            {profile.isAvailable ? 'Ubah ke Istirahat' : 'Aktifkan Kios'}
                        </Button>
                    </div>
                </div>

                <div className="border-t border-hairline pt-4 flex flex-wrap gap-2 text-xs">
                    {profile.badges.map((badge, idx) => (
                        <span key={idx} className="bg-cream px-2.5 py-1 border border-hairline text-sage-muted font-medium rounded-full">
                            ✓ {badge}
                        </span>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="card-surface p-4 sm:p-5 flex flex-col justify-between gap-1.5">
                    <p className="text-xs text-sage-muted font-medium">Tanya Layanan Baru</p>
                    <p className="text-2xl sm:text-3xl font-bold text-forest tabular-nums tracking-[-0.02em]">{metrics.openInquiries}</p>
                    <p className="text-xs text-sage-muted">Menunggu penawaran</p>
                </div>
                <div className="card-surface p-4 sm:p-5 flex flex-col justify-between gap-1.5">
                    <p className="text-xs text-sage-muted font-medium">Pesanan Aktif</p>
                    <p className="text-2xl sm:text-3xl font-bold text-forest-dark tabular-nums tracking-[-0.02em]">{metrics.activeBookings}</p>
                    <p className="text-xs text-sage-muted">Dalam pengerjaan/terjadwal</p>
                </div>
                <div className="card-surface p-4 sm:p-5 flex flex-col justify-between gap-1.5">
                    <p className="text-xs text-sage-muted font-medium">Pesanan Selesai</p>
                    <p className="text-2xl sm:text-3xl font-bold text-leaf tabular-nums tracking-[-0.02em]">{metrics.completedBookings}</p>
                    <p className="text-xs text-sage-muted">Buku transaksi selesai</p>
                </div>
                <div className="card-surface p-4 sm:p-5 flex flex-col justify-between gap-1.5">
                    <p className="text-xs text-sage-muted font-medium">Estimasi Omset</p>
                    <p className="text-xl sm:text-2xl font-bold text-forest-dark tabular-nums tracking-[-0.02em]">{formatRupiah(metrics.totalEarnings)}</p>
                    <p className="text-xs text-sage-muted">Dari pesanan tuntas</p>
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/layanan')} 
                    className="card-interactive p-3.5 text-center"
                >
                    <p className="text-xs text-sage-muted">Katalog Kios</p>
                    <p className="text-sm font-semibold text-forest-dark mt-0.5">Kelola Jasa</p>
                </button>
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/portofolio')} 
                    className="card-interactive p-3.5 text-center"
                >
                    <p className="text-xs text-sage-muted">Bukti Karya</p>
                    <p className="text-sm font-semibold text-forest-dark mt-0.5">Portofolio</p>
                </button>
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/permintaan-langsung')} 
                    className="card-interactive p-3.5 text-center"
                >
                    <p className="text-xs text-sage-muted">Antrean</p>
                    <p className="text-sm font-semibold text-forest-dark mt-0.5">Tanya Layanan</p>
                </button>
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/pesanan')} 
                    className="card-interactive p-3.5 text-center"
                >
                    <p className="text-xs text-sage-muted">Operasional</p>
                    <p className="text-sm font-semibold text-forest-dark mt-0.5">Daftar Pesanan</p>
                </button>
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/jadwal')} 
                    className="card-interactive p-3.5 text-center"
                >
                    <p className="text-xs text-sage-muted">Ketersediaan</p>
                    <p className="text-sm font-semibold text-forest-dark mt-0.5">Jadwal & Cuti</p>
                </button>
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/wilayah-layanan')} 
                    className="card-interactive p-3.5 text-center"
                >
                    <p className="text-xs text-sage-muted">Jangkauan</p>
                    <p className="text-sm font-semibold text-forest-dark mt-0.5">Wilayah Layanan</p>
                </button>
            </div>

            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-forest-dark tracking-tight">Permintaan Layanan Menunggu Respon</h2>
                        <p className="text-xs text-sage-muted">Pelanggan yang membutuhkan nota penawaran harga formal Anda</p>
                    </div>
                    <button 
                        type="button"
                        onClick={() => handleNav('/mitra/permintaan-langsung')} 
                        className="text-xs font-bold text-forest hover:underline flex items-center gap-1"
                    >
                        Lihat Semua ({inquiries.length})
                        <ArrowRightIcon className="w-3.5 h-3.5" />
                    </button>
                </div>

                {urgentInquiries.length === 0 ? (
                    <EmptyState 
                        title="Tidak ada permintaan baru"
                        description="Semua pertanyaan dari pelanggan telah Anda tanggapi atau belum ada permintaan masuk."
                    />
                ) : (
                    <div className="space-y-3">
                        {urgentInquiries.slice(0, 2).map((inq) => (
                            <div key={inq.id} className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="space-y-2 max-w-2xl">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-forest/10 text-forest">
                                            {inq.mode === 'onsite' ? 'Panggilan Datang' : 'Di Kios Bengkel'}
                                        </span>
                                        <span className="text-xs text-sage-muted tabular-nums">
                                            {inq.district} ({inq.distanceEstimate})
                                        </span>
                                    </div>
                                    <h3 className="font-semibold text-base text-forest-dark">{inq.serviceTitle}</h3>
                                    <p className="text-sm text-sage-muted line-clamp-2">{inq.problemDescription}</p>
                                    <div className="text-xs text-sage-muted flex flex-wrap items-center gap-3 pt-1">
                                        <span>Dari: <strong className="font-medium text-forest-dark">{inq.buyerName}</strong></span>
                                        <span>•</span>
                                        <span>Jadwal yang Diminta: <strong className="font-medium text-forest-dark tabular-nums">{inq.preferredDate} ({inq.preferredTime})</strong></span>
                                    </div>
                                </div>
                                <div className="shrink-0 flex sm:flex-col gap-2">
                                    <Button 
                                        variant="primary"
                                        size="md"
                                        onClick={() => handleNav(`/mitra/permintaan-langsung/${inq.id}/buat-penawaran`)}
                                    >
                                        Buat Penawaran
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-forest-dark tracking-tight">Pesanan Aktif & Pengerjaan</h2>
                        <p className="text-xs text-sage-muted">Pesanan yang telah disetujui pelanggan dan siap dikerjakan</p>
                    </div>
                    <button 
                        type="button"
                        onClick={() => handleNav('/mitra/pesanan')} 
                        className="text-xs font-bold text-forest hover:underline flex items-center gap-1"
                    >
                        Lihat Semua ({bookings.length})
                        <ArrowRightIcon className="w-3.5 h-3.5" />
                    </button>
                </div>

                {activeBookings.length === 0 ? (
                    <EmptyState 
                        title="Belum ada pesanan aktif"
                        description="Belum ada pesanan yang sedang berjalan saat ini. Terbitkan penawaran pada permintaan masuk untuk mendapatkan pesanan."
                    />
                ) : (
                    <div className="space-y-3">
                        {activeBookings.map((bk) => (
                            <div key={bk.id} className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <StatusPill status={bk.status} />
                                        <span className="text-xs text-sage-muted font-medium tabular-nums">
                                            #{bk.id} • {bk.mode === 'onsite' ? 'Panggilan ke Lokasi' : 'Kios Bengkel'}
                                        </span>
                                    </div>
                                    <h3 className="font-semibold text-base text-forest-dark">{bk.serviceTitle}</h3>
                                    <p className="text-xs text-sage-muted flex items-center gap-1.5">
                                        <ClockIcon className="w-4 h-4 text-sage-muted" />
                                        Jadwal: <span className="font-medium text-forest-dark tabular-nums">{bk.scheduledStart}</span>
                                    </p>
                                    <p className="text-xs text-sage-muted">
                                        Pelanggan: <strong className="font-medium text-forest-dark">{bk.buyerName}</strong> <span className="tabular-nums">({bk.buyerPhone})</span>
                                    </p>
                                </div>
                                <div className="shrink-0 flex items-center gap-3">
                                    <div className="text-right hidden sm:block">
                                        <p className="text-xs text-sage-muted">Nilai Nota</p>
                                        <p className="text-base font-bold text-forest-dark tabular-nums">{formatRupiah(bk.subtotal)}</p>
                                    </div>
                                    <Button 
                                        variant="secondary"
                                        size="md"
                                        onClick={() => handleNav(`/mitra/pesanan/${bk.id}`)}
                                    >
                                        Buka SPK Pengerjaan
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <ConfirmationModal 
                isOpen={toggleModalOpen}
                title={profile.isAvailable ? 'Ubah Status ke Istirahat?' : 'Aktifkan Kembali Penerimaan Pesanan?'}
                message={profile.isAvailable 
                    ? 'Saat status istirahat aktif, profil jasa Anda di katalog publik tidak akan menampilkan tombol order instan dan ditandai sedang tidak menerima panggilan baru.'
                    : 'Kios Anda akan kembali aktif dan siap menerima pertanyaan layanan serta order baru dari calon pelanggan.'
                }
                confirmLabel={profile.isAvailable ? 'Ya, Pasang Istirahat' : 'Ya, Aktifkan Kios'}
                onConfirm={handleConfirmToggleAvailability}
                onCancel={() => setToggleModalOpen(false)}
            />
        </div>
    );
};
