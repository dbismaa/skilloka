import React, { useState, useEffect } from 'react';
import { getProviderInquiryById, createProviderOffer } from '../../api/provider';
import { formatRupiah } from '../../messages';
import { useToast } from '../../context/ToastContext';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Textarea } from '../../components/common/Textarea';
import { Select } from '../../components/common/Select';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ArrowLeftIcon, PlusIcon, TrashIcon, MapPinIcon } from '../../components/common/Icons';

export const ProviderOfferBuilderPage = ({ inquiryId, onNavigate }) => {
    const { showToast: addToast } = useToast();
    const [loading, setLoading] = useState(true);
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
                setScheduledDate(data.preferredDateIso || new Date().toISOString().split('T')[0]);
                if (data.mode === 'workshop') {
                    setItems([
                        { name: 'Jasa Pengerjaan di Kios Bengkel', price: 65000, qty: 1 }
                    ]);
                }
                setLoading(false);
            })
            .catch(() => {
                setLoading(false);
            });
    }, [inquiryId]);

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
            addToast({ type: 'error', message: 'Tanggal dan rentang jam pengerjaan wajib diisi lengkap.' });
            return;
        }

        setConfirmModalOpen(true);
    };

    const handleConfirmSubmitOffer = () => {
        setSubmitting(true);
        createProviderOffer({
            inquiryId,
            validHours: Number(validHours),
            items,
            notes,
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
                <p className="text-sm text-ink-soft">Pertanyaan layanan ini tidak ditemukan atau sudah tidak aktif.</p>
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

    return (
        <div className="w-full space-y-8">
            <div className="space-y-1 border-b border-hairline pb-4">
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra/permintaan-langsung')} 
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-brick mb-1"
                >
                    <ArrowLeftIcon className="w-4 h-4" />
                    Kembali ke Antrean Pertanyaan
                </button>
                <h1 className="text-2xl font-bold tracking-tight text-ink">Penyusunan Nota Penawaran (SPK)</h1>
                <p className="text-xs text-ink-soft">Terbitkan rincian biaya yang transparan, jujur, dan mengikat untuk disepakati calon pelanggan</p>
            </div>

            <div className="bg-surface border border-hairline p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-hairline pb-3">
                    <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-brick">Sumber Pertanyaan Pelanggan:</span>
                        <h2 className="text-base font-bold text-ink">{inquiry.serviceTitle}</h2>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-paper border border-hairline text-ink-soft">
                        {inquiry.mode === 'onsite' ? 'Panggilan ke Lokasi' : 'Pengerjaan di Kios'}
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-ink-soft pt-1">
                    <div>
                        <p className="font-semibold text-ink">Pelanggan:</p>
                        <p>{inquiry.buyerName} ({inquiry.buyerPhone})</p>
                        <p className="mt-1 flex items-center gap-1">
                            <MapPinIcon className="w-3.5 h-3.5 text-ink-soft" />
                            {inquiry.district} ({inquiry.distanceEstimate})
                        </p>
                    </div>
                    <div>
                        <p className="font-semibold text-ink">Keluhan yang Diceritakan:</p>
                        <p className="italic text-ink">"{inquiry.problemDescription}"</p>
                    </div>
                </div>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-6">
                <div className="bg-surface border border-hairline p-6 space-y-5">
                    <div className="border-b border-hairline pb-3">
                        <h3 className="text-base font-bold text-ink">1. Penjadwalan Kerja & Masa Berlaku</h3>
                        <p className="text-xs text-ink-soft">Pastikan waktu pengerjaan sesuai dengan jam buka kios Anda dan bebas dari bentrok order lain.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <Input 
                            label="Tanggal Pengerjaan"
                            type="date"
                            value={scheduledDate}
                            onChange={(e) => setScheduledDate(e.target.value)}
                            required
                        />
                        <Input 
                            label="Jam Mulai"
                            type="time"
                            value={scheduledStart}
                            onChange={(e) => setScheduledStart(e.target.value)}
                            required
                        />
                        <Input 
                            label="Perkiraan Selesai"
                            type="time"
                            value={scheduledEnd}
                            onChange={(e) => setScheduledEnd(e.target.value)}
                            required
                        />
                    </div>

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

                <div className="bg-surface border border-hairline p-6 space-y-5">
                    <div className="flex items-center justify-between border-b border-hairline pb-3">
                        <div>
                            <h3 className="text-base font-bold text-ink">2. Rincian Biaya (Format Buku Kas / Nota)</h3>
                            <p className="text-xs text-ink-soft">Tuliskan pos biaya jasa, ongkos kunjungan teknisi, dan estimasi suku cadang secara terpisah.</p>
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
                            <div key={index} className="grid grid-cols-12 gap-2 sm:gap-3 items-end bg-paper p-3 border border-hairline">
                                <div className="col-span-12 sm:col-span-6">
                                    <label className="block text-[11px] font-bold text-ink-soft uppercase tracking-wider mb-1">
                                        Deskripsi Layanan / Bahan #{index + 1}
                                    </label>
                                    <input
                                        type="text"
                                        value={item.name}
                                        onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                                        placeholder="Contoh: Jasa Cuci Unit AC Indoor & Outdoor"
                                        className="w-full text-xs sm:text-sm px-2.5 py-1.5 bg-surface border border-hairline focus:outline-none focus:ring-1 focus:ring-brick"
                                        required
                                    />
                                </div>
                                <div className="col-span-5 sm:col-span-3">
                                    <label className="block text-[11px] font-bold text-ink-soft uppercase tracking-wider mb-1">
                                        Tarif Satuan (Rp)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1000"
                                        value={item.price}
                                        onChange={(e) => handleItemChange(index, 'price', e.target.value)}
                                        className="w-full text-xs sm:text-sm px-2.5 py-1.5 bg-surface border border-hairline focus:outline-none focus:ring-1 focus:ring-brick tabular-nums"
                                        required
                                    />
                                </div>
                                <div className="col-span-4 sm:col-span-2">
                                    <label className="block text-[11px] font-bold text-ink-soft uppercase tracking-wider mb-1">
                                        Jumlah
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={item.qty}
                                        onChange={(e) => handleItemChange(index, 'qty', e.target.value)}
                                        className="w-full text-xs sm:text-sm px-2.5 py-1.5 bg-surface border border-hairline focus:outline-none focus:ring-1 focus:ring-brick tabular-nums"
                                        required
                                    />
                                </div>
                                <div className="col-span-3 sm:col-span-1 flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveItem(index)}
                                        className="p-2 text-ink-soft hover:text-rust-red transition-colors"
                                        title="Hapus Baris"
                                    >
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="border-t border-hairline pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-paper p-4 border">
                        <div>
                            <p className="text-xs text-ink-soft">Total Rencana SPK yang Ditagihkan ke Pelanggan:</p>
                            <p className="text-[11px] text-ink-soft mt-0.5">*Jika di lokasi ada tambahan material tak terduga, ajukan via fitur Change Request.</p>
                        </div>
                        <p className="text-2xl font-bold text-brick tabular-nums">
                            {formatRupiah(totalAmount)}
                        </p>
                    </div>
                </div>

                <div className="bg-surface border border-hairline p-6 space-y-4">
                    <div className="border-b border-hairline pb-3">
                        <h3 className="text-base font-bold text-ink">3. Ketentuan Pengerjaan & Garansi</h3>
                        <p className="text-xs text-ink-soft">Tuliskan batasan garansi, lingkup tanggung jawab, atau persiapan yang harus disiapkan pelanggan.</p>
                    </div>

                    <Textarea 
                        label="Catatan Khusus Penawaran"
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

            <ConfirmationModal 
                isOpen={confirmModalOpen}
                title="Kirim Nota Penawaran Resmi?"
                message={`Anda akan mengirimkan penawaran senilai ${formatRupiah(totalAmount)} untuk jadwal ${scheduledDate} (${scheduledStart} - ${scheduledEnd} WIB). Penawaran ini mengikat secara operasional jika disetujui pelanggan.`}
                confirmLabel={submitting ? 'Mengirimkan...' : 'Ya, Terbitkan Penawaran'}
                onConfirm={handleConfirmSubmitOffer}
                onCancel={() => setConfirmModalOpen(false)}
            />
        </div>
    );
};
