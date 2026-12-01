import React, { useState } from 'react';
import { Button } from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeWib, formatRupiah } from '../../messages';
import { resolveDispute } from '../../api/admin';
import {
  FilterBar,
  ListPanel,
  Modal,
  ModalActions,
  NoteField,
  PhotoThumb,
  RadioCards,
  StatusBadge,
  usePagedList,
  usePhotoPreview,
} from './adminShared';
import { bookingStatuses } from './BookingsPanel';

const disputeCategories = {
  poor_quality: 'Kualitas Buruk / Tidak Sesuai',
  technician_absent: 'Teknisi Tidak Hadir',
  extra_charge_dispute: 'Sengketa Biaya Tambahan',
  additional_damage: 'Kerusakan Baru Pada Barang',
  other: 'Masalah Lainnya',
};

const disputeStatuses = {
  open: { label: 'Menunggu Mediasi', tone: 'danger' },
  in_review: { label: 'Sedang Dimediasi', tone: 'warning' },
  resolved: { label: 'Diselesaikan', tone: 'success' },
  rejected: { label: 'Komplain Ditolak', tone: 'neutral' },
};

const statusOptions = [
  { value: 'all', label: 'Semua sengketa' },
  { value: 'open', label: 'Menunggu mediasi' },
  { value: 'in_review', label: 'Sedang dimediasi' },
  { value: 'resolved', label: 'Diselesaikan' },
  { value: 'rejected', label: 'Komplain ditolak' },
];

const verdictOptions = [
  {
    value: 'resolved',
    label: 'Komplain diterima',
    description: 'Klaim pelanggan berdasar; sengketa diselesaikan sesuai catatan putusan.',
  },
  {
    value: 'rejected',
    label: 'Komplain ditolak',
    description: 'Klaim pelanggan tidak berdasar.',
  },
];

const bookingOutcomeOptions = [
  {
    value: 'completed',
    label: 'Pesanan dinyatakan selesai',
    description: 'Pekerjaan dianggap tuntas dan pesanan ditutup.',
  },
  {
    value: 'cancelled',
    label: 'Pesanan dibatalkan',
    description: 'Pesanan dihentikan; catatan putusan menjadi alasan pembatalan.',
  },
  {
    value: 'in_progress',
    label: 'Mitra wajib melanjutkan / memperbaiki',
    description: 'Pesanan kembali ke tahap pengerjaan sampai hasilnya disetujui pelanggan.',
  },
];

const mediaRoles = {
  before: 'Sebelum',
  progress: 'Proses',
  after: 'Sesudah',
  evidence: 'Bukti',
  change_request: 'Biaya Tambahan',
};

const NOTE_MIN = 10;
const NOTE_MAX = 2000;

const isUndecided = (d) => ['open', 'in_review'].includes(d.dispute_status);

const MediaGroup = ({ title, emptyText, items, onOpen }) => (
  <div className="p-3 bg-cream rounded border border-sage-pastel flex flex-col gap-2">
    <span className="font-bold text-xs text-forest-dark">
      {title} ({items.length} foto)
    </span>
    {items.length === 0 ? (
      <p className="text-xs text-sage-muted">{emptyText}</p>
    ) : (
      <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {items.map((m) => (
          <li key={m.id} className="flex flex-col gap-1 min-w-0">
            <PhotoThumb
              url={m.file_url}
              label={m.caption || title}
              className="w-full aspect-square"
              onOpen={() => onOpen(m)}
            />
            {m.media_role && (
              <span className="text-[10px] font-bold uppercase text-forest">
                {mediaRoles[m.media_role] || m.media_role}
              </span>
            )}
            {m.caption && <span className="text-[10px] text-sage-muted truncate">{m.caption}</span>}
          </li>
        ))}
      </ul>
    )}
  </div>
);

