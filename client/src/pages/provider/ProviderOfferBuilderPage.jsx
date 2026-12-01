import React, { useState, useEffect, useRef } from 'react';
import { getProviderInquiryById, createProviderOffer } from '../../api/provider';
import { formatRupiah, formatDateTimeWib, serviceModeLabels, statusTranslations } from '../../messages';
import { useToast } from '../../context/ToastContext';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Textarea } from '../../components/common/Textarea';
import { Select } from '../../components/common/Select';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ArrowLeftIcon, PlusIcon, TrashIcon, MapPinIcon, LockIcon, AlertCircleIcon } from '../../components/common/Icons';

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
};

const CLOSED_INQUIRY_MESSAGES = {
    accepted: 'Pelanggan sudah menyetujui penawaran untuk permintaan ini, jadi penawaran baru tidak bisa dikirim. Perubahan biaya diajukan dari halaman pesanan.',
    declined: 'Pelanggan menolak penawaran dan permintaan ini sudah berakhir. Penawaran baru tidak bisa dikirim.',
    closed: 'Pelanggan sudah menutup permintaan ini. Penawaran baru tidak bisa dikirim.',
};

const SCOPE_MIN = 10;

const todayWib = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

export const ProviderOfferBuilderPage = ({ inquiryId, onNavigate }) => {
    const { showToast: addToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [scheduleError, setScheduleError] = useState('');
    const [inquiry, setInquiry] = useState(null);
    const [scheduledDate, setScheduledDate] = useState('');
    const [scheduledStart, setScheduledStart] = useState('09:00');
    const [scheduledEnd, setScheduledEnd] = useState('11:00');
    const [validHours, setValidHours] = useState('24');
    const [notes, setNotes] = useState('Garansi pengerjaan selama 14 hari kerja untuk kerusakan yang sama.');
    
    const [items, setItems] = useState([
        { name: 'Jasa Pengerjaan Utama', price: 75000, qty: 1 },
        { name: 'Biaya Panggilan Transportasi Kios', price: 25000, qty: 1 }
    ]);

    const [confirmModalOpen, setConfirmModalOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const scheduleRef = useRef(null);

    const handleNav = (path) => {
        if (onNavigate) {
            onNavigate(path);
        } else {
            window.location.href = path;
        }
    };

    useEffect(() => {
        getProviderInquiryById(inquiryId)
            .then(data => {
                setInquiry(data);
                const today = todayWib();
                // Tanggal permintaan pelanggan yang sudah lewat tidak dipakai sebagai nilai awal
                const usePreferred = Boolean(data.preferredDateIso) && data.preferredDateIso >= today;
                setScheduledDate(usePreferred ? data.preferredDateIso : today);
                if (usePreferred && data.preferredStartTime && data.preferredEndTime && data.preferredEndTime > data.preferredStartTime) {
                    setScheduledStart(data.preferredStartTime);
                    setScheduledEnd(data.preferredEndTime);
                }
                if (data.mode === 'workshop') {
                    setItems([
                        { name: 'Jasa Pengerjaan di Kios Bengkel', price: 65000, qty: 1 }
                    ]);
                }
                setLoading(false);
            })
            .catch((err) => {
                setLoadError(err.message || 'Gagal memuat permintaan layanan.');
                setLoading(false);
            });
    }, [inquiryId]);

    const changeSchedule = (setter) => (e) => {
        setter(e.target.value);
        setScheduleError('');
    };

    const handleAddItem = () => {
        setItems([...items, { name: '', price: 0, qty: 1 }]);
    };

    const handleRemoveItem = (index) => {
        if (items.length <= 1) {
            addToast({ type: 'warning', message: 'Penawaran harus memuat minimal 1 rincian item pekerjaan.' });
            return;
        }
        setItems(items.filter((_, idx) => idx !== index));
    };

    const handleItemChange = (index, field, value) => {
        const next = [...items];
        next[index][field] = field === 'price' || field === 'qty' ? Number(value) : value;
        setItems(next);
    };

    const totalAmount = items.reduce((acc, curr) => acc + (Number(curr.price || 0) * Number(curr.qty || 1)), 0);

    const handleFormSubmit = (e) => {
        e.preventDefault();

        if (items.some(i => !i.name.trim() || i.price <= 0)) {
            addToast({ type: 'error', message: 'Semua nama rincian item wajib diisi dengan tarif lebih dari Rp 0.' });
            return;
        }

        if (!scheduledDate || !scheduledStart || !scheduledEnd) {
            setScheduleError('Tanggal, jam mulai, dan perkiraan selesai wajib diisi.');
            return;
        }
        if (scheduledEnd <= scheduledStart) {
            setScheduleError('Perkiraan selesai harus setelah jam mulai, pada hari yang sama.');
            return;
        }
        if (new Date(`${scheduledDate}T${scheduledStart}:00+07:00`).getTime() < Date.now()) {
            setScheduleError('Jadwal mulai sudah lewat. Pilih tanggal dan jam yang akan datang.');
            return;
        }
        if (notes.trim().length < SCOPE_MIN) {
            addToast({ type: 'error', message: `Lingkup pekerjaan wajib diisi, minimal ${SCOPE_MIN} karakter.` });
            return;
        }

        setConfirmModalOpen(true);
    };

    const handleConfirmSubmitOffer = () => {
        if (submitting) return;
        setSubmitting(true);
        setScheduleError('');
        createProviderOffer({
            inquiryId,
            validHours: Number(validHours),
            items,
            notes: notes.trim(),
            scheduledStart: `${scheduledDate} ${scheduledStart} WIB`,
            scheduledEnd: `${scheduledDate} ${scheduledEnd} WIB`
        })
            .then(() => {
                setConfirmModalOpen(false);
                addToast({
                    type: 'success',
                    message: 'Nota penawaran resmi berhasil diterbitkan dan dikirimkan kepada pelanggan.'
                });
                setTimeout(() => {
                    handleNav('/mitra/permintaan-langsung');
                }, 500);
            })
            .catch(err => {
                setSubmitting(false);
                setConfirmModalOpen(false);
                const fields = err.fields || {};
                const scheduleMessage = fields.planned_start_at || fields.planned_end_at;
                if (scheduleMessage) {
                    setScheduleError(scheduleMessage);
                    if (scheduleRef.current) scheduleRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                addToast({ type: 'error', message: err.message || 'Gagal menerbitkan penawaran.' });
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

    if (!inquiry) {
        return (
            <div className="w-full py-8 text-center space-y-4">
                <p className="text-sm text-sage-muted">{loadError || 'Permintaan layanan ini tidak ditemukan.'}</p>
                <Button 
                    variant="secondary"
                    size="md"
                    onClick={() => handleNav('/mitra/permintaan-langsung')}
                >
                    Kembali ke Antrean Pertanyaan
                </Button>
            </div>
        );
    }

    const closedMessage = CLOSED_INQUIRY_MESSAGES[inquiry.status];
    const offers = inquiry.offers || [];
    const hasActiveOffer = offers.some((o) => o.status === 'sent');

    return (
        <div className="w-full space-y-8">
            <div className="space-y-1 border-b border-sage-pastel pb-4">
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/permintaan-langsung')} 
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest mb-1"
                >
                    <ArrowLeftIcon className="w-4 h-4" />
                    Kembali ke Antrean Pertanyaan
                </button>
                <h1 className="text-2xl font-bold tracking-tight text-forest-dark">Penyusunan Nota Penawaran (SPK)</h1>
                <p className="text-xs text-sage-muted">Terbitkan rincian biaya yang transparan, jujur, dan mengikat untuk disepakati calon pelanggan</p>
            </div>

            <div className="bg-white border border-sage-pastel p-5 space-y-3 rounded-xl shadow-card">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-sage-pastel pb-3">
                    <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-forest">Sumber Pertanyaan Pelanggan:</span>
                        <h2 className="text-base font-bold text-forest-dark">{inquiry.serviceTitle}</h2>
                    </div>
                    <span className="self-start text-xs font-semibold px-2.5 py-1 bg-cream border border-sage-pastel text-sage-muted rounded-2xl">
                        {serviceModeLabels[inquiry.mode] || inquiry.mode}
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-sage-muted pt-1">
                    <div>
                        <p className="font-semibold text-forest-dark">Pelanggan:</p>
                        <p>{inquiry.buyerName}</p>
                        <p className="mt-1 flex items-center gap-1">
                            <MapPinIcon className="w-3.5 h-3.5 text-sage-muted shrink-0" />
                            {inquiry.areaName
                                ? `Kecamatan ${inquiry.areaName}`
                                : inquiry.mode === 'workshop' ? 'Pelanggan datang ke kios Anda' : 'Tanpa alamat kunjungan'}
                        </p>
                        {!inquiry.contactUnlocked && (
                            <p className="mt-1 flex items-start gap-1 text-[11px]">
                                <LockIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>Alamat lengkap dan nomor HP terbuka setelah pelanggan menyetujui penawaran.</span>
                            </p>
                        )}
                        <p className="mt-1">Jadwal yang diharapkan: {inquiry.preferredDate} ({inquiry.preferredTime})</p>
                    </div>
                    <div>
                        <p className="font-semibold text-forest-dark">Keluhan yang Diceritakan:</p>
                        <p className="text-forest-dark break-words">{inquiry.problemDescription}</p>
                    </div>
                </div>
            </div>

            {offers.length > 0 && (
                <div className="bg-white border border-sage-pastel p-5 space-y-3 rounded-xl shadow-card">
                    <div className="border-b border-sage-pastel pb-3">
                        <h3 className="text-base font-bold text-forest-dark">Riwayat Penawaran untuk Permintaan Ini</h3>
                        {hasActiveOffer && !closedMessage && (
                            <p className="text-xs text-sage-muted">
                                Mengirim penawaran baru akan menggantikan versi yang masih menunggu jawaban pelanggan.
                            </p>
                        )}
                    </div>
                    <ul className="space-y-2">
                        {offers.map((o) => (
                            <li key={o.id} className="bg-cream border border-sage-pastel p-3 text-xs space-y-1.5 rounded-2xl">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                    <span className="font-bold text-forest-dark">Versi {o.versionNo}</span>
                                    <span className="flex items-center gap-3">
                                        <span className="font-semibold text-forest-dark tabular-nums">{formatRupiah(o.total)}</span>
                                        <span className={`font-bold ${OFFER_STATUS_CLASS[o.status] || 'text-sage-muted'}`}>
                                            {offerStatusLabel(o.status)}
                                        </span>
                                    </span>
                                </div>
                                <p className="text-sage-muted">
                                    Jadwal: {formatDateTimeWib(o.plannedStartAt)} s.d. {formatDateTimeWib(o.plannedEndAt)}
                                </p>
                                {o.status === 'sent' && o.validUntil && (
                                    <p className="text-sage-muted">Berlaku sampai {formatDateTimeWib(o.validUntil)}</p>
                                )}
                                {o.items.length > 0 && (
                                    <ul className="border-t border-sage-pastel pt-1.5 space-y-0.5">
                                        {o.items.map((it) => (
                                            <li key={it.id} className="flex items-start justify-between gap-3">
                                                <span className="text-forest-dark min-w-0 break-words">
                                                    {it.label}
                                                    <span className="text-sage-muted tabular-nums"> ({it.quantity} × {formatRupiah(it.unit_price)})</span>
                                                </span>
                                                <span className="text-forest-dark tabular-nums shrink-0">{formatRupiah(it.subtotal)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {closedMessage ? (
                <div className="bg-white border border-sage-pastel p-5 space-y-4 rounded-xl shadow-card">
                    <p className="flex items-start gap-2 text-sm text-forest-dark">
                        <AlertCircleIcon className="w-4 h-4 text-rust-red shrink-0 mt-0.5" />
                        <span>{closedMessage}</span>
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <Button variant="secondary" size="md" onClick={() => handleNav('/mitra/permintaan-langsung')}>
                            Kembali ke Antrean Pertanyaan
                        </Button>
                        {inquiry.status === 'accepted' && inquiry.bookingId && (
                            <Button variant="primary" size="md" onClick={() => handleNav(`/mitra/pesanan/${inquiry.bookingId}`)}>
                                Buka Pesanan
                            </Button>
                        )}
                    </div>
                </div>
            ) : (
            <form onSubmit={handleFormSubmit} className="space-y-6">
                <div className="bg-white border border-sage-pastel p-6 space-y-5 rounded-xl shadow-card">
                    <div className="border-b border-sage-pastel pb-3">
                        <h3 className="text-base font-bold text-forest-dark">1. Penjadwalan Kerja & Masa Berlaku</h3>
                        <p className="text-xs text-sage-muted">
                            Jadwal harus di waktu yang akan datang, tidak jatuh pada tanggal libur yang Anda blokir, dan tidak bentrok dengan pesanan Anda yang masih berjalan. Penawaran yang melanggar akan ditolak sistem.
                        </p>
                    </div>

                    <div ref={scheduleRef} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <Input 
                            label="Tanggal Pengerjaan"
                            type="date"
                            value={scheduledDate}
                            min={todayWib()}
                            onChange={changeSchedule(setScheduledDate)}
                            aria-invalid={scheduleError ? true : undefined}
                            aria-describedby={scheduleError ? 'jadwal-error' : undefined}
                            required
                        />
                        <Input 
                            label="Jam Mulai"
                            type="time"
                            value={scheduledStart}
                            onChange={changeSchedule(setScheduledStart)}
                            aria-invalid={scheduleError ? true : undefined}
                            aria-describedby={scheduleError ? 'jadwal-error' : undefined}
                            required
                        />
                        <Input 
                            label="Perkiraan Selesai"
                            type="time"
                            value={scheduledEnd}
                            onChange={changeSchedule(setScheduledEnd)}
                            aria-invalid={scheduleError ? true : undefined}
                            aria-describedby={scheduleError ? 'jadwal-error' : undefined}
                            required
                        />
                    </div>

                    {scheduleError && (
                        <div id="jadwal-error" role="alert" className="flex items-start gap-2 p-3 bg-rust-red/10 border border-rust-red/30 text-sm text-forest-dark rounded-2xl">
                            <AlertCircleIcon className="w-4 h-4 text-rust-red shrink-0 mt-0.5" />
                            <div className="space-y-1">
                                <p>{scheduleError}</p>
                                <button
                                    type="button"
                                    onClick={() => handleNav('/mitra/jadwal')}
                                    className="text-xs font-bold text-forest hover:underline"
                                >
                                    Lihat jadwal dan tanggal libur saya
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="max-w-xs">
                        <Select
                            label="Masa Berlaku Penawaran Harga Ini"
                            value={validHours}
                            onChange={(e) => setValidHours(e.target.value)}
                            options={[
                                { value: '24', label: '24 Jam (Rekomendasi)' },
                                { value: '48', label: '48 Jam (2 Hari)' },
                                { value: '72', label: '72 Jam (3 Hari)' }
                            ]}
                        />
                    </div>
                </div>

                <div className="bg-white border border-sage-pastel p-6 space-y-5 rounded-xl shadow-card">
                    <div className="flex items-center justify-between border-b border-sage-pastel pb-3">
                        <div>
                            <h3 className="text-base font-bold text-forest-dark">2. Rincian Biaya (Format Buku Kas / Nota)</h3>
                            <p className="text-xs text-sage-muted">Tuliskan pos biaya jasa, ongkos kunjungan teknisi, dan estimasi suku cadang secara terpisah.</p>
                        </div>
                        <Button 
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={handleAddItem}
                        >
                            <PlusIcon className="w-4 h-4 mr-1" />
                            Tambah Baris
                        </Button>
                    </div>

                    <div className="space-y-3">
                        {items.map((item, index) => (
                            <div key={index} className="grid grid-cols-12 gap-2 sm:gap-3 items-end bg-cream p-3 border border-sage-pastel rounded-2xl">
                                <div className="col-span-12 sm:col-span-6">
                                    <label className="block text-[11px] font-bold text-sage-muted uppercase tracking-wider mb-1">
                                        Deskripsi Layanan / Bahan #{index + 1}
                                    </label>
                                    <input
                                        type="text"
                                        value={item.name}
                                        onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                                        placeholder="Contoh: Jasa Cuci Unit AC Indoor & Outdoor"
                                        className="w-full text-xs sm:text-sm px-2.5 py-1.5 bg-white border border-sage-pastel focus:outline-none focus:ring-1 focus:ring-forest rounded-xl shadow-card"
                                        required
                                    />
                                </div>
                                <div className="col-span-5 sm:col-span-3">
                                    <label className="block text-[11px] font-bold text-sage-muted uppercase tracking-wider mb-1">
                                        Tarif Satuan (Rp)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1000"
                                        value={item.price}
                                        onChange={(e) => handleItemChange(index, 'price', e.target.value)}
                                        className="w-full text-xs sm:text-sm px-2.5 py-1.5 bg-white border border-sage-pastel focus:outline-none focus:ring-1 focus:ring-forest tabular-nums rounded-xl shadow-card"
                                        required
                                    />
                                </div>
                                <div className="col-span-4 sm:col-span-2">
                                    <label className="block text-[11px] font-bold text-sage-muted uppercase tracking-wider mb-1">
                                        Jumlah
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={item.qty}
                                        onChange={(e) => handleItemChange(index, 'qty', e.target.value)}
                                        className="w-full text-xs sm:text-sm px-2.5 py-1.5 bg-white border border-sage-pastel focus:outline-none focus:ring-1 focus:ring-forest tabular-nums rounded-xl shadow-card"
                                        required
                                    />
                                </div>
                                <div className="col-span-3 sm:col-span-1 flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveItem(index)}
                                        className="p-2 text-sage-muted hover:text-rust-red transition-colors"
                                        title="Hapus Baris"
                                    >
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="border-t border-sage-pastel pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-cream p-4 border rounded-2xl">
                        <div>
                            <p className="text-xs text-sage-muted">Total Rencana SPK yang Ditagihkan ke Pelanggan:</p>
                            <p className="text-[11px] text-sage-muted mt-0.5">Bila di lokasi ada biaya tak terduga, ajukan lewat "Perubahan Biaya" di halaman pesanan.</p>
                        </div>
                        <p className="text-2xl font-bold text-forest tabular-nums">
                            {formatRupiah(totalAmount)}
                        </p>
                    </div>
                </div>

                <div className="bg-white border border-sage-pastel p-6 space-y-4 rounded-xl shadow-card">
                    <div className="border-b border-sage-pastel pb-3">
                        <h3 className="text-base font-bold text-forest-dark">3. Lingkup Pekerjaan & Garansi</h3>
                        <p className="text-xs text-sage-muted">Tuliskan apa saja yang dikerjakan, batasan garansi, dan persiapan yang perlu disediakan pelanggan.</p>
                    </div>

                    <Textarea 
                        label="Lingkup Pekerjaan & Ketentuan"
                        helperText={`Minimal ${SCOPE_MIN} karakter. Teks ini menjadi lingkup pekerjaan yang disepakati pelanggan.`}
                        required
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Contoh: Garansi servis 14 hari kerja. Mohon sediakan stop kontak listrik yang dekat dengan unit AC."
                    />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-2">
                    <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        onClick={() => handleNav('/mitra/permintaan-langsung')}
                    >
                        Batal
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        size="md"
                    >
                        Terbitkan & Kirim Nota Penawaran
                    </Button>
                </div>
            </form>
            )}

            <ConfirmationModal 
                isOpen={confirmModalOpen}
                title="Kirim Nota Penawaran Resmi?"
                message={`Anda akan mengirimkan penawaran senilai ${formatRupiah(totalAmount)} untuk jadwal ${scheduledDate} (${scheduledStart} - ${scheduledEnd} WIB). Penawaran ini mengikat secara operasional jika disetujui pelanggan.`}
                confirmLabel={submitting ? 'Mengirimkan...' : 'Ya, Terbitkan Penawaran'}
                onConfirm={handleConfirmSubmitOffer}
                onCancel={() => { if (!submitting) setConfirmModalOpen(false); }}
            />
        </div>
    );
};
