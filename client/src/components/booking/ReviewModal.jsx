import React, { useState } from 'react';
import { Button } from '../common/Button';
import { StarIcon, XIcon } from '../common/Icons';
import { submitReview } from '../../api/buyer';
import { useToast } from '../../context/ToastContext';

export const ReviewModal = ({
  isOpen = false,
  onClose,
  booking,
  onSubmitSuccess,
}) => {
  const toast = useToast();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !booking) return null;

  const ratingDescriptions = {
    1: 'Sangat Buruk / Tidak Memuaskan',
    2: 'Kurang Sesuai Harapan',
    3: 'Cukup / Standar',
    4: 'Bagus & Memuaskan',
    5: 'Sangat Bagus & Sangat Direkomendasikan',
  };

  const currentDisplayRating = hoverRating || rating;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await submitReview({
        booking_id: booking.id,
        rating,
        comment: comment.trim(),
      });
      toast.success('Ulasan Anda berhasil disimpan. Terima kasih atas penilaian jujur Anda!');
      if (onSubmitSuccess) {
        onSubmitSuccess(res);
      }
      onClose();
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim ulasan');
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
      <div className="relative w-full max-w-lg bg-white border border-hairline rounded-2xl p-5 sm:p-6 shadow-floating flex flex-col gap-5 z-10 animate-modal-in">
        <div className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
          <div>
            <h3 className="text-base font-semibold text-forest-dark">Beri Ulasan Pekerjaan</h3>
            <p className="text-xs text-sage-muted mt-0.5 tabular-nums">
              Pesanan #{booking.id} • {booking.service?.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-sage-muted hover:text-forest-dark hover:bg-cream transition-colors"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col items-center justify-center gap-2 py-3.5 bg-cream/70 border border-hairline rounded-lg">
            <span className="text-xs font-semibold text-sage-muted">Pilih Nilai Kepuasan (1-5 Bintang):</span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(star)}
                  className="p-1 focus:outline-none transition-transform hover:scale-110"
                >
                  <StarIcon
                    className={`w-7 h-7 ${
                      star <= currentDisplayRating
                        ? 'text-amber-500 fill-amber-500'
                        : 'text-sage-pastel/80'
                    }`}
                    filled={star <= currentDisplayRating}
                  />
                </button>
              ))}
            </div>
            <span className="text-xs font-bold text-forest mt-0.5">
              {ratingDescriptions[currentDisplayRating]}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-forest-dark flex items-center justify-between">
              <span>Catatan & Komentar Pekerjaan</span>
              <span className="text-[10px] text-sage-muted font-normal tabular-nums">
                {comment.length}/1000
              </span>
            </label>
            <textarea
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              placeholder="Ceritakan kejujuran biaya, kerapian pengerjaan, ketepatan waktu, dan kesesuaian hasil dengan kesepakatan penawaran..."
              className="w-full p-3 text-xs bg-cream border border-sage-pastel rounded-md focus:outline-none focus:border-forest resize-none leading-relaxed"
            />
          </div>

          <div className="p-3 bg-cream rounded border border-sage-pastel text-[11px] text-sage-muted leading-relaxed">
            <b>Prinsip Ulasan SKILLOKA:</b> Ulasan bersifat permanen dan hanya dapat diberikan satu kali per nomor pesanan untuk menjaga objektivitas reputasi mitra jasa lokal.
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-sage-pastel">
            <Button variant="secondary" size="md" type="button" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button variant="primary" size="md" type="submit" loading={submitting}>
              Kirim Ulasan Resmi
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
