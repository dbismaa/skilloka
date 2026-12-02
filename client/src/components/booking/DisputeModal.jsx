import React, { useState, useId } from 'react';
import { Button } from '../common/Button';
import { ModalDialog } from '../common/ModalDialog';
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
  const titleId = useId();
  const categoryId = useId();
  const descId = useId();
  const [category, setCategory] = useState('poor_quality');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!booking) return null;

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
      toast.success('Komplain resmi berhasil diajukan dan diteruskan ke administrator.');
      if (onSubmitSuccess) {
        onSubmitSuccess(res);
      }
      onClose();
    } catch (err) {
      toast.error(err.message || 'Gagal mengajukan komplain.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy={titleId}
      maxWidthClass="max-w-lg"
    >
      <div className="p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-rust-red/10 border border-rust-red/30 text-rust-red flex items-center justify-center shrink-0 mt-0.5">
              <AlertCircleIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 id={titleId} className="text-base font-bold text-ink">
                Ajukan Komplain / Sengketa Resmi
              </h1>
              <p className="text-xs text-ink-soft mt-0.5">
                Pesanan #{booking.booking_code || booking.id} • {booking.service?.title || booking.service_title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-ink-soft hover:text-ink hover:bg-paper transition-colors"
          >
            <XIcon className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={categoryId} className="text-xs font-semibold text-ink">
              Kategori Masalah
            </label>
            <select
              id={categoryId}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-paper border border-border rounded-md focus:border-brick font-medium text-ink"
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={descId} className="text-xs font-semibold text-ink flex items-center justify-between">
              <span>Kronologi & Rincian Masalah (Min. 15 Karakter)</span>
              <span className="text-[11px] text-ink-soft font-normal tabular-nums">
                {description.length}/3000
              </span>
            </label>
            <textarea
              id={descId}
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={3000}
              minLength={15}
              autoFocus
              placeholder="Jelaskan secara kronologis kejadian di lapangan dan bagian yang tidak sesuai kesepakatan..."
              className="w-full p-3 text-sm bg-paper border border-border rounded-md focus:outline-none focus:border-brick leading-relaxed"
              required
            />
          </div>

          <div className="p-3 bg-paper rounded-md border border-hairline text-xs text-ink-soft flex items-start gap-2.5">
            <ShieldCheckIcon className="w-4 h-4 text-brick shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong className="text-ink">Proses mediasi:</strong> Status pesanan akan ditangguhkan ke <em>Dalam Sengketa</em> dan kronologi Anda dienkripsi sebelum dikirim ke administrator untuk mediasi.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline">
            <Button variant="secondary" size="md" type="button" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button variant="danger" size="md" type="submit" loading={submitting}>
              Kirim Komplain
            </Button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
};
