import React, { useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { formatRupiah, serviceModeLabels } from '../../messages';
import { moderateService } from '../../api/admin';
import {
  FilterBar,
  ListPanel,
  Modal,
  ModalActions,
  NoteField,
  Pill,
  StatusBadge,
  usePagedList,
} from './adminShared';

export const listingStatuses = {
  published: { label: 'Terbit', tone: 'success' },
  draft: { label: 'Draf', tone: 'neutral' },
  suspended: { label: 'Ditangguhkan', tone: 'danger' },
  paused: { label: 'Dijeda Mitra', tone: 'warning' },
  rejected: { label: 'Ditolak', tone: 'danger' },
};

const statusOptions = [
  { value: 'all', label: 'Semua layanan' },
  { value: 'published', label: 'Terbit' },
  { value: 'draft', label: 'Draf' },
  { value: 'suspended', label: 'Ditangguhkan' },
];

const actions = [
  {
    status: 'published',
    label: 'Terbitkan',
    title: 'Terbitkan Layanan',
    description: 'Layanan akan tampil di katalog publik selama mitranya berstatus disetujui.',
  },
  {
    status: 'suspended',
    label: 'Tangguhkan',
    title: 'Tangguhkan Layanan',
    description:
      'Layanan langsung hilang dari katalog dan tidak bisa dipesan sampai diterbitkan kembali. Mitra menerima notifikasi penangguhan.',
  },
  {
    status: 'draft',
    label: 'Jadikan Draf',
    title: 'Kembalikan Menjadi Draf',
    description: 'Layanan ditarik dari katalog dan dikembalikan ke mitra sebagai draf untuk diperbaiki.',
  },
];

const NOTE_MAX = 500;

export const ServicesPanel = ({ onNavigate }) => {
  const toast = useToast();
  const list = usePagedList('services', 'all');
  const [dialog, setDialog] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const openDialog = (action, service) => {
    setNote('');
    setDialog({ action, service });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!dialog || busy) return;
    setBusy(true);
    try {
      const res = await moderateService(dialog.service.id, dialog.action.status, note.trim());
      toast.success(res.message || 'Status layanan diperbarui.');
      setDialog(null);
      list.reload();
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
        empty={{
          title: 'Tidak Ada Layanan',
          description: 'Belum ada layanan dengan status yang dipilih.',
        }}
        filter={
          <FilterBar
            label="Status layanan"
            value={list.status}
            onChange={list.setStatus}
            options={statusOptions}
            total={list.total}
            loading={list.loading}
            unit="layanan"
          />
        }
      >
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-forest-dark">
              <thead className="bg-cream text-xs font-semibold text-sage-muted border-b border-hairline">
                <tr>
                  <th className="px-4 py-3">Layanan</th>
                  <th className="px-4 py-3">Mitra</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 text-right">Tarif Dasar</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Laporan</th>
                  <th className="px-4 py-3">Moderasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-pastel">
                {list.rows.map((s) => (
                  <tr key={s.id} className="hover:bg-cream/40 transition-colors align-top">
                    <td className="px-4 py-3 min-w-[200px] max-w-[280px]">
                      <a
                        href={`/jasa/${s.id}`}
                        onClick={(e) => {
                          if (!onNavigate || e.ctrlKey || e.metaKey || e.shiftKey) return;
                          e.preventDefault();
                          onNavigate(`/jasa/${s.id}`);
                        }}
                        className="font-semibold text-forest-dark hover:text-forest underline underline-offset-2 decoration-sage-pastel hover:decoration-forest"
                      >
                        {s.title}
                      </a>
                      <span className="block text-xs text-sage-muted mt-0.5">{s.category?.name || '-'}</span>
                    </td>
                    <td className="px-4 py-3 text-xs min-w-[160px]">
                      <span className="font-semibold block">{s.provider?.display_name || '-'}</span>
                      <span className="text-sage-muted">{s.provider?.base_area?.name}</span>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {serviceModeLabels[s.service_mode] || s.service_mode}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-forest tabular-nums whitespace-nowrap">
                      {formatRupiah(s.base_price)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge map={listingStatuses} value={s.listing_status} />
                    </td>
                    <td className="px-4 py-3">
                      {s.open_reports > 0 ? (
                        <Pill tone="danger">{s.open_reports} terbuka</Pill>
                      ) : (
                        <span className="text-xs text-sage-muted">Tidak ada</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5 min-w-[150px]">
                        {actions
                          .filter((a) => a.status !== s.listing_status)
                          .map((a) => (
                            <button
                              key={a.status}
                              type="button"
                              onClick={() => openDialog(a, s)}
                              className="px-2.5 py-1 text-xs font-semibold bg-cream hover:bg-sage-pastel rounded-full border border-sage-pastel transition-colors text-forest-dark whitespace-nowrap"
                            >
                              {a.label}
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </ListPanel>

      {dialog && (
        <Modal
          title={dialog.action.title}
          subtitle={`${dialog.service.title} - ${dialog.service.provider?.display_name || 'Mitra'}`}
          busy={busy}
          onClose={() => setDialog(null)}
        >
          <form onSubmit={submit} className="flex flex-col gap-3">
            <p
              className={`text-sm leading-relaxed ${
                dialog.action.status === 'suspended'
                  ? 'p-3 rounded border border-rust-red/30 bg-rust-red/10 text-forest-dark'
                  : 'text-sage-muted'
              }`}
            >
              {dialog.action.description}
            </p>
            <NoteField
              id="service-moderation-note"
              label="Catatan untuk mitra (opsional)"
              value={note}
              onChange={setNote}
              maxLength={NOTE_MAX}
              rows={3}
              placeholder="Contoh: foto layanan tidak sesuai dengan jasa yang ditawarkan."
              hint="Catatan ikut dikirim dalam notifikasi mitra dan tersimpan di log audit."
            />
            <ModalActions
              onCancel={() => setDialog(null)}
              busy={busy}
              submitLabel={dialog.action.status === 'suspended' ? 'Ya, Tangguhkan' : dialog.action.label}
            />
          </form>
        </Modal>
      )}
    </>
  );
};
