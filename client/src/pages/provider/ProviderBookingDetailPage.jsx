import React, { useState, useEffect } from 'react';
import { getProviderBookingById, updateBookingStatus, createChangeRequest, uploadBookingMedia } from '../../api/provider';
import { formatRupiah } from '../../messages';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { PhotoPreviewModal } from '../../components/common/PhotoPreviewModal';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Textarea } from '../../components/common/Textarea';
import { StatusPill } from '../../components/common/StatusPill';
import { BookingTimeline } from '../../components/transaction/BookingTimeline';
import { OfferBreakdown } from '../../components/transaction/OfferBreakdown';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ArrowLeftIcon, MapPinIcon, ClockIcon, PhoneIcon, CheckCircleIcon, PlusIcon, XIcon, PhotoIcon, EyeIcon } from '../../components/common/Icons';

export const ProviderBookingDetailPage = ({ bookingId, onNavigate }) => {
    const { showToast: addToast } = useToast();
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [booking, setBooking] = useState(null);
    const [loadError, setLoadError] = useState('');

    const [statusConfirmModal, setStatusConfirmModal] = useState({ open: false, nextStatus: '', title: '', message: '' });
    const [changeRequestModalOpen, setChangeRequestModalOpen] = useState(false);
    const [crReason, setCrReason] = useState('');
    const [crAmount, setCrAmount] = useState('');
    const [crItemName, setCrItemName] = useState('');
    const [submittingCr, setSubmittingCr] = useState(false);

    const [uploadModalOpen, setUploadModalOpen] = useState(false);
    const [uploadRole, setUploadRole] = useState('before');
    const [uploadCaption, setUploadCaption] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [demoPhotoUrl, setDemoPhotoUrl] = useState('');
    const [uploadingMedia, setUploadingMedia] = useState(false);
    const [previewModal, setPreviewModal] = useState({
        open: false,
        url: '',
        title: '',
        caption: '',
        roleText: '',
    });

    const demoPresets = [
        { label: 'Kondisi Awal (Kompresor Rusak)', role: 'before', url: '/images/services/photo-1581092160607-ee22621dd758.jpg', caption: 'Kondisi awal sebelum perbaikan kompresor.' },
        { label: 'Kondisi Awal (Pipa Bocor)', role: 'before', url: '/images/services/photo-1504307651254-35680f356dfd.jpg', caption: 'Kondisi sambungan pipa mengalami kebocoran.' },
        { label: 'Hasil Selesai (Kompresor Normal)', role: 'after', url: '/images/services/photo-1581092160607-ee22621dd758.jpg', caption: 'Pengerjaan tuntas dan unit kembali beroperasi normal.' },
        { label: 'Hasil Selesai (Komponen Baru)', role: 'after', url: '/images/services/photo-1621905251189-08b45d6a269e.jpg', caption: 'Komponen baru terpasang rapi dan telah diuji coba.' },
    ];

    const handleNav = (path) => {
        if (onNavigate) {
            onNavigate(path);
        } else {
            window.location.href = path;
        }
    };

    useEffect(() => {
        getProviderBookingById(bookingId)
            .then(data => {
                setBooking(data);
                setLoading(false);
            })
            .catch((err) => {
                setLoadError(err.message || 'Pesanan kerja ini tidak ditemukan.');
                setLoading(false);
            });
    }, [bookingId]);

    const handlePromptStatusUpdate = (nextStatus) => {
        if (nextStatus === 'in_progress') {
            setStatusConfirmModal({
                open: true,
                nextStatus: 'in_progress',
                title: 'Konfirmasi Tiba di Lokasi & Mulai Kerja?',
                message: 'Pelanggan akan menerima notifikasi bahwa Anda telah sampai di tempat kerja dan proses teknis sedang dimulai.'
            });
        } else if (nextStatus === 'completed') {
            setStatusConfirmModal({
                open: true,
                nextStatus: 'completed',
                title: 'Konfirmasi Pengerjaan Telah Selesai?',
                message: 'Pastikan hasil kerja sudah diuji coba di depan pelanggan sebelum menandai pesanan selesai.'
            });
        }
    };

    const handleExecuteStatusUpdate = () => {
        updateBookingStatus(bookingId, statusConfirmModal.nextStatus)
            // Respons ubah status berbentuk data mentah -> muat ulang detail agar bentuk data sesuai tampilan
            .then(() => getProviderBookingById(bookingId))
            .then(updated => {
                setBooking(updated);
                setStatusConfirmModal({ open: false, nextStatus: '', title: '', message: '' });
                addToast({
                    type: 'success',
                    message: `Status pesanan berhasil diperbarui menjadi ${statusConfirmModal.nextStatus === 'in_progress' ? 'Sedang Dikerjakan' : 'Selesai'}.`
                });
            })
            .catch(err => {
                setStatusConfirmModal({ open: false, nextStatus: '', title: '', message: '' });
                addToast({ type: 'error', message: err.message || 'Gagal memperbarui status.' });
            });
    };

    const handleSubmitChangeRequest = () => {
        if (!crReason.trim() || Number(crAmount) <= 0 || !crItemName.trim()) {
            addToast({ type: 'error', message: 'Semua kolom alasan, uraian barang, dan nominal tambahan wajib diisi.' });
            return;
        }

        setSubmittingCr(true);
        createChangeRequest(bookingId, {
            reason: crReason,
            additionalAmount: Number(crAmount),
            items: [{ name: crItemName, price: Number(crAmount), qty: 1 }]
        })
            .then(() => {
                setSubmittingCr(false);
                setChangeRequestModalOpen(false);
                setCrReason('');
                setCrAmount('');
                setCrItemName('');
                addToast({
                    type: 'success',
                    message: 'Pengajuan tambahan biaya (Change Request) berhasil dikirim kepada pelanggan untuk disetujui.'
                });
                return getProviderBookingById(bookingId);
            })
            .then(data => {
                setBooking(data);
            })
            .catch(err => {
                setSubmittingCr(false);
                addToast({ type: 'error', message: err.message || 'Gagal mengajukan perubahan biaya.' });
            });
    };

    const handleOpenUploadModal = (role) => {
        setUploadRole(role);
        setUploadCaption('');
        setSelectedFile(null);
        setDemoPhotoUrl('');
        setUploadModalOpen(true);
    };

    const handleExecuteUploadMedia = (e) => {
        if (e) e.preventDefault();
        if (!selectedFile && !demoPhotoUrl) {
            addToast({ type: 'error', message: 'Silakan pilih berkas foto atau contoh simulasi.' });
            return;
        }

        setUploadingMedia(true);
        let payload;
        if (selectedFile) {
            payload = new FormData();
            payload.append('media_role', uploadRole);
            payload.append('caption', uploadCaption);
            payload.append('file', selectedFile);
        } else {
            payload = {
                media_role: uploadRole,
                demo_url: demoPhotoUrl,
                caption: uploadCaption,
            };
        }

        uploadBookingMedia(bookingId, payload)
            .then(() => {
                setUploadingMedia(false);
                setUploadModalOpen(false);
                addToast({
                    type: 'success',
                    message: `Foto bukti ${uploadRole === 'before' ? 'kondisi awal' : 'hasil perbaikan'} berhasil disimpan.`,
                });
                return getProviderBookingById(bookingId);
            })
            .then(data => {
                setBooking(data);
            })
            .catch(err => {
                setUploadingMedia(false);
                addToast({ type: 'error', message: err.message || 'Gagal mengunggah foto bukti.' });
            });
    };

    if (loading) {
        return (
            <div className="w-full space-y-6">
                <LoadingSkeleton lines={4} />
                <LoadingSkeleton lines={8} />
            </div>
        );
    }

    if (!booking) {
        return (
            <div className="w-full py-8 text-center space-y-4">
                <p className="text-sm text-ink-soft">{loadError || 'Pesanan kerja ini tidak ditemukan.'}</p>
                <Button 
                    variant="secondary"
                    size="md"
                    onClick={() => handleNav('/mitra/pesanan')}
                >
                    Kembali ke Daftar Pesanan
                </Button>
            </div>
        );
    }

    const isConfirmedOrActive = booking.status === 'confirmed' || booking.status === 'in_progress' || booking.status === 'completed';

    return (
        <div className="w-full space-y-8">
            <div className="space-y-1 border-b border-hairline pb-4">
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/pesanan')} 
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-brick mb-1"
                >
                    <ArrowLeftIcon className="w-4 h-4" />
                    Kembali ke Daftar Pesanan
                </button>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2">
                            <StatusPill status={booking.status} />
                            <span className="text-xs font-bold text-ink-soft uppercase tracking-wider">
                                #{booking.id}
                            </span>
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-ink mt-1">{booking.serviceTitle}</h1>
                    </div>
                    <div className="text-right">
                        <p className="text-xs text-ink-soft">Nilai Nota SPK</p>
                        <p className="text-2xl font-bold text-brick tabular-nums">{formatRupiah(booking.subtotal)}</p>
                    </div>
                </div>
            </div>

            <div className="bg-surface border border-hairline p-5 space-y-4">
                <h2 className="text-sm font-bold text-ink uppercase tracking-wider border-b border-hairline pb-2">
                    Aksi Status Operasional
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                    {booking.status === 'confirmed' && (
                        <Button 
                            variant="primary"
                            size="md"
                            onClick={() => handlePromptStatusUpdate('in_progress')}
                        >
                            Saya Tiba di Lokasi & Mulai Kerja
                        </Button>
                    )}

                    {booking.status === 'in_progress' && (
                        <>
                            <Button 
                                variant="primary"
                                size="md"
                                onClick={() => handlePromptStatusUpdate('completed')}
                            >
                                <CheckCircleIcon className="w-4 h-4 mr-1.5" />
                                Pengerjaan Selesai
                            </Button>
                            <Button 
                                variant="secondary"
                                size="md"
                                onClick={() => setChangeRequestModalOpen(true)}
                            >
                                + Ajukan Tambahan Biaya (Change Request)
                            </Button>
                        </>
                    )}

                    {booking.status === 'completed' && (
                        <div className="flex items-center gap-2 px-3 py-2 bg-leaf/10 border border-leaf/20 text-leaf text-xs font-bold">
                            <CheckCircleIcon className="w-4 h-4" />
                            Pekerjaan telah dinyatakan selesai oleh mitra dan menunggu konfirmasi akhir pelanggan.
                        </div>
                    )}
                </div>
            </div>

            <div className="bg-surface border border-hairline p-6 space-y-4">
                <div className="border-b border-hairline pb-3 flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-bold text-ink">Informasi Pemesan & Alamat Presisi</h2>
                        <p className="text-xs text-ink-soft">Data lokasi hanya dibuka untuk pesanan yang telah disepakati.</p>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-paper border border-hairline text-ink-soft">
                        {booking.mode === 'onsite' ? 'Mode Panggilan (Onsite)' : 'Mode Kios Bengkel'}
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3 text-sm">
                        <div>
                            <p className="text-xs font-bold text-ink-soft uppercase tracking-wider">Nama Pelanggan:</p>
                            <p className="text-base font-bold text-ink">{booking.buyerName}</p>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-ink-soft uppercase tracking-wider">Nomor Kontak / WhatsApp:</p>
                            <a 
                                href={`https://wa.me/${booking.buyerPhone.replace(/[^0-9]/g, '')}`} 
                                target="_blank" 
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 font-bold text-brick hover:underline"
                            >
                                <PhoneIcon className="w-4 h-4" />
                                {booking.buyerPhone}
                            </a>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-ink-soft uppercase tracking-wider">Waktu Pengerjaan:</p>
                            <p className="font-semibold text-ink flex items-center gap-1.5 mt-0.5">
                                <ClockIcon className="w-4 h-4 text-ink-soft" />
                                {booking.scheduledStart} s.d. {booking.scheduledEnd}
                            </p>
                        </div>
                    </div>

                    <div className="space-y-3 text-sm bg-paper p-4 border border-hairline">
                        <p className="text-xs font-bold text-ink-soft uppercase tracking-wider flex items-center gap-1">
                            <MapPinIcon className="w-4 h-4 text-brick" />
                            Alamat Tujuan Pengerjaan:
                        </p>
                        {booking.mode === 'onsite' && isConfirmedOrActive ? (
                            <div className="space-y-2">
                                <p className="text-ink font-medium leading-relaxed">{booking.buyerAddress}</p>
                                {booking.buyerNote && (
                                    <p className="text-xs text-ink-soft italic">Catatan Patokan: "{booking.buyerNote}"</p>
                                )}
                                <div className="pt-2">
                                    <a
                                        href={`https://www.google.com/maps/dir/?api=1&destination=${booking.lat},${booking.lng}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-ink hover:bg-black transition-colors"
                                    >
                                        Petunjuk Arah (Navigasi GPS)
                                    </a>
                                </div>
                            </div>
                        ) : (
                            <p className="text-xs text-ink-soft">
                                Pelanggan akan mengantarkan unit ke lokasi kios bengkel Anda
                                {booking.buyerAddress ? ` di ${booking.buyerAddress}` : ''}.
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {booking.changeRequests && booking.changeRequests.length > 0 && (
                <div className="bg-surface border-2 border-turmeric p-6 space-y-3">
                    <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-ink">Catatan Perubahan Biaya (Change Request)</h3>
                        <span className="text-xs font-bold px-2 py-0.5 bg-turmeric/20 text-turmeric border border-turmeric/30 uppercase">
                            Menunggu Persetujuan Pelanggan
                        </span>
                    </div>
                    {booking.changeRequests.map((cr, idx) => (
                        <div key={idx} className="bg-paper p-4 border border-hairline space-y-1 text-sm">
                            <div className="flex items-center justify-between">
                                <p className="font-bold text-ink">Alasan Penambahan: {cr.reason}</p>
                                <p className="font-bold text-brick tabular-nums">+{formatRupiah(cr.additionalAmount)}</p>
                            </div>
                            <p className="text-xs text-ink-soft">
                                Diajukan pada {new Date(cr.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} WIB
                            </p>
                        </div>
                    ))}
                </div>
            )}

            <div className="bg-surface border border-hairline p-6 space-y-4">
                <div className="border-b border-hairline pb-3 flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-ink">Foto Bukti Pengerjaan Lapangan (Before & After)</h3>
                        <p className="text-xs text-ink-soft">Dokumentasi kondisi riil sebelum dan sesudah perbaikan teknis. Disimpan secara privat dan dapat diinspeksi oleh pelanggan.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-hairline p-4 space-y-3 bg-paper">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-ink uppercase tracking-wider">Foto Sebelum (Kondisi Awal)</span>
                            <button
                                type="button"
                                onClick={() => handleOpenUploadModal('before')}
                                className="text-xs font-bold text-brick hover:underline flex items-center gap-1"
                            >
                                <PlusIcon className="w-3.5 h-3.5" />
                                Unggah Bukti
                            </button>
                        </div>
                        {((booking.media || []).filter(m => m.media_role === 'before').length > 0 || (booking.beforePhotos && booking.beforePhotos.length > 0)) ? (
                            <div className="grid grid-cols-2 gap-2">
                                {(booking.media || []).filter(m => m.media_role === 'before').map((item) => (
                                    <div key={item.id} className="relative group border border-hairline bg-surface p-1 space-y-1">
                                        <div className="relative aspect-video overflow-hidden bg-hairline/20">
                                            <img
                                                src={item.file_url || item.file_private_path}
                                                alt={item.caption || 'Kondisi Awal'}
                                                className="w-full h-full object-cover"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setPreviewModal({
                                                    open: true,
                                                    url: item.file_url || item.file_private_path,
                                                    title: 'Dokumentasi Kondisi Awal',
                                                    caption: item.caption,
                                                    roleText: 'Kondisi Awal (Sebelum Perbaikan)',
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
                                {(!(booking.media || []).some(m => m.media_role === 'before') && booking.beforePhotos) && booking.beforePhotos.map((url, i) => (
                                    <div key={i} className="relative group border border-hairline bg-surface p-1 space-y-1">
                                        <div className="relative aspect-video overflow-hidden bg-hairline/20">
                                            <img src={url} alt="Kondisi Awal" className="w-full h-full object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => setPreviewModal({
                                                    open: true,
                                                    url,
                                                    title: 'Dokumentasi Kondisi Awal',
                                                    caption: '',
                                                    roleText: 'Kondisi Awal',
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

                    <div className="border border-hairline p-4 space-y-3 bg-paper">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-ink uppercase tracking-wider">Foto Sesudah (Kondisi Selesai)</span>
                            <button
                                type="button"
                                onClick={() => handleOpenUploadModal('after')}
                                className="text-xs font-bold text-brick hover:underline flex items-center gap-1"
                            >
                                <PlusIcon className="w-3.5 h-3.5" />
                                Unggah Bukti
                            </button>
                        </div>
                        {((booking.media || []).filter(m => m.media_role === 'after').length > 0 || (booking.afterPhotos && booking.afterPhotos.length > 0)) ? (
                            <div className="grid grid-cols-2 gap-2">
                                {(booking.media || []).filter(m => m.media_role === 'after').map((item) => (
                                    <div key={item.id} className="relative group border border-hairline bg-surface p-1 space-y-1">
                                        <div className="relative aspect-video overflow-hidden bg-hairline/20">
                                            <img
                                                src={item.file_url || item.file_private_path}
                                                alt={item.caption || 'Kondisi Selesai'}
                                                className="w-full h-full object-cover"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setPreviewModal({
                                                    open: true,
                                                    url: item.file_url || item.file_private_path,
                                                    title: 'Dokumentasi Hasil Perbaikan',
                                                    caption: item.caption,
                                                    roleText: 'Kondisi Selesai (Hasil Kerja)',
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
                                {(!(booking.media || []).some(m => m.media_role === 'after') && booking.afterPhotos) && booking.afterPhotos.map((url, i) => (
                                    <div key={i} className="relative group border border-hairline bg-surface p-1 space-y-1">
                                        <div className="relative aspect-video overflow-hidden bg-hairline/20">
                                            <img src={url} alt="Kondisi Selesai" className="w-full h-full object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => setPreviewModal({
                                                    open: true,
                                                    url,
                                                    title: 'Dokumentasi Hasil Perbaikan',
                                                    caption: '',
                                                    roleText: 'Kondisi Selesai',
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
                            <p className="text-xs text-ink-soft italic py-4 text-center">Belum ada foto hasil perbaikan yang diunggah.</p>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <OfferBreakdown
                        offer={{
                            version: booking.offerVersion || 1,
                            service_title: booking.serviceTitle,
                            provider: {
                                display_name: user?.provider_profile?.display_name || user?.full_name,
                                base_area_name: user?.provider_profile?.base_area_name || '-',
                            },
                            scope_description: booking.scope,
                            items: booking.items,
                            total_amount: booking.agreedAmount ?? booking.subtotal,
                            planned_start_at: booking.scheduledStartAt,
                            planned_end_at: booking.scheduledEndAt,
                        }}
                    />
                </div>

                <div className="space-y-6">
                    <div className="bg-surface border border-hairline p-5">
                        <h3 className="text-sm font-bold text-ink uppercase tracking-wider border-b border-hairline pb-2 mb-4">
                            Riwayat Jejak Audit
                        </h3>
                        <BookingTimeline booking={{ booking_code: booking.bookingCode, status: booking.status, timeline: booking.timeline }} />
                    </div>
                </div>
            </div>

            <ConfirmationModal 
                isOpen={statusConfirmModal.open}
                title={statusConfirmModal.title}
                message={statusConfirmModal.message}
                confirmLabel="Ya, Lanjutkan Perubahan"
                onConfirm={handleExecuteStatusUpdate}
                onCancel={() => setStatusConfirmModal({ open: false, nextStatus: '', title: '', message: '' })}
            />

            <ConfirmationModal 
                isOpen={changeRequestModalOpen}
                title="Ajukan Perubahan Biaya (Change Request)"
                message="Isi alasan teknis dan biaya suku cadang tambahan yang ditemukan di lokasi:"
                confirmLabel={submittingCr ? 'Mengirimkan...' : 'Kirim Pengajuan ke Pelanggan'}
                onConfirm={handleSubmitChangeRequest}
                onCancel={() => setChangeRequestModalOpen(false)}
            >
                <div className="space-y-3 mt-3 text-left">
                    <Input 
                        label="Uraian Suku Cadang / Jasa Tambahan"
                        placeholder="Contoh: Penggantian Kapasitor 1.5uF"
                        value={crItemName}
                        onChange={(e) => setCrItemName(e.target.value)}
                        required
                    />
                    <Input 
                        label="Nominal Tambahan (Rp)"
                        type="number"
                        placeholder="Contoh: 35000"
                        value={crAmount}
                        onChange={(e) => setCrAmount(e.target.value)}
                        required
                    />
                    <Textarea 
                        label="Alasan Teknis Kerusakan Tambahan"
                        placeholder="Jelaskan kondisi fisik saat dibongkar di hadapan pelanggan..."
                        rows={3}
                        value={crReason}
                        onChange={(e) => setCrReason(e.target.value)}
                        required
                    />
                </div>
            </ConfirmationModal>

            {uploadModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60">
                    <div className="bg-surface border-2 border-border max-w-lg w-full p-6 space-y-4 shadow-lg">
                        <div className="flex items-center justify-between border-b border-hairline pb-3">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-brick">
                                    Dokumentasi Visual Kerja
                                </span>
                                <h3 className="text-base font-bold text-ink">
                                    Unggah Bukti {uploadRole === 'before' ? 'Kondisi Awal (Before)' : 'Hasil Pengerjaan (After)'}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setUploadModalOpen(false)}
                                className="text-ink-soft hover:text-ink p-1"
                            >
                                <XIcon className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleExecuteUploadMedia} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-ink block">Pilih Berkas Foto Lapangan</label>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                        if (e.target.files && e.target.files[0]) {
                                            setSelectedFile(e.target.files[0]);
                                            setDemoPhotoUrl('');
                                        }
                                    }}
                                    className="w-full text-xs text-ink border border-hairline bg-paper p-2 focus:outline-none"
                                />
                                <p className="text-[11px] text-ink-soft">Format: JPG, PNG, WEBP. Maksimal ukuran berkas 5MB.</p>
                            </div>

                            <div className="space-y-2 pt-2 border-t border-hairline">
                                <label className="text-xs font-bold text-ink block">Atau Pilih Contoh Cepat (Mode Demo)</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {demoPresets.filter(p => p.role === uploadRole).map((preset, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => {
                                                setDemoPhotoUrl(preset.url);
                                                setSelectedFile(null);
                                                if (!uploadCaption) setUploadCaption(preset.caption);
                                            }}
                                            className={`p-2 border text-left text-xs transition-colors ${
                                                demoPhotoUrl === preset.url
                                                    ? 'border-brick bg-brick/10 font-bold text-brick'
                                                    : 'border-hairline bg-paper hover:bg-hairline/30 text-ink'
                                            }`}
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <PhotoIcon className="w-3.5 h-3.5 shrink-0" />
                                                <span className="truncate">{preset.label}</span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <Input
                                label="Keterangan Teknis Foto"
                                placeholder="Contoh: Kondisi kompresor sebelum dibersihkan dan diganti relay"
                                value={uploadCaption}
                                onChange={(e) => setUploadCaption(e.target.value)}
                            />

                            <div className="flex justify-end gap-2 pt-3 border-t border-hairline">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setUploadModalOpen(false)}
                                    disabled={uploadingMedia}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    size="sm"
                                    disabled={uploadingMedia || (!selectedFile && !demoPhotoUrl)}
                                >
                                    {uploadingMedia ? 'Menyimpan...' : 'Simpan Foto Bukti'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <PhotoPreviewModal
                isOpen={previewModal.open}
                onClose={() => setPreviewModal(prev => ({ ...prev, open: false }))}
                photoUrl={previewModal.url}
                title={previewModal.title}
                caption={previewModal.caption}
                roleText={previewModal.roleText}
            />
        </div>
    );
};
