import React, { useState, useEffect, useRef } from 'react';
import {
    getProviderBookingById,
    updateBookingStatus,
    createChangeRequest,
    uploadBookingMedia,
    validateImageFile,
} from '../../api/provider';
import { formatRupiah, formatDateTimeWib, serviceModeLabels, statusTranslations } from '../../messages';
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
import {
    ArrowLeftIcon,
    MapPinIcon,
    ClockIcon,
    PhoneIcon,
    CheckCircleIcon,
    PlusIcon,
    XIcon,
    EyeIcon,
    TrashIcon,
    InfoIcon,
    AlertCircleIcon,
} from '../../components/common/Icons';

// Cadangan bila kamus status bersama belum memuat status ini
const LOCAL_BOOKING_STATUS_LABELS = {
    on_the_way: 'Mitra Menuju Lokasi',
    awaiting_buyer_approval: 'Menunggu Konfirmasi Pelanggan',
};

const CHANGE_TYPE_LABELS = {
    addition: 'Biaya Tambahan',
    reduction: 'Potongan Harga',
};

const CHANGE_STATUS = {
    pending: { label: 'Menunggu Persetujuan Pelanggan', className: 'bg-turmeric/10 text-turmeric border-turmeric/30' },
    approved: { label: 'Disetujui Pelanggan', className: 'bg-leaf/10 text-leaf border-leaf/30' },
    rejected: { label: 'Ditolak Pelanggan', className: 'bg-rust-red/10 text-rust-red border-rust-red/30' },
    cancelled: { label: 'Pengajuan Ditarik', className: 'bg-cream text-sage-muted border-sage-pastel' },
};

const MEDIA_ROLES = {
    before: { label: 'Sebelum (kondisi awal)', short: 'Sebelum' },
    after: { label: 'Sesudah (hasil pekerjaan)', short: 'Sesudah' },
    evidence: { label: 'Bukti pendukung lain', short: 'Bukti pendukung' },
    change_request: { label: 'Pendukung perubahan biaya', short: 'Perubahan biaya' },
};

const CANCEL_REASON_MIN = 10;
const CHANGE_REASON_MIN = 10;

const emptyChangeItem = () => ({ name: '', qty: '1', price: '' });

const lineTotal = (it) => {
    const total = Number(it.qty) * Number(it.price);
    return Number.isFinite(total) ? Math.round(total * 100) / 100 : 0;
};

