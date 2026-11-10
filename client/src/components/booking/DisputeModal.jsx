import React, { useState } from 'react';
import { Button } from '../common/Button';
import { AlertCircleIcon, XIcon, ShieldCheckIcon } from '../common/Icons';
import { createDispute } from '../../api/buyer';
import { useToast } from '../../context/ToastContext';

export const DisputeModal = ({
  isOpen = false,
  onClose,
  booking,
  onSubmitSuccess,
}) => {
  const toast = useToast();
  const [category, setCategory] = useState('poor_quality');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !booking) return null;

  const categories = [
    { value: 'poor_quality', label: 'Kualitas Pekerjaan Buruk / Tidak Sesuai Spesifikasi' },
    { value: 'technician_absent', label: 'Teknisi Tidak Hadir / Mengabaikan Jadwal' },
    { value: 'extra_charge_dispute', label: 'Sengketa Biaya Tambahan Tanpa Persetujuan Tertulis' },
    { value: 'additional_damage', label: 'Terjadi Kerusakan Baru Pada Barang Saat Pengerjaan' },
    { value: 'other', label: 'Masalah / Ketidaksesuaian Lainnya' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (description.trim().length < 15) {
      toast.error('Keterangan kronologi minimal 15 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createDispute(booking.id, {
        dispute_category: category,
        description: description.trim(),
      });
      toast.success('Komplain resmi berhasil diajukan dan diteruskan ke administrator platform.');
      if (onSubmitSuccess) {
        onSubmitSuccess(res);
      }
      onClose();
    } catch (err) {
      toast.error(err.message || 'Gagal mengajukan komplain');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-ink/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div className="relative w-full max-w-lg bg-surface border border-hairline rounded-lg p-6 shadow-2xl flex flex-col gap-5 z-10 animate-fade-in">
        <div className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-brick/10 border border-brick/30 text-brick flex items-center justify-center shrink-0 mt-0.5">
              <AlertCircleIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-ink">Buka Komplain / Sengketa Resmi</h3>
              <p className="text-xs text-ink-soft mt-0.5">
                Pesanan #{booking.id} • {booking.service?.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-ink-soft hover:text-ink transition-colors"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Pilih Kategori Masalah:</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full p-2.5 text-xs bg-paper border border-hairline rounded-md focus:outline-none focus:border-brick font-medium text-ink"
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink flex items-center justify-between">
              <span>Kronologi & Rincian Masalah</span>
              <span className="text-[10px] text-ink-soft font-normal tabular-nums">
                {description.length}/3000
              </span>
            </label>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={3000}
              placeholder="Jelaskan secara jelas apa yang terjadi di lapangan, bagian pekerjaan mana yang tidak sesuai, dan kerugian yang Anda alami..."
              className="w-full p-3 text-xs bg-paper border border-hairline rounded-md focus:outline-none focus:border-brick resize-none leading-relaxed"
              required
            />
          </div>

          <div className="p-3 bg-paper rounded border border-hairline text-[11px] text-ink-soft flex items-start gap-2.5">
            <ShieldCheckIcon className="w-4 h-4 text-brick shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <b>Proses Mediasi Platform:</b> Pengajuan komplain resmi akan menangguhkan pesanan ini ke status <i>Disputed</i>. Administrator platform akan memeriksa riwayat kesepakatan, pesan obrolan, dan memediasi kedua pihak sesuai SOP perlindungan transaksi SKILLOKA.
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline">
            <Button variant="secondary" size="md" type="button" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button variant="danger" size="md" type="submit" loading={submitting}>
              Ajukan Komplain Resmi
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
