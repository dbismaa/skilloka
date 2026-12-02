import React, { useState, useId } from 'react';
import { Button } from '../common/Button';
import { ModalDialog } from '../common/ModalDialog';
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
  const titleId = useId();
  const commentId = useId();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!booking) return null;

  const ratingDescriptions = {
    1: 'Sangat Buruk / Tidak Memuaskan',
    2: 'Kurang Sesuai Harapan',
    3: 'Cukup / Standar',
    4: 'Bagus & Memuaskan',
    5: 'Sangat Bagus & Direkomendasikan',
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
      toast.success('Ulasan Anda berhasil disimpan. Terima kasih atas penilaian jujur Anda.');
      if (onSubmitSuccess) {
        onSubmitSuccess(res);
      }
      onClose();
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim ulasan.');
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
          <div>
            <h1 id={titleId} className="text-base font-bold text-ink">
              Beri Ulasan Pekerjaan
            </h1>
            <p className="text-xs text-ink-soft mt-0.5">
              Pesanan #{booking.booking_code || booking.id} • {booking.service?.title || booking.service_title}
            </p>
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

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <fieldset className="flex flex-col items-center justify-center gap-2 py-3.5 px-3 bg-paper/60 border border-hairline rounded-lg">
            <legend className="text-xs font-semibold text-ink-soft px-1">
              Pilih Nilai Kepuasan (1–5 Bintang)
            </legend>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star} bintang — ${ratingDescriptions[star]}`}
                  aria-pressed={rating === star}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(star)}
                  className="p-1.5 rounded-md transition-transform hover:scale-110"
                >
                  <StarIcon
                    className={`w-7 h-7 ${
                      star <= currentDisplayRating
                        ? 'text-amber-500 fill-amber-500'
                        : 'text-hairline'
                    }`}
                    filled={star <= currentDisplayRating}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold text-brick mt-0.5">
              {ratingDescriptions[currentDisplayRating]}
            </span>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={commentId} className="text-xs font-semibold text-ink flex items-center justify-between">
              <span>Catatan & Komentar Pekerjaan</span>
              <span className="text-[11px] text-ink-soft font-normal tabular-nums">
                {comment.length}/1000
              </span>
            </label>
            <textarea
              id={commentId}
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              autoFocus
              placeholder="Ceritakan kejujuran biaya, kerapian pengerjaan, ketepatan waktu, dan kesesuaian hasil..."
              className="w-full p-3 text-sm bg-paper border border-border rounded-md focus:outline-none focus:border-brick leading-relaxed"
            />
          </div>

          <p className="p-3 bg-paper rounded-md border border-hairline text-xs text-ink-soft leading-relaxed">
            <strong className="text-ink">Prinsip ulasan:</strong> Ulasan bersifat permanen dan hanya dapat diberikan satu kali per pesanan untuk menjaga objektivitas reputasi mitra.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline">
            <Button variant="secondary" size="md" type="button" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button variant="primary" size="md" type="submit" loading={submitting}>
              Kirim Ulasan
            </Button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
};
