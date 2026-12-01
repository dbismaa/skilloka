import React, { useState } from 'react';
import { Button } from '../common/Button';
import { XIcon, FlagIcon } from '../common/Icons';
import { useToast } from '../../context/ToastContext';
import { reportService } from '../../api/catalog';
import { reportReasonLabels } from '../../messages';

/** Formulir "Laporkan layanan ini" -> POST /services/:id/report. */
export const ReportServiceModal = ({ isOpen, onClose, serviceId, serviceTitle }) => {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  if (!isOpen) return null;

  const close = () => {
    if (sending) return;
    setReason('');
    setDetails('');
    setError('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!reason) return setError('Pilih alasan laporan terlebih dahulu.');
    if (reason === 'other' && details.trim().length < 10) return setError('Jelaskan alasan laporan minimal 10 karakter.');
    setError('');
    setSending(true);
    try {
      const res = await reportService(serviceId, { reason, details: details.trim() || undefined });
      toast.success(res.message || 'Laporan terkirim.');
      setSending(false);
      setReason('');
      setDetails('');
      onClose();
    } catch (err) {
      setSending(false);
      setError(err.message || 'Gagal mengirim laporan.');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="report-title">
      <div className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in" onClick={close} />
      <form onSubmit={submit} className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-hairline shadow-floating flex flex-col max-h-[90vh] animate-modal-in">
        <div className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-hairline">
          <div className="flex flex-col gap-0.5">
            <h2 id="report-title" className="text-base font-semibold text-forest-dark flex items-center gap-2">
              <FlagIcon className="w-4 h-4 text-rust-red" />
              Laporkan Layanan
            </h2>
            <p className="text-xs text-sage-muted line-clamp-2">{serviceTitle}</p>
          </div>
          <button type="button" onClick={close} className="p-1 rounded-lg text-sage-muted hover:text-forest-dark hover:bg-cream transition-colors" aria-label="Tutup">
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4 overflow-y-auto">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-bold text-forest-dark mb-2">Apa masalahnya?</legend>
            {Object.entries(reportReasonLabels).map(([value, label]) => (
              <label
                key={value}
                className={`flex items-center gap-2.5 p-2.5 rounded-md border text-sm cursor-pointer transition-colors ${
                  reason === value ? 'border-forest bg-forest/5 text-forest-dark font-semibold' : 'border-sage-pastel text-forest-dark hover:bg-cream'
                }`}
              >
                <input type="radio" name="report-reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="accent-[#46733A]" />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-forest-dark">Keterangan {reason === 'other' ? '(wajib)' : '(opsional)'}</span>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value.slice(0, 1000))}
              rows={3}
              placeholder="Ceritakan singkat apa yang Anda temukan."
              className="w-full px-3 py-2 text-sm text-forest-dark bg-cream/60 border border-sage-bar rounded-md focus:border-forest resize-y"
            />
          </label>

          {error && (
            <p className="text-xs text-rust-red font-semibold" role="alert">
              {error}
            </p>
          )}
          <p className="text-[11px] text-sage-muted">Laporan ditinjau tim moderasi SKILLOKA. Identitas Anda tidak ditampilkan kepada penyedia jasa.</p>
        </div>

        <div className="p-4 border-t border-sage-pastel flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="secondary" size="md" onClick={close} disabled={sending}>
            Batal
          </Button>
          <Button type="submit" variant="primary" size="md" loading={sending}>
            Kirim Laporan
          </Button>
        </div>
      </form>
    </div>
  );
};
