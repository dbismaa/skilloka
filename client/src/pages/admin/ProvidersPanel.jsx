import React, { useState } from 'react';
import { Button } from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeWib } from '../../messages';
import { approveProvider, rejectProvider } from '../../api/admin';
import {
  FilterBar,
  ListPanel,
  Modal,
  ModalActions,
  NoteField,
  PhotoThumb,
  StatusBadge,
  usePagedList,
  usePhotoPreview,
} from './adminShared';

const onboardingStatuses = {
  pending: { label: 'Menunggu Verifikasi', tone: 'warning' },
  submitted: { label: 'Menunggu Verifikasi', tone: 'warning' },
  approved: { label: 'Disetujui', tone: 'success' },
  rejected: { label: 'Ditolak', tone: 'danger' },
  draft: { label: 'Draf', tone: 'neutral' },
};

const statusOptions = [
  { value: 'pending', label: 'Menunggu verifikasi' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'draft', label: 'Draf (belum mengajukan)' },
  { value: 'all', label: 'Semua mitra' },
];

const verificationTypes = {
  identity: 'Identitas',
  skill: 'Keahlian',
  workshop: 'Kios / Bengkel',
};

const verificationStatuses = {
  pending: { label: 'Menunggu', tone: 'warning' },
  approved: { label: 'Lolos', tone: 'success' },
  rejected: { label: 'Ditolak', tone: 'danger' },
};

const emptyCopy = {
  pending: {
    title: 'Antrean Verifikasi Kosong',
    description: 'Tidak ada pengajuan mitra yang menunggu pemeriksaan saat ini.',
  },
  default: {
    title: 'Tidak Ada Mitra',
    description: 'Belum ada mitra dengan status yang dipilih.',
  },
};

const REASON_MAX = 500;

