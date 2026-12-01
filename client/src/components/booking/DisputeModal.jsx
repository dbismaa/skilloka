import React, { useState, useEffect } from 'react';
import { Button } from '../common/Button';
import { AlertCircleIcon, XIcon, ShieldCheckIcon, PhotoIcon } from '../common/Icons';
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
  const [files, setFiles] = useState([]); // [{ file, url }]

  // Lepas URL pratinjau saat modal ditutup agar memori browser tidak menumpuk
  useEffect(() => {
    if (!isOpen && files.length) {
      files.forEach((f) => URL.revokeObjectURL(f.url));
      setFiles([]);
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen || !booking) return null;

  const MAX_FILES = 4;
  const handleFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    const valid = [];
    for (const file of picked) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        toast.error(`"${file.name}" bukan gambar JPEG, PNG, atau WEBP.`);
      } else if (file.size > 5 * 1024 * 1024) {
        toast.error(`"${file.name}" lebih dari 5 MB.`);
      } else {
        valid.push({ file, url: URL.createObjectURL(file) });
      }
    }
    if (files.length + valid.length > MAX_FILES) toast.error(`Maksimal ${MAX_FILES} foto bukti.`);
    setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
  };
  const removeFile = (url) => {
    URL.revokeObjectURL(url);
    setFiles((prev) => prev.filter((f) => f.url !== url));
  };

  const categories = [
    { value: 'poor_quality', label: 'Kualitas pekerjaan tidak sesuai' },
    { value: 'technician_absent', label: 'Mitra tidak hadir sesuai jadwal' },
    { value: 'extra_charge_dispute', label: 'Biaya tambahan tanpa persetujuan' },
    { value: 'additional_damage', label: 'Kerusakan baru saat pengerjaan' },
    { value: 'other', label: 'Masalah lainnya' },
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
        files: files.map((f) => f.file),
      });
      toast.success('Komplain terkirim dan diteruskan ke administrator.');
      setDescription('');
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
        className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in"
        onClick={onClose}
      />
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white border border-hairline rounded-2xl shadow-floating p-5 sm:p-6 flex flex-col gap-5 z-10 animate-modal-in" role="dialog" aria-modal="true">
        <div className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-forest/10 border border-forest/20 text-forest flex items-center justify-center shrink-0 mt-0.5">
              <AlertCircleIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-forest-dark">Ajukan Komplain</h3>
              <p className="text-xs text-sage-muted mt-0.5 tabular-nums">
                Pesanan {booking.booking_code} • {booking.service_title || booking.service?.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-sage-muted hover:text-forest-dark hover:bg-cream transition-colors"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-forest-dark">Pilih Kategori Masalah</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full p-2.5 text-sm bg-cream border border-hairline-strong rounded-lg focus:outline-none focus:border-forest font-medium text-forest-dark"
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-forest-dark flex items-center justify-between">
              <span>Kronologi & Rincian Masalah</span>
              <span className="text-[10px] text-sage-muted font-normal tabular-nums">
                {description.length}/3000
              </span>
            </label>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={3000}
              placeholder="Ceritakan apa yang terjadi dan bagian mana yang tidak sesuai kesepakatan."
              className="w-full p-3 text-sm bg-cream border border-sage-pastel rounded-md focus:outline-none focus:border-forest resize-none leading-relaxed"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-forest-dark">Foto bukti (opsional, maks. {MAX_FILES})</span>
            <div className="flex flex-wrap gap-2">
              {files.map((f) => (
                <div key={f.url} className="relative w-20 h-20 rounded-md overflow-hidden border border-sage-pastel">
                  <img src={f.url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeFile(f.url)}
                    className="absolute top-0.5 right-0.5 w-6 h-6 rounded-full bg-forest-dark/75 text-white flex items-center justify-center"
                    aria-label="Hapus foto"
                  >
                    <XIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {files.length < MAX_FILES && (
                <label className="w-20 h-20 rounded-md border border-dashed border-sage-bar flex flex-col items-center justify-center gap-1 text-[11px] text-sage-muted cursor-pointer hover:border-forest hover:text-forest">
                  <PhotoIcon className="w-5 h-5" />
                  <span>Tambah</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleFiles} className="sr-only" />
                </label>
              )}
            </div>
            <span className="text-[11px] text-sage-muted">JPEG, PNG, atau WEBP, maks. 5 MB per foto. Hanya Anda, mitra, dan administrator yang dapat melihatnya.</span>
          </div>

          <div className="p-3 bg-cream rounded border border-sage-pastel text-[11px] text-sage-muted flex items-start gap-2.5">
            <ShieldCheckIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              Setelah komplain diajukan, pesanan ditahan dalam status sengketa sampai administrator memutuskan kelanjutannya.
              Komplain hanya bisa diajukan satu kali per pesanan.
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-sage-pastel">
            <Button variant="secondary" size="md" type="button" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button variant="danger" size="md" type="submit" loading={submitting}>
              Kirim Komplain
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
