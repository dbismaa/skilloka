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
      <div className="fixed inset-0 bg-ink/50" onClick={close} />
      <form onSubmit={submit} className="relative w-full sm:max-w-md bg-surface rounded-t-lg sm:rounded-md border border-hairline shadow-xl flex flex-col max-h-[90vh]">
        <div className="flex items-start justify-between gap-3 p-4 border-b border-hairline">
          <div className="flex flex-col gap-0.5">
            <h2 id="report-title" className="text-base font-bold text-ink flex items-center gap-2">
              <FlagIcon className="w-4 h-4 text-rust-red" />
              Laporkan Layanan
            </h2>
            <p className="text-xs text-ink-soft line-clamp-2">{serviceTitle}</p>
          </div>
          <button type="button" onClick={close} className="p-1 rounded text-ink-soft hover:text-ink" aria-label="Tutup">
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4 overflow-y-auto">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-bold text-ink mb-2">Apa masalahnya?</legend>
            {Object.entries(reportReasonLabels).map(([value, label]) => (
              <label
                key={value}
                className={`flex items-center gap-2.5 p-2.5 rounded-md border text-sm cursor-pointer transition-colors ${
                  reason === value ? 'border-brick bg-brick/5 text-ink font-semibold' : 'border-hairline text-ink hover:bg-paper'
                }`}
              >
                <input type="radio" name="report-reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="accent-[#C2410C]" />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-ink">Keterangan {reason === 'other' ? '(wajib)' : '(opsional)'}</span>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value.slice(0, 1000))}
              rows={3}
              placeholder="Ceritakan singkat apa yang Anda temukan."
              className="w-full px-3 py-2 text-sm text-ink bg-paper/60 border border-border rounded-md focus:border-brick resize-y"
            />
          </label>

          {error && (
            <p className="text-xs text-rust-red font-semibold" role="alert">
              {error}
            </p>
          )}
          <p className="text-[11px] text-ink-soft">Laporan ditinjau tim moderasi SKILLOKA. Identitas Anda tidak ditampilkan kepada penyedia jasa.</p>
        </div>

        <div className="p-4 border-t border-hairline flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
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