export const ProvidersPanel = ({ onChanged }) => {
  const toast = useToast();
  const list = usePagedList('providers', 'pending');
  const [openPhoto, photoModal] = usePhotoPreview();
  const [dialog, setDialog] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const openDialog = (type, provider) => {
    setReason('');
    setDialog({ type, provider });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!dialog || busy) return;
    const { type, provider } = dialog;
    if (type === 'reject' && reason.trim() === '') {
      toast.error('Alasan penolakan wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const res =
        type === 'approve'
          ? await approveProvider(provider.user_id)
          : await rejectProvider(provider.user_id, reason.trim());
      toast.success(res.message || (type === 'approve' ? 'Mitra disetujui.' : 'Pengajuan mitra ditolak.'));
      setDialog(null);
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
        empty={emptyCopy[list.status] || emptyCopy.default}
        filter={
          <FilterBar
            label="Status mitra"
            value={list.status}
            onChange={list.setStatus}
            options={statusOptions}
            total={list.total}
            loading={list.loading}
            unit="mitra"
          />
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {list.rows.map((p) => {
            const documents = p.verifications || [];
            const areas = (p.service_areas || []).map((a) => a.name).join(', ');
            const canApprove = ['pending', 'submitted', 'rejected'].includes(p.onboarding_status);
            const canReject = ['pending', 'submitted'].includes(p.onboarding_status);

            return (
              <div
                key={p.user_id}
                className="card-surface h-full p-5 flex flex-col gap-4 min-w-0"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-base font-semibold text-forest-dark break-words min-w-0">{p.display_name}</h3>
                    <StatusBadge map={onboardingStatuses} value={p.onboarding_status} />
                  </div>
                  <p className="text-xs text-sage-muted line-clamp-3 leading-relaxed">{p.bio || 'Tidak ada deskripsi singkat.'}</p>
                </div>

                <dl className="text-xs text-sage-muted flex flex-col gap-1">
                  <div>
                    <dt className="inline">Pemilik: </dt>
                    <dd className="inline">
                      <strong className="text-forest-dark">{p.user?.full_name || '-'}</strong>
                      {p.user?.phone ? ` (${p.user.phone})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Pangkalan: </dt>
                    <dd className="inline font-semibold text-forest-dark">{p.base_area?.name || '-'}</dd>
                  </div>
                  <div>
                    <dt className="inline">Wilayah layanan: </dt>
                    <dd className="inline font-semibold text-forest-dark">{areas || '-'}</dd>
                  </div>
                  <div>
                    <dt className="inline">Pengalaman: </dt>
                    <dd className="inline font-semibold text-forest-dark">{p.experience_years || 0} tahun</dd>
                  </div>
                  {p.workshop_address && (
                    <div>
                      <dt className="inline">Alamat kios: </dt>
                      <dd className="inline font-semibold text-forest-dark">{p.workshop_address}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="inline">Diajukan: </dt>
                    <dd className="inline font-semibold text-forest-dark">{formatDateTimeWib(p.submitted_at)}</dd>
                  </div>
                </dl>

                {p.onboarding_status === 'rejected' && p.rejection_reason && (
                  <div className="p-3 rounded border border-rust-red/30 bg-rust-red/10 text-xs">
                    <span className="font-bold text-rust-red block mb-0.5">Alasan penolakan</span>
                    <p className="text-forest-dark break-words">{p.rejection_reason}</p>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-forest-dark">Dokumen Verifikasi ({documents.length})</span>
                  {documents.length === 0 ? (
                    <p className="text-xs text-sage-muted">Mitra belum mengunggah dokumen verifikasi.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-3">
                      {documents.map((v) => {
                        const typeLabel = verificationTypes[v.verification_type] || v.verification_type;
                        return (
                          <li key={v.id} className="flex flex-col gap-1 w-20">
                            <PhotoThumb
                              url={v.file_url}
                              label={`dokumen ${typeLabel}`}
                              onOpen={() =>
                                openPhoto({
                                  url: v.file_url,
                                  roleText: 'Dokumen Verifikasi Mitra',
                                  title: `${typeLabel} - ${p.display_name}`,
                                  caption: v.reviewer_notes || undefined,
                                })
                              }
                            />
                            <span className="text-[11px] font-semibold text-forest-dark leading-tight">{typeLabel}</span>
                            <StatusBadge map={verificationStatuses} value={v.verification_status} />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {(canApprove || canReject) && (
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-sage-pastel mt-auto">
                    {canApprove && (
                      <Button variant="primary" size="sm" onClick={() => openDialog('approve', p)}>
                        Setujui
                      </Button>
                    )}
                    {canReject && (
                      <Button variant="secondary" size="sm" onClick={() => openDialog('reject', p)}>
                        Tolak Pengajuan
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ListPanel>

      {dialog && (
        <Modal
          title={dialog.type === 'approve' ? 'Setujui Mitra' : 'Tolak Pengajuan Mitra'}
          subtitle={dialog.provider.display_name}
          busy={busy}
          onClose={() => setDialog(null)}
        >
          <form onSubmit={submit} className="flex flex-col gap-3">
            {dialog.type === 'approve' ? (
              <p className="text-sm text-sage-muted leading-relaxed">
                Mitra akan aktif, dokumen yang menunggu dinyatakan lolos, dan layanan yang sudah diterbitkan
                langsung tampil di katalog. Pastikan dokumen verifikasi sudah Anda periksa.
              </p>
            ) : (
              <NoteField
                id="provider-reject-reason"
                label="Alasan penolakan (wajib)"
                value={reason}
                onChange={setReason}
                maxLength={REASON_MAX}
                required
                placeholder="Contoh: foto KTP buram, mohon unggah ulang dengan pencahayaan yang cukup."
                hint="Alasan ini dikirim ke mitra agar pengajuan bisa diperbaiki."
              />
            )}
            <ModalActions
              onCancel={() => setDialog(null)}
              busy={busy}
              submitLabel={dialog.type === 'approve' ? 'Setujui Mitra' : 'Tolak Pengajuan'}
              submitDisabled={dialog.type === 'reject' && reason.trim() === ''}
            />
          </form>
        </Modal>
      )}

      {photoModal}
    </>
  );
};
