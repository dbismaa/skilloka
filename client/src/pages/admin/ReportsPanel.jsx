import React, { useState } from 'react';
import { Button } from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeWib } from '../../messages';
import { resolveServiceReport } from '../../api/admin';
import {
  FilterBar,
  ListPanel,
  Modal,
  ModalActions,
  NoteField,
  RadioCards,
  StatusBadge,
  usePagedList,
} from './adminShared';
import { listingStatuses } from './ServicesPanel';

const reportReasons = {
  misleading: 'Menyesatkan',
  fraud: 'Indikasi penipuan',
  inappropriate: 'Konten tidak pantas',
  wrong_category: 'Kategori salah',
  duplicate: 'Duplikat',
  other: 'Lainnya',
};

const reportStatuses = {
  open: { label: 'Terbuka', tone: 'warning' },
  resolved: { label: 'Ditindak', tone: 'success' },
  dismissed: { label: 'Tidak Terbukti', tone: 'neutral' },
};

const statusOptions = [
  { value: 'open', label: 'Terbuka' },
  { value: 'resolved', label: 'Ditindak' },
  { value: 'dismissed', label: 'Tidak terbukti' },
  { value: 'all', label: 'Semua laporan' },
];

const decisionOptions = [
  {
    value: 'resolved',
    label: 'Laporan terbukti',
    description: 'Pelanggaran benar terjadi dan sudah Anda tindak lanjuti.',
  },
  {
    value: 'dismissed',
    label: 'Laporan tidak terbukti',
    description: 'Layanan tidak melanggar ketentuan; laporan ditutup tanpa tindakan.',
  },
];

const NOTE_MIN = 5;
const NOTE_MAX = 500;

export const ReportsPanel = ({ onNavigate, onChanged }) => {
  const toast = useToast();
  const list = usePagedList('service-reports', 'open');
  const [selected, setSelected] = useState(null);
  const [decision, setDecision] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const openDialog = (report) => {
    setDecision('');
    setNote('');
    setSelected(report);
  };

  const noteValid = note.trim().length >= NOTE_MIN;

  const submit = async (e) => {
    e.preventDefault();
    if (!selected || busy) return;
    if (!decision) {
      toast.error('Pilih keputusan laporan terlebih dahulu.');
      return;
    }
    if (!noteValid) {
      toast.error(`Catatan tindak lanjut minimal ${NOTE_MIN} karakter.`);
      return;
    }
    setBusy(true);
    try {
      const res = await resolveServiceReport(selected.id, decision, note.trim());
      toast.success(res.message || 'Laporan layanan ditutup.');
      setSelected(null);
      list.reload();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ListPanel
        list={list}
        empty={
          list.status === 'open'
            ? {
                title: 'Tidak Ada Laporan Terbuka',
                description: 'Semua laporan layanan dari pengguna sudah ditinjau.',
              }
            : { title: 'Tidak Ada Laporan', description: 'Belum ada laporan dengan status yang dipilih.' }
        }
        filter={
          <FilterBar
            label="Status laporan"
            value={list.status}
            onChange={list.setStatus}
            options={statusOptions}
            total={list.total}
            loading={list.loading}
            unit="laporan"
          />
        }
      >
        <div className="flex flex-col gap-3">
          {list.rows.map((r) => (
            <article
              key={r.id}
              className="card-surface p-4 sm:p-5 flex flex-col gap-3 min-w-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-forest block mb-1 tabular-nums">
                    Laporan #{r.id} - {reportReasons[r.report_reason] || r.report_reason}
                  </span>
                  {r.service ? (
                    <a
                      href={`/jasa/${r.service.id}`}
                      onClick={(e) => {
                        if (!onNavigate || e.ctrlKey || e.metaKey || e.shiftKey) return;
                        e.preventDefault();
                        onNavigate(`/jasa/${r.service.id}`);
                      }}
                      className="text-base font-bold text-forest-dark hover:text-forest underline underline-offset-2 decoration-sage-pastel hover:decoration-forest break-words"
                    >
                      {r.service.title}
                    </a>
                  ) : (
                    <span className="text-base font-bold text-forest-dark">Layanan sudah dihapus</span>
                  )}
                  {r.service && (
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-sage-muted">
                      <span>{r.service.provider_name || 'Mitra tidak diketahui'}</span>
                      <StatusBadge map={listingStatuses} value={r.service.listing_status} />
                    </div>
                  )}
                </div>
                <StatusBadge map={reportStatuses} value={r.report_status} />
              </div>

              <div className="p-3 bg-cream rounded border border-sage-pastel text-xs">
                <span className="font-bold text-forest-dark block mb-1">Keterangan pelapor</span>
                <p className="text-sage-muted leading-relaxed whitespace-pre-line break-words">
                  {r.details || 'Pelapor tidak menambahkan keterangan.'}
                </p>
              </div>

              <div className="text-xs text-sage-muted flex flex-col sm:flex-row sm:flex-wrap gap-x-4 gap-y-1">
                <span>
                  Pelapor: <strong className="text-forest-dark">{r.reporter?.full_name || '-'}</strong>
                </span>
                <span>Dilaporkan: {formatDateTimeWib(r.created_at)}</span>
              </div>

              {r.report_status !== 'open' && (
                <div className="p-3 rounded border border-sage-pastel text-xs">
                  <span className="font-bold text-forest-dark block mb-1">Catatan tindak lanjut</span>
                  <p className="text-sage-muted leading-relaxed whitespace-pre-line break-words">
                    {r.resolution_note || '-'}
                  </p>
                  <span className="block text-sage-muted mt-1.5">
                    {r.moderator?.full_name ? `Oleh ${r.moderator.full_name}, ` : ''}
                    {formatDateTimeWib(r.resolved_at)}
                  </span>
                </div>
              )}

              {r.report_status === 'open' && (
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-sage-pastel">
                  <Button variant="primary" size="sm" onClick={() => openDialog(r)}>
                    Tutup Laporan
                  </Button>
                </div>
              )}
            </article>
          ))}
        </div>
      </ListPanel>

      {selected && (
        <Modal
          title={`Tutup Laporan #${selected.id}`}
          subtitle={`${reportReasons[selected.report_reason] || selected.report_reason} - ${
            selected.service?.title || 'Layanan sudah dihapus'
          }`}
          busy={busy}
          onClose={() => setSelected(null)}
        >
          <form onSubmit={submit} className="flex flex-col gap-3">
            <RadioCards
              legend="Keputusan"
              name="report-decision"
              value={decision}
              onChange={setDecision}
              options={decisionOptions}
            />
            <NoteField
              id="report-resolution-note"
              label={`Catatan tindak lanjut (wajib, minimal ${NOTE_MIN} karakter)`}
              value={note}
              onChange={setNote}
              minLength={NOTE_MIN}
              maxLength={NOTE_MAX}
              required
              rows={3}
              placeholder="Contoh: layanan ditangguhkan karena deskripsi tidak sesuai."
              hint="Menutup laporan tidak mengubah status layanan. Tangguhkan layanannya lewat tab Moderasi Layanan bila perlu."
            />
            <ModalActions
              onCancel={() => setSelected(null)}
              busy={busy}
              submitLabel="Tutup Laporan"
              submitDisabled={!decision || !noteValid}
            />
          </form>
        </Modal>
      )}
    </>
  );
};