export const DisputesPanel = ({ onNavigate, onChanged }) => {
  const toast = useToast();
  const list = usePagedList('disputes', 'all');
  const [openPhoto, photoModal] = usePhotoPreview();
  const [selected, setSelected] = useState(null);
  const [verdict, setVerdict] = useState('');
  const [bookingOutcome, setBookingOutcome] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const openDialog = (dispute) => {
    setVerdict('');
    setBookingOutcome('');
    setNote('');
    setSelected(dispute);
  };

  const noteValid = note.trim().length >= NOTE_MIN;

  const submit = async (e) => {
    e.preventDefault();
    if (!selected || busy) return;
    if (!verdict) {
      toast.error('Pilih keputusan sengketa terlebih dahulu.');
      return;
    }
    if (!bookingOutcome) {
      toast.error('Tentukan kelanjutan pesanan: selesai, dibatalkan, atau dilanjutkan.');
      return;
    }
    if (!noteValid) {
      toast.error(`Catatan putusan minimal ${NOTE_MIN} karakter.`);
      return;
    }
    setBusy(true);
    try {
      await resolveDispute(selected.id, {
        status: verdict,
        resolution_note: note.trim(),
        booking_resolution_status: bookingOutcome,
      });
      toast.success('Putusan sengketa diterbitkan. Pelanggan dan mitra sudah diberi tahu.');
      setSelected(null);
      list.reload();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const bookingLabel = (d) => d.booking?.booking_code || `#${d.booking_id}`;

  return (
    <>
      <ListPanel
        list={list}
        empty={
          list.status === 'all'
            ? {
                title: 'Tidak Ada Sengketa',
                description: 'Belum ada komplain pelanggan yang membutuhkan mediasi admin.',
              }
            : { title: 'Tidak Ada Sengketa', description: 'Belum ada sengketa dengan status yang dipilih.' }
        }
        filter={
          <FilterBar
            label="Status sengketa"
            value={list.status}
            onChange={list.setStatus}
            options={statusOptions}
            total={list.total}
            loading={list.loading}
            unit="sengketa"
          />
        }
      >
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-forest-dark">
              <thead className="bg-cream text-xs font-semibold text-sage-muted border-b border-hairline">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Pesanan</th>
                  <th className="px-4 py-3">Pelapor (Pelanggan)</th>
                  <th className="px-4 py-3">Kategori Komplain</th>
                  <th className="px-4 py-3">Kronologi Masalah</th>
                  <th className="px-4 py-3">Dibuka</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-center">Aksi Mediasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-pastel">
                {list.rows.map((d) => (
                  <tr key={d.id} className="hover:bg-cream/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-xs tabular-nums text-forest-dark">#{d.id}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-forest-dark font-semibold whitespace-nowrap">
                      {bookingLabel(d)}
                    </td>
                    <td className="px-4 py-3 text-xs min-w-[130px]">
                      <span className="font-semibold block">{d.opener?.full_name}</span>
                      <span className="text-sage-muted">{d.opener?.phone}</span>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-forest min-w-[150px]">
                      {disputeCategories[d.dispute_category] || d.dispute_category}
                    </td>
                    <td className="px-4 py-3 text-xs text-sage-muted min-w-[180px] max-w-xs">
                      <span className="line-clamp-2">{d.description}</span>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{formatDateTimeWib(d.opened_at)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge map={disputeStatuses} value={d.dispute_status} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => openDialog(d)}
                        className={
                          isUndecided(d)
                            ? 'px-2.5 py-1 text-xs font-semibold bg-forest text-white hover:bg-forest/90 rounded transition-colors whitespace-nowrap'
                            : 'px-2.5 py-1 text-xs font-semibold bg-cream hover:bg-sage-pastel rounded border border-sage-pastel transition-colors text-forest-dark whitespace-nowrap'
                        }
                      >
                        {isUndecided(d) ? 'Beri Putusan' : 'Lihat Putusan'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </ListPanel>

      {selected && (
        <Modal
          title={`${isUndecided(selected) ? 'Putusan Mediasi' : 'Rincian'} Sengketa #${selected.id}`}
          subtitle={`Pelapor: ${selected.opener?.full_name || '-'} - Pesanan ${bookingLabel(selected)}`}
          busy={busy}
          maxWidth="max-w-2xl"
          onClose={() => setSelected(null)}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <StatusBadge map={disputeStatuses} value={selected.dispute_status} />
            <span className="font-semibold text-forest">
              {disputeCategories[selected.dispute_category] || selected.dispute_category}
            </span>
          </div>

          {selected.booking && (
            <dl className="text-xs text-sage-muted grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
              <div>
                <dt className="inline">Layanan: </dt>
                <dd className="inline font-semibold text-forest-dark">
                  {selected.booking.service_title_snapshot || selected.booking.service?.title || '-'}
                </dd>
              </div>
              <div>
                <dt className="inline">Mitra: </dt>
                <dd className="inline font-semibold text-forest-dark">
                  {selected.booking.provider_name_snapshot || selected.booking.provider?.display_name || '-'}
                </dd>
              </div>
              <div>
                <dt className="inline">Nilai pesanan: </dt>
                <dd className="inline font-semibold text-forest-dark tabular-nums">
                  {formatRupiah(selected.booking.current_amount ?? selected.booking.agreed_amount)}
                </dd>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <dt>Status pesanan:</dt>
                <dd>
                  <StatusBadge map={bookingStatuses} value={selected.booking.booking_status} />
                </dd>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate(`/pesanan/${selected.booking_id}`)}
                  className="font-semibold text-forest underline underline-offset-2"
                >
                  Buka halaman SPK
                </button>
              </div>
            </dl>
          )}

          <div className="p-3 bg-cream rounded border border-sage-pastel text-xs">
            <span className="font-bold text-forest-dark block mb-1">Kronologi dari pelanggan</span>
            <p className="text-sage-muted leading-relaxed whitespace-pre-line break-words">
              {selected.description || '-'}
            </p>
          </div>

          <MediaGroup
            title="Bukti dari pelanggan"
            emptyText="Pelanggan tidak melampirkan foto bukti."
            items={selected.media || []}
            onOpen={(m) =>
              openPhoto({
                url: m.file_url,
                roleText: 'Bukti Komplain Pelanggan',
                title: `Sengketa #${selected.id}`,
                caption: m.caption || undefined,
              })
            }
          />

          <MediaGroup
            title="Bukti pengerjaan dari mitra"
            emptyText="Mitra belum mengunggah foto pengerjaan untuk pesanan ini."
            items={selected.booking?.media || []}
            onOpen={(m) =>
              openPhoto({
                url: m.file_url,
                roleText: `Bukti Pengerjaan Mitra${m.media_role ? ` - ${mediaRoles[m.media_role] || m.media_role}` : ''}`,
                title: `Pesanan ${bookingLabel(selected)}`,
                caption: m.caption || undefined,
              })
            }
          />

          {isUndecided(selected) ? (
            <form onSubmit={submit} className="flex flex-col gap-4">
              <RadioCards
                legend="Keputusan administrator"
                name="dispute-verdict"
                value={verdict}
                onChange={setVerdict}
                options={verdictOptions}
              />
              <RadioCards
                legend="Kelanjutan pesanan (wajib)"
                name="dispute-booking-outcome"
                value={bookingOutcome}
                onChange={setBookingOutcome}
                options={bookingOutcomeOptions}
              />
              <NoteField
                id="dispute-resolution-note"
                label={`Catatan putusan resmi (wajib, minimal ${NOTE_MIN} karakter)`}
                value={note}
                onChange={setNote}
                minLength={NOTE_MIN}
                maxLength={NOTE_MAX}
                required
                placeholder="Instruksi mediasi: kompensasi, arahan pengerjaan ulang, atau alasan penolakan komplain."
                hint="Catatan ini dikirim ke pelanggan dan mitra. Putusan tidak dapat diubah setelah diterbitkan."
              />
              <ModalActions
                onCancel={() => setSelected(null)}
                busy={busy}
                submitLabel="Terbitkan Putusan"
                submitDisabled={!verdict || !bookingOutcome || !noteValid}
              />
            </form>
          ) : (
            <>
              <div className="p-3 rounded border border-sage-pastel text-xs">
                <span className="font-bold text-forest-dark block mb-1">Catatan putusan</span>
                <p className="text-sage-muted leading-relaxed whitespace-pre-line break-words">
                  {selected.resolution_note || '-'}
                </p>
                <span className="block text-sage-muted mt-1.5">
                  {selected.admin?.full_name ? `Diputus oleh ${selected.admin.full_name}, ` : 'Diputus '}
                  {formatDateTimeWib(selected.resolved_at)}
                </span>
              </div>
              <div className="flex justify-end pt-3 border-t border-sage-pastel">
                <Button variant="secondary" size="sm" onClick={() => setSelected(null)}>
                  Tutup
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}

      {photoModal}
    </>
  );
};