const toWhatsappNumber = (phone) => {
    const digits = String(phone).replace(/[^0-9]/g, '');
    return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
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

const Notice = ({ tone = 'info', children }) => {
    const tones = {
        info: 'bg-cream border-sage-pastel text-sage-muted',
        success: 'bg-leaf/10 border-leaf/20 text-leaf',
        warning: 'bg-turmeric/10 border-turmeric/30 text-forest-dark',
        danger: 'bg-rust-red/10 border-rust-red/30 text-forest-dark',
    };
    const Icon = tone === 'success' ? CheckCircleIcon : tone === 'info' ? InfoIcon : AlertCircleIcon;
    return (
        <div className={`flex items-start gap-2 p-3 border text-xs leading-relaxed ${tones[tone]}`}>
            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">{children}</div>
        </div>
    );
};

export const ProviderBookingDetailPage = ({ bookingId, onNavigate }) => {
    const toast = useToast();
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [booking, setBooking] = useState(null);
    const [loadError, setLoadError] = useState('');

    const [statusModal, setStatusModal] = useState(null);
    const [cancelModalOpen, setCancelModalOpen] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [updatingStatus, setUpdatingStatus] = useState(false);

    const [crFormOpen, setCrFormOpen] = useState(false);
    const [crType, setCrType] = useState('addition');
    const [crReason, setCrReason] = useState('');
    const [crItems, setCrItems] = useState([emptyChangeItem()]);
    const [submittingCr, setSubmittingCr] = useState(false);

    const [uploadModalOpen, setUploadModalOpen] = useState(false);
    const [uploadRole, setUploadRole] = useState('before');
    const [uploadCaption, setUploadCaption] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [filePreviewUrl, setFilePreviewUrl] = useState('');
    const [fileError, setFileError] = useState('');
    const [uploadingMedia, setUploadingMedia] = useState(false);
    const [previewModal, setPreviewModal] = useState({ open: false, url: '', title: '', caption: '', roleText: '' });

    const mediaSectionRef = useRef(null);

    const handleNav = (path) => {
        if (onNavigate) {
            onNavigate(path);
        } else {
            window.location.href = path;
        }
    };

    const refresh = () => getProviderBookingById(bookingId).then(setBooking);

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        getProviderBookingById(bookingId)
            .then((data) => {
                setBooking(data);
                setLoading(false);
            })
            .catch((err) => {
                setLoadError(err.message || 'Pesanan ini tidak ditemukan.');
                setLoading(false);
            });
    }, [bookingId]);

    useEffect(() => {
        if (!selectedFile) {
            setFilePreviewUrl('');
            return undefined;
        }
        const url = URL.createObjectURL(selectedFile);
        setFilePreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [selectedFile]);

    const runStatusUpdate = async (toStatus, note, successMessage) => {
        if (updatingStatus) return;
        setUpdatingStatus(true);
        try {
            await updateBookingStatus(bookingId, toStatus, note);
            toast.success(successMessage);
            setStatusModal(null);
            setCancelModalOpen(false);
            setCancelReason('');
            setCrFormOpen(false);
        } catch (err) {
            toast.error(err.message || 'Gagal memperbarui status pesanan.');
            setStatusModal(null);
        } finally {
            setUpdatingStatus(false);
        }
        // Dimuat ulang juga saat gagal: status bisa saja sudah berubah dari sisi pelanggan
        refresh().catch(() => {});
    };

    const handleConfirmCancel = () => {
        if (cancelReason.trim().length < CANCEL_REASON_MIN) {
            toast.error(`Alasan pembatalan wajib diisi, minimal ${CANCEL_REASON_MIN} karakter.`);
            return;
        }
        runStatusUpdate('cancelled', cancelReason, 'Pesanan dibatalkan. Pelanggan sudah diberi tahu beserta alasannya.');
    };

    const openChangeRequestForm = () => {
        setCrType('addition');
        setCrReason('');
        setCrItems([emptyChangeItem()]);
        setCrFormOpen(true);
    };

    const handleCrItemChange = (index, field, value) => {
        setCrItems((prev) => prev.map((it, i) => (i === index ? { ...it, [field]: value } : it)));
    };

    const crTotal = crItems.reduce((sum, it) => sum + lineTotal(it), 0);

    const handleSubmitChangeRequest = async (e) => {
        e.preventDefault();
        if (submittingCr) return;

        if (crItems.some((it) => !it.name.trim())) {
            toast.error('Nama setiap rincian wajib diisi.');
            return;
        }
        if (crItems.some((it) => !(Number(it.qty) >= 0.1))) {
            toast.error('Jumlah setiap rincian minimal 0,1.');
            return;
        }
        if (crItems.some((it) => it.price === '' || !(Number(it.price) >= 0))) {
            toast.error('Harga satuan setiap rincian wajib diisi dengan angka.');
            return;
        }
        if (crTotal <= 0) {
            toast.error('Nilai perubahan biaya harus lebih dari Rp0.');
            return;
        }
        if (crType === 'reduction' && crTotal > Number(booking.subtotal)) {
            toast.error(`Potongan harga tidak boleh melebihi total biaya saat ini (${formatRupiah(booking.subtotal)}).`);
            return;
        }
        if (crReason.trim().length < CHANGE_REASON_MIN) {
            toast.error(`Alasan perubahan wajib diisi, minimal ${CHANGE_REASON_MIN} karakter.`);
            return;
        }

        setSubmittingCr(true);
        try {
            await createChangeRequest(bookingId, {
                type: crType,
                reason: crReason.trim(),
                items: crItems.map((it) => ({ name: it.name.trim(), qty: Number(it.qty), price: Number(it.price) })),
            });
            toast.success('Pengajuan perubahan biaya terkirim. Biaya baru berlaku setelah pelanggan menyetujuinya.');
            setCrFormOpen(false);
        } catch (err) {
            toast.error(err.message || 'Gagal mengajukan perubahan biaya.');
        } finally {
            setSubmittingCr(false);
        }
        refresh().catch(() => {});
    };

    const openUploadModal = (role) => {
        setUploadRole(role);
        setUploadCaption('');
        setSelectedFile(null);
        setFileError('');
        setUploadModalOpen(true);
    };

    const handleFileChange = (e) => {
        const file = e.target.files && e.target.files[0] ? e.target.files[0] : null;
        if (!file) {
            setSelectedFile(null);
            setFileError('');
            return;
        }
        const problem = validateImageFile(file);
        if (problem) {
            setSelectedFile(null);
            setFileError(problem);
            e.target.value = '';
            return;
        }
        setFileError('');
        setSelectedFile(file);
    };

    const handleUploadMedia = async (e) => {
        e.preventDefault();
        if (uploadingMedia) return;
        const problem = validateImageFile(selectedFile);
        if (problem) {
            setFileError(problem);
            return;
        }

        setUploadingMedia(true);
        try {
            await uploadBookingMedia(bookingId, { file: selectedFile, role: uploadRole, caption: uploadCaption });
            toast.success(`Foto "${MEDIA_ROLES[uploadRole].short}" berhasil disimpan.`);
            setUploadModalOpen(false);
            setSelectedFile(null);
            await refresh().catch(() => {});
        } catch (err) {
            toast.error(err.message || 'Gagal mengunggah foto bukti.');
        } finally {
            setUploadingMedia(false);
        }
    };

    const scrollToMedia = () => {
        if (mediaSectionRef.current) mediaSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
                <p className="text-sm text-sage-muted">{loadError || 'Pesanan ini tidak ditemukan.'}</p>
                <Button variant="secondary" size="md" onClick={() => handleNav('/mitra/pesanan')}>
                    Kembali ke Daftar Pesanan
                </Button>
            </div>
        );
    }

    const status = booking.status;
    const isOnsite = booking.mode === 'onsite';
    const isRemote = booking.mode === 'remote';
    const isCancelled = status === 'cancelled';

    const media = booking.media || [];
    const mediaByRole = (roles) => media.filter((m) => roles.includes(m.role));
    const afterCount = mediaByRole(['after']).length;
    const canUploadMedia = !['cancelled', 'completed'].includes(status);

    const changeRequests = booking.changeRequests || [];
    const hasPendingChange = changeRequests.some((cr) => cr.status === 'pending');
    const canRequestChange = ['confirmed', 'on_the_way', 'in_progress'].includes(status) && !hasPendingChange;

    const needsAfterPhoto = !isRemote && afterCount === 0;
    const canSubmitCompletion = status === 'in_progress' && !needsAfterPhoto && !hasPendingChange;
    const canCancel = status === 'confirmed' || status === 'on_the_way';

    const hasCoordinates = booking.lat !== null && booking.lat !== undefined && booking.lng !== null && booking.lng !== undefined;

    const mediaPanels = [
        { key: 'before', title: 'Foto Sebelum (Kondisi Awal)', roles: ['before'], uploadRole: 'before', empty: 'Belum ada foto kondisi awal.' },
        { key: 'after', title: 'Foto Sesudah (Hasil Pekerjaan)', roles: ['after'], uploadRole: 'after', empty: 'Belum ada foto hasil pekerjaan.' },
        { key: 'other', title: 'Foto Pendukung Lain', roles: ['evidence', 'change_request'], uploadRole: 'evidence', empty: 'Belum ada foto pendukung.' },
    ];

    return (
        <div className="w-full space-y-8">
            <div className="space-y-1 border-b border-sage-pastel pb-4">
                <button
                    type="button"
                    onClick={() => handleNav('/mitra/pesanan')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest mb-1"
                >
                    <ArrowLeftIcon className="w-4 h-4" />
                    Kembali ke Daftar Pesanan
                </button>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <BookingStatusBadge status={status} />
                            <span className="text-xs font-bold text-sage-muted uppercase tracking-wider">
                                {booking.bookingCode || `#${booking.id}`}
                            </span>
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-forest-dark mt-1 break-words">{booking.serviceTitle}</h1>
                    </div>
                    <div className="sm:text-right shrink-0">
                        <p className="text-xs text-sage-muted">Total Biaya Saat Ini</p>
                        <p className="text-2xl font-bold text-forest tabular-nums">{formatRupiah(booking.subtotal)}</p>
                    </div>
                </div>
            </div>

            <div className="bg-white border border-sage-pastel p-5 space-y-4 rounded-xl shadow-card">
                <h2 className="text-sm font-bold text-forest-dark uppercase tracking-wider border-b border-sage-pastel pb-2">
                    Tahap Pekerjaan
                </h2>

                {status === 'confirmed' && (
                    <div className="space-y-3">
                        <p className="text-xs text-sage-muted">
                            {isOnsite
                                ? 'Pesanan sudah disepakati. Tandai saat Anda berangkat supaya pelanggan tahu Anda sedang di jalan, atau langsung mulai bila sudah di lokasi.'
                                : 'Pesanan sudah disepakati. Tandai saat Anda mulai mengerjakannya.'}
                        </p>
                        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3">
                            {isOnsite && (
                                <Button
                                    variant="primary"
                                    size="md"
                                    disabled={updatingStatus}
                                    onClick={() => setStatusModal({
                                        toStatus: 'on_the_way',
                                        title: 'Berangkat ke lokasi pelanggan?',
                                        message: 'Pelanggan akan menerima notifikasi bahwa Anda sedang dalam perjalanan.',
                                        confirmLabel: 'Ya, Saya Berangkat',
                                        success: 'Status diperbarui: Anda sedang menuju lokasi pelanggan.',
                                    })}
                                >
                                    Berangkat ke Lokasi
                                </Button>
                            )}
                            <Button
                                variant={isOnsite ? 'secondary' : 'primary'}
                                size="md"
                                disabled={updatingStatus}
                                onClick={() => setStatusModal({
                                    toStatus: 'in_progress',
                                    title: 'Mulai mengerjakan pesanan ini?',
                                    message: 'Pelanggan akan menerima notifikasi bahwa pekerjaan sudah dimulai. Setelah dimulai, pesanan tidak bisa lagi Anda batalkan sendiri.',
                                    confirmLabel: 'Ya, Mulai Kerjakan',
                                    success: 'Status diperbarui: pekerjaan sedang dikerjakan.',
                                })}
                            >
                                Mulai Kerjakan
                            </Button>
                        </div>
                    </div>
                )}

                {status === 'on_the_way' && (
                    <div className="space-y-3">
                        <p className="text-xs text-sage-muted">
                            Anda sedang menuju lokasi pelanggan. Tandai begitu tiba dan mulai bekerja.
                        </p>
                        <Button
                            variant="primary"
                            size="md"
                            disabled={updatingStatus}
                            className="w-full sm:w-auto"
                            onClick={() => setStatusModal({
                                toStatus: 'in_progress',
                                title: 'Sudah tiba dan mulai bekerja?',
                                message: 'Pelanggan akan menerima notifikasi bahwa Anda sudah tiba dan pekerjaan dimulai. Setelah dimulai, pesanan tidak bisa lagi Anda batalkan sendiri.',
                                confirmLabel: 'Ya, Tiba & Mulai',
                                success: 'Status diperbarui: pekerjaan sedang dikerjakan.',
                            })}
                        >
                            Tiba & Mulai Kerja
                        </Button>
                    </div>
                )}

                {status === 'in_progress' && (
                    <div className="space-y-3">
                        <p className="text-xs text-sage-muted">
                            Setelah pekerjaan beres, ajukan penyelesaian. Pesanan baru dinyatakan selesai setelah pelanggan mengonfirmasi hasilnya.
                        </p>
                        {needsAfterPhoto && (
                            <Notice tone="warning">
                                <p>
                                    Penyelesaian belum bisa diajukan: unggah dulu minimal satu foto hasil pekerjaan pada bagian "Foto Sesudah".
                                </p>
                                <button type="button" onClick={scrollToMedia} className="font-bold text-forest hover:underline">
                                    Ke bagian unggah foto
                                </button>
                            </Notice>
                        )}
                        {hasPendingChange && (
                            <Notice tone="warning">
                                <p>
                                    Penyelesaian belum bisa diajukan: masih ada pengajuan perubahan biaya yang belum dijawab pelanggan.
                                </p>
                            </Notice>
                        )}
                        <Button
                            variant="primary"
                            size="md"
                            disabled={!canSubmitCompletion || updatingStatus}
                            className="w-full sm:w-auto"
                            onClick={() => setStatusModal({
                                toStatus: 'awaiting_buyer_approval',
                                title: 'Ajukan penyelesaian pekerjaan?',
                                message: 'Pelanggan akan diminta memeriksa hasil dan mengonfirmasi. Bila pelanggan tidak merespons dalam 3×24 jam, pesanan otomatis dinyatakan selesai. Setelah diajukan, perubahan biaya tidak bisa diajukan lagi.',
                                confirmLabel: 'Ya, Ajukan Penyelesaian',
                                success: 'Penyelesaian diajukan. Menunggu konfirmasi pelanggan.',
                            })}
                        >
                            <CheckCircleIcon className="w-4 h-4" />
                            Ajukan Penyelesaian
                        </Button>
                    </div>
                )}

                {status === 'awaiting_buyer_approval' && (
                    <Notice tone="info">
                        <p className="font-bold text-forest-dark">Menunggu konfirmasi pelanggan.</p>
                        <p>
                            Anda sudah mengajukan penyelesaian. Pelanggan perlu memeriksa hasil dan mengonfirmasi. Bila tidak ada respons dalam 3×24 jam, pesanan otomatis dinyatakan selesai. Tidak ada tindakan yang perlu Anda lakukan sekarang.
                        </p>
                    </Notice>
                )}

                {status === 'completed' && (
                    <Notice tone="success">
                        <p className="font-bold">
                            Pekerjaan selesai{booking.completedAt ? ` pada ${formatDateTimeWib(booking.completedAt)}` : ''}.
                        </p>
                    </Notice>
                )}

                {isCancelled && (
                    <Notice tone="danger">
                        <p className="font-bold">
                            Pesanan dibatalkan{booking.cancelledAt ? ` pada ${formatDateTimeWib(booking.cancelledAt)}` : ''}.
                        </p>
                        <p>Alasan: {booking.cancellationReason || 'tidak dicantumkan.'}</p>
                    </Notice>
                )}

                {status === 'disputed' && (
                    <Notice tone="danger">
                        <p className="font-bold">Pesanan ini sedang dalam sengketa.</p>
                        <p>
                            Admin SKILLOKA sedang memediasi laporan pelanggan. Status pesanan tidak bisa diubah sampai admin memberi keputusan. Anda tetap bisa menambahkan foto pendukung di bawah.
                        </p>
                    </Notice>
                )}

                {canCancel && (
                    <div className="border-t border-sage-pastel pt-3">
                        <button
                            type="button"
                            disabled={updatingStatus}
                            onClick={() => { setCancelReason(''); setCancelModalOpen(true); }}
                            className="text-xs font-bold text-rust-red hover:underline disabled:opacity-50"
                        >
                            Batalkan Pesanan
                        </button>
                    </div>
                )}
            </div>

            <div className="bg-white border border-sage-pastel p-5 sm:p-6 space-y-4 rounded-xl shadow-card">
                <div className="border-b border-sage-pastel pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold text-forest-dark">Pelanggan & Lokasi</h2>
                        <p className="text-xs text-sage-muted">Kontak dan alamat hanya terbuka selama pesanan tidak dibatalkan.</p>
                    </div>
                    <span className="self-start text-xs font-semibold px-2 py-0.5 bg-cream border border-sage-pastel text-sage-muted rounded-2xl">
                        {serviceModeLabels[booking.mode] || booking.mode}
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3 text-sm">
                        <div>
                            <p className="text-xs font-bold text-sage-muted uppercase tracking-wider">Nama Pelanggan</p>
                            <p className="text-base font-bold text-forest-dark">{booking.buyerName}</p>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-sage-muted uppercase tracking-wider">Nomor HP / WhatsApp</p>
                            {booking.hasBuyerContact ? (
                                <a
                                    href={`https://wa.me/${toWhatsappNumber(booking.buyerPhone)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 font-bold text-forest hover:underline"
                                >
                                    <PhoneIcon className="w-4 h-4" />
                                    {booking.buyerPhone}
                                </a>
                            ) : (
                                <p className="text-xs text-sage-muted">
                                    {isCancelled ? 'Ditutup karena pesanan dibatalkan.' : 'Nomor tidak tersedia.'}
                                </p>
                            )}
                        </div>
                        <div>
                            <p className="text-xs font-bold text-sage-muted uppercase tracking-wider">Jadwal Pengerjaan</p>
                            <p className="font-semibold text-forest-dark flex items-start gap-1.5 mt-0.5">
                                <ClockIcon className="w-4 h-4 text-sage-muted shrink-0 mt-0.5" />
                                <span>{booking.scheduledStart} s.d. {booking.scheduledEnd}</span>
                            </p>
                        </div>
                    </div>

                    <div className="space-y-3 text-sm bg-cream p-4 border border-sage-pastel rounded-2xl">
                        <p className="text-xs font-bold text-sage-muted uppercase tracking-wider flex items-center gap-1">
                            <MapPinIcon className="w-4 h-4 text-forest" />
                            Lokasi Pengerjaan
                        </p>
                        {isCancelled ? (
                            <p className="text-xs text-sage-muted">Alamat pelanggan ditutup karena pesanan dibatalkan.</p>
                        ) : isOnsite ? (
                            <div className="space-y-2">
                                <p className="text-forest-dark font-medium leading-relaxed break-words">
                                    {booking.buyerAddress || 'Alamat tidak tersedia. Tanyakan langsung kepada pelanggan.'}
                                </p>
                                {booking.buyerNote && (
                                    <p className="text-xs text-sage-muted">Patokan: {booking.buyerNote}</p>
                                )}
                                {hasCoordinates && (
                                    <div className="pt-2">
                                        <a
                                            href={`https://www.google.com/maps/dir/?api=1&destination=${booking.lat},${booking.lng}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-forest-dark hover:bg-black transition-colors rounded-full"
                                        >
                                            Buka Petunjuk Arah
                                        </a>
                                    </div>
                                )}
                            </div>
                        ) : isRemote ? (
                            <p className="text-xs text-sage-muted">Layanan jarak jauh, tidak ada kunjungan ke lokasi.</p>
                        ) : (
                            <p className="text-xs text-sage-muted">Pelanggan datang membawa barang ke kios Anda.</p>
                        )}
                    </div>
                </div>
            </div>

            <div className="bg-white border border-sage-pastel p-5 sm:p-6 space-y-4 rounded-xl shadow-card">
                <div className="border-b border-sage-pastel pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 className="text-base font-bold text-forest-dark">Perubahan Biaya</h3>
                        <p className="text-xs text-sage-muted">
                            Biaya tambahan atau potongan harga di luar kesepakatan awal. Berlaku hanya setelah pelanggan menyetujui.
                        </p>
                    </div>
                    {canRequestChange && !crFormOpen && (
                        <Button variant="secondary" size="sm" onClick={openChangeRequestForm} className="shrink-0">
                            <PlusIcon className="w-4 h-4" />
                            Ajukan Perubahan Biaya
                        </Button>
                    )}
                </div>

                {hasPendingChange && ['confirmed', 'on_the_way', 'in_progress'].includes(status) && (
                    <Notice tone="info">
                        <p>Pengajuan baru bisa dibuat setelah pelanggan menjawab pengajuan yang masih menunggu.</p>
                    </Notice>
                )}

                {crFormOpen && canRequestChange && (
                    <form onSubmit={handleSubmitChangeRequest} className="bg-cream border border-sage-pastel p-4 space-y-4 rounded-2xl">
                        <div className="space-y-1.5">
                            <p className="text-sm font-semibold text-forest-dark">Jenis Perubahan</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {[
                                    { value: 'addition', title: 'Biaya tambahan', desc: 'Ada pekerjaan atau bahan di luar kesepakatan awal.' },
                                    { value: 'reduction', title: 'Potongan harga', desc: 'Sebagian pekerjaan batal atau bahan tidak jadi dipakai.' },
                                ].map((opt) => (
                                    <label
                                        key={opt.value}
                                        className={`flex items-start gap-2 p-3 border text-xs cursor-pointer ${
                                            crType === opt.value ? 'border-forest bg-forest/10' : 'border-sage-pastel bg-white'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="jenis-perubahan"
                                            value={opt.value}
                                            checked={crType === opt.value}
                                            onChange={() => setCrType(opt.value)}
                                            className="mt-0.5 accent-forest"
                                        />
                                        <span>
                                            <span className="block font-bold text-forest-dark">{opt.title}</span>
                                            <span className="text-sage-muted">{opt.desc}</span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-semibold text-forest-dark">Rincian</p>
                            {crItems.map((item, index) => (
                                <div key={index} className="grid grid-cols-12 gap-2 items-end bg-white p-3 border rounded-xl border-hairline shadow-card">
                                    <div className="col-span-12 sm:col-span-5">
                                        <label htmlFor={`cr-nama-${index}`} className="block text-[11px] font-bold text-sage-muted uppercase tracking-wider mb-1">
                                            Nama Rincian #{index + 1}
                                        </label>
                                        <input
                                            id={`cr-nama-${index}`}
                                            type="text"
                                            maxLength={180}
                                            value={item.name}
                                            onChange={(e) => handleCrItemChange(index, 'name', e.target.value)}
                                            placeholder="Contoh: Kapasitor 1,5 uF"
                                            className="w-full text-sm px-2.5 py-1.5 bg-white border border-sage-pastel focus:outline-none focus:ring-1 focus:ring-forest rounded-xl shadow-card"
                                            required
                                        />
                                    </div>
                                    <div className="col-span-4 sm:col-span-2">
                                        <label htmlFor={`cr-jumlah-${index}`} className="block text-[11px] font-bold text-sage-muted uppercase tracking-wider mb-1">
                                            Jumlah
                                        </label>
                                        <input
                                            id={`cr-jumlah-${index}`}
                                            type="number"
                                            min="0.1"
                                            step="any"
                                            value={item.qty}
                                            onChange={(e) => handleCrItemChange(index, 'qty', e.target.value)}
                                            className="w-full text-sm px-2.5 py-1.5 bg-white border border-sage-pastel focus:outline-none focus:ring-1 focus:ring-forest tabular-nums rounded-xl shadow-card"
                                            required
                                        />
                                    </div>
                                    <div className="col-span-8 sm:col-span-3">
                                        <label htmlFor={`cr-harga-${index}`} className="block text-[11px] font-bold text-sage-muted uppercase tracking-wider mb-1">
                                            Harga Satuan (Rp)
                                        </label>
                                        <input
                                            id={`cr-harga-${index}`}
                                            type="number"
                                            min="0"
                                            step="any"
                                            value={item.price}
                                            onChange={(e) => handleCrItemChange(index, 'price', e.target.value)}
                                            placeholder="35000"
                                            className="w-full text-sm px-2.5 py-1.5 bg-white border border-sage-pastel focus:outline-none focus:ring-1 focus:ring-forest tabular-nums rounded-xl shadow-card"
                                            required
                                        />
                                    </div>
                                    <div className="col-span-12 sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                                        <span className="text-xs font-semibold text-forest-dark tabular-nums">{formatRupiah(lineTotal(item))}</span>
                                        <button
                                            type="button"
                                            disabled={crItems.length <= 1}
                                            onClick={() => setCrItems((prev) => prev.filter((_, i) => i !== index))}
                                            className="p-2 text-sage-muted hover:text-rust-red transition-colors disabled:opacity-30 disabled:hover:text-sage-muted"
                                            title="Hapus rincian"
                                            aria-label={`Hapus rincian ${index + 1}`}
                                        >
                                            <TrashIcon className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                            <button
                                type="button"
                                onClick={() => setCrItems((prev) => [...prev, emptyChangeItem()])}
                                className="text-xs font-bold text-forest hover:underline inline-flex items-center gap-1"
                            >
                                <PlusIcon className="w-3.5 h-3.5" />
                                Tambah Rincian
                            </button>
                        </div>

                        <div className="bg-white border border-sage-pastel p-3 text-xs space-y-1 rounded-xl shadow-card">
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sage-muted">{crType === 'addition' ? 'Total tambahan' : 'Total potongan'}</span>
                                <span className="font-bold text-forest-dark tabular-nums">
                                    {crType === 'addition' ? '+' : '−'}{formatRupiah(crTotal)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sage-muted">Total biaya bila disetujui</span>
                                <span className="font-bold text-forest tabular-nums">
                                    {formatRupiah(Number(booking.subtotal) + (crType === 'addition' ? crTotal : -crTotal))}
                                </span>
                            </div>
                        </div>

                        <Textarea
                            id="cr-alasan"
                            label="Alasan Perubahan"
                            rows={3}
                            value={crReason}
                            onChange={(e) => setCrReason(e.target.value)}
                            placeholder="Jelaskan apa yang ditemukan di lapangan dan mengapa biayanya berubah."
                            helperText={`Minimal ${CHANGE_REASON_MIN} karakter. Alasan ini dibaca pelanggan.`}
                            required
                        />

                        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                            <Button type="button" variant="secondary" size="sm" disabled={submittingCr} onClick={() => setCrFormOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" variant="primary" size="sm" loading={submittingCr}>
                                Kirim ke Pelanggan
                            </Button>
                        </div>
                    </form>
                )}

                {changeRequests.length === 0 ? (
                    !crFormOpen && <p className="text-xs text-sage-muted italic">Belum ada pengajuan perubahan biaya pada pesanan ini.</p>
                ) : (
                    <div className="space-y-3">
                        {changeRequests.map((cr) => {
                            const st = CHANGE_STATUS[cr.status] || { label: cr.status, className: 'bg-cream text-sage-muted border-sage-pastel' };
                            return (
                                <div key={cr.id} className="bg-cream p-4 border border-sage-pastel space-y-2 text-sm rounded-2xl">
                                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-xs font-bold text-forest-dark uppercase tracking-wider">
                                                {CHANGE_TYPE_LABELS[cr.type] || cr.type}
                                            </span>
                                            <span className={`text-[11px] font-bold px-2 py-0.5 border ${st.className}`}>{st.label}</span>
                                        </div>
                                        <p className="font-bold text-forest tabular-nums">
                                            {cr.type === 'reduction' ? '−' : '+'}{formatRupiah(cr.amount)}
                                        </p>
                                    </div>
                                    <p className="text-forest-dark leading-relaxed break-words">{cr.reason}</p>
                                    {cr.items.length > 0 && (
                                        <ul className="border-t border-sage-pastel pt-2 space-y-1 text-xs">
                                            {cr.items.map((it) => (
                                                <li key={it.id} className="flex items-start justify-between gap-3">
                                                    <span className="text-forest-dark min-w-0 break-words">
                                                        {it.label}
                                                        <span className="text-sage-muted tabular-nums"> ({it.quantity} × {formatRupiah(it.unit_price)})</span>
                                                    </span>
                                                    <span className="font-semibold text-forest-dark tabular-nums shrink-0">{formatRupiah(it.subtotal)}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                    <p className="text-xs text-sage-muted">
                                        Diajukan {formatDateTimeWib(cr.createdAt)}
                                        {cr.respondedAt ? ` · Dijawab ${formatDateTimeWib(cr.respondedAt)}` : ''}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <div ref={mediaSectionRef} className="bg-white border border-sage-pastel p-5 sm:p-6 space-y-4 scroll-mt-4 rounded-xl shadow-card">
                <div className="border-b border-sage-pastel pb-3">
                    <h3 className="text-base font-bold text-forest-dark">Foto Bukti Pengerjaan</h3>
                    <p className="text-xs text-sage-muted">
                        Foto asli dari lokasi kerja, hanya bisa dilihat Anda, pelanggan pesanan ini, dan admin.
                        {isRemote ? '' : ' Minimal satu foto "Sesudah" wajib ada sebelum mengajukan penyelesaian.'}
                    </p>
                </div>

                {!canUploadMedia && (
                    <p className="text-xs text-sage-muted">
                        Foto tidak bisa ditambahkan lagi karena pesanan sudah {isCancelled ? 'dibatalkan' : 'selesai'}.
                    </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {mediaPanels.map((panel) => {
                        const items = mediaByRole(panel.roles);
                        return (
                            <div key={panel.key} className="border border-sage-pastel p-4 space-y-3 bg-cream rounded-2xl">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-forest-dark uppercase tracking-wider">{panel.title}</span>
                                    {canUploadMedia && (
                                        <button
                                            type="button"
                                            onClick={() => openUploadModal(panel.uploadRole)}
                                            className="text-xs font-bold text-forest hover:underline flex items-center gap-1 shrink-0"
                                        >
                                            <PlusIcon className="w-3.5 h-3.5" />
                                            Unggah Foto
                                        </button>
                                    )}
                                </div>
                                {items.length > 0 ? (
                                    <div className="grid grid-cols-2 gap-2">
                                        {items.map((item) => (
                                            <div key={item.id} className="relative group border border-sage-pastel bg-white p-1 space-y-1 rounded-xl shadow-card">
                                                <div className="relative aspect-video overflow-hidden bg-sage-pastel/20">
                                                    <img
                                                        src={item.url}
                                                        alt={item.caption || MEDIA_ROLES[item.role]?.short || 'Foto bukti'}
                                                        loading="lazy"
                                                        className="w-full h-full object-cover"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewModal({
                                                            open: true,
                                                            url: item.url,
                                                            title: panel.title,
                                                            caption: item.caption,
                                                            roleText: MEDIA_ROLES[item.role]?.label || '',
                                                        })}
                                                        className="absolute inset-0 bg-forest-dark/40 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex items-center justify-center text-white font-bold text-xs gap-1"
                                                        aria-label={`Perbesar foto ${item.caption || MEDIA_ROLES[item.role]?.short || ''}`}
                                                    >
                                                        <EyeIcon className="w-4 h-4" />
                                                        Perbesar
                                                    </button>
                                                </div>
                                                {panel.key === 'other' && (
                                                    <p className="text-[10px] font-bold uppercase text-sage-muted px-1">{MEDIA_ROLES[item.role]?.short}</p>
                                                )}
                                                {item.caption && (
                                                    <p className="text-[11px] text-forest-dark line-clamp-2 px-1">{item.caption}</p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-sage-muted italic py-4 text-center">{panel.empty}</p>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6 min-w-0">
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

                <div className="space-y-6 min-w-0">
                    <div className="bg-white border border-sage-pastel p-5 rounded-xl shadow-card">
                        <h3 className="text-sm font-bold text-forest-dark uppercase tracking-wider border-b border-sage-pastel pb-2 mb-4">
                            Riwayat Status
                        </h3>
                        <BookingTimeline booking={{ booking_code: booking.bookingCode, status: booking.status, timeline: booking.timeline }} />
                    </div>
                </div>
            </div>

            <ConfirmationModal
                isOpen={Boolean(statusModal)}
                title={statusModal?.title}
                message={statusModal?.message}
                confirmLabel={updatingStatus ? 'Menyimpan...' : statusModal?.confirmLabel}
                onConfirm={() => statusModal && runStatusUpdate(statusModal.toStatus, null, statusModal.success)}
                onCancel={() => { if (!updatingStatus) setStatusModal(null); }}
            />

            <ConfirmationModal
                isOpen={cancelModalOpen}
                title="Batalkan pesanan ini?"
                message="Pembatalan tidak bisa diurungkan. Pelanggan akan diberi tahu beserta alasan yang Anda tulis, dan kontak serta alamat pelanggan akan ditutup."
                confirmLabel={updatingStatus ? 'Membatalkan...' : 'Ya, Batalkan Pesanan'}
                cancelLabel="Kembali"
                onConfirm={handleConfirmCancel}
                onCancel={() => { if (!updatingStatus) setCancelModalOpen(false); }}
            >
                <Textarea
                    id="alasan-pembatalan"
                    label="Alasan Pembatalan"
                    rows={3}
                    maxLength={500}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Contoh: Kendaraan operasional rusak sehingga tidak bisa datang sesuai jadwal."
                    helperText={`${cancelReason.trim().length} karakter, minimal ${CANCEL_REASON_MIN}.`}
                    required
                />
            </ConfirmationModal>

            {uploadModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-forest-dark/60 backdrop-blur-sm">
                    <div className="bg-white border-2 border-sage-bar max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-lg max-h-[90vh] overflow-y-auto rounded-xl shadow-card">
                        <div className="flex items-center justify-between gap-3 border-b border-sage-pastel pb-3">
                            <h3 className="text-base font-bold text-forest-dark">Unggah Foto Bukti</h3>
                            <button
                                type="button"
                                disabled={uploadingMedia}
                                onClick={() => setUploadModalOpen(false)}
                                className="text-sage-muted hover:text-forest-dark p-1"
                                aria-label="Tutup"
                            >
                                <XIcon className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleUploadMedia} className="space-y-4">
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="jenis-foto" className="text-sm font-semibold text-forest-dark">Jenis Foto</label>
                                <select
                                    id="jenis-foto"
                                    value={uploadRole}
                                    onChange={(e) => setUploadRole(e.target.value)}
                                    className="w-full min-h-[44px] px-3 py-2 text-sm text-forest-dark bg-white border border-sage-bar rounded-md"
                                >
                                    {Object.entries(MEDIA_ROLES).map(([value, role]) => (
                                        <option key={value} value={value}>{role.label}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="berkas-foto" className="text-sm font-semibold text-forest-dark">Berkas Foto</label>
                                <input
                                    id="berkas-foto"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleFileChange}
                                    className="w-full text-xs text-forest-dark border border-sage-pastel bg-cream p-2 rounded-2xl"
                                />
                                {fileError ? (
                                    <span className="text-sm text-rust-red font-medium">{fileError}</span>
                                ) : (
                                    <span className="text-xs text-sage-muted">JPEG, PNG, atau WEBP. Maksimal 5 MB.</span>
                                )}
                                {filePreviewUrl && (
                                    <img
                                        src={filePreviewUrl}
                                        alt="Pratinjau foto yang akan diunggah"
                                        className="mt-1 max-h-56 w-full object-contain bg-cream border border-sage-pastel"
                                    />
                                )}
                            </div>

                            <Input
                                id="keterangan-foto"
                                label="Keterangan (opsional)"
                                placeholder="Contoh: Kompresor sebelum dibersihkan"
                                maxLength={250}
                                value={uploadCaption}
                                onChange={(e) => setUploadCaption(e.target.value)}
                            />

                            <div className="flex justify-end gap-2 pt-3 border-t border-sage-pastel">
                                <Button type="button" variant="secondary" size="sm" onClick={() => setUploadModalOpen(false)} disabled={uploadingMedia}>
                                    Batal
                                </Button>
                                <Button type="submit" variant="primary" size="sm" loading={uploadingMedia} disabled={!selectedFile}>
                                    Unggah Foto
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <PhotoPreviewModal
                isOpen={previewModal.open}
                onClose={() => setPreviewModal((prev) => ({ ...prev, open: false }))}
                photoUrl={previewModal.url}
                title={previewModal.title}
                caption={previewModal.caption}
                roleText={previewModal.roleText}
            />
        </div>
    );
};
