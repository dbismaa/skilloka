import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import {
  ArrowLeftIcon,
  PlusIcon,
  StoreIcon,
  XIcon,
  ClipboardIcon,
} from '../../components/common/Icons';
import {
  getProviderPortfolios,
  createProviderPortfolio,
  updateProviderPortfolio,
  deleteProviderPortfolio,
  getProviderServices,
  validateImageFile,
} from '../../api/provider';
import { formatDateTimeWib } from '../../messages';

export const ProviderPortfoliosPage = ({ onNavigate }) => {
  const toast = useToast();
  const [portfolios, setPortfolios] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState('');
  const [mediaError, setMediaError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!mediaFile) {
      setMediaPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(mediaFile);
    setMediaPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [mediaFile]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [portData, svcData] = await Promise.all([
        getProviderPortfolios(),
        getProviderServices(),
      ]);
      setPortfolios(portData);
      setServices(svcData);
    } catch (e) {
      toast.error(e.message || 'Gagal memuat portofolio.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingPortfolio(null);
    setTitle('');
    setDescription('');
    setServiceId('');
    setMediaFile(null);
    setMediaError('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingPortfolio(item);
    setTitle(item.title);
    setDescription(item.description || '');
    setServiceId(item.service_id ? String(item.service_id) : '');
    setMediaFile(null);
    setMediaError('');
    setModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0] ? e.target.files[0] : null;
    if (!file) {
      setMediaFile(null);
      setMediaError('');
      return;
    }
    const problem = validateImageFile(file);
    if (problem) {
      setMediaFile(null);
      setMediaError(problem);
      e.target.value = '';
      return;
    }
    setMediaError('');
    setMediaFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!editingPortfolio && !mediaFile) {
      setMediaError('Foto karya wajib diunggah.');
      if (fileInputRef.current) fileInputRef.current.focus();
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('title', title.trim());
      payload.append('description', description.trim());
      if (serviceId) payload.append('service_id', serviceId);
      payload.append('is_published', 'true');
      if (mediaFile) payload.append('file', mediaFile);

      if (editingPortfolio) {
        await updateProviderPortfolio(editingPortfolio.id, payload);
        toast.success('Portofolio berhasil diperbarui.');
      } else {
        await createProviderPortfolio(payload);
        toast.success('Karya portofolio berhasil ditambahkan.');
      }

      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan karya portofolio.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus karya portofolio ini?')) {
      return;
    }

    try {
      await deleteProviderPortfolio(id);
      toast.info('Karya portofolio telah dihapus.');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus portofolio.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sage-pastel pb-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('/mitra')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest-dark transition-colors mb-2"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Kembali ke Kios Mitra</span>
          </button>
          <h1 className="text-2xl font-bold text-forest-dark">Portofolio Karya & Bukti Hasil Jasa</h1>
          <p className="text-xs text-sage-muted mt-0.5">
            Dokumentasikan pengerjaan nyata untuk membuktikan keahlian Anda kepada calon pelanggan.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 text-xs"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Tambah Karya Baru</span>
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <LoadingSkeleton lines={4} />
          <LoadingSkeleton lines={4} />
          <LoadingSkeleton lines={4} />
        </div>
      ) : portfolios.length === 0 ? (
        <div className="p-10 text-center card-surface flex flex-col items-center gap-3">
          <ClipboardIcon className="w-11 h-11 text-sage-muted/50" />
          <h3 className="text-base font-semibold text-forest-dark">Belum Ada Karya Portofolio</h3>
          <p className="text-xs text-sage-muted max-w-sm">
            Kios Anda belum mengunggah contoh pekerjaan nyata. Unggah foto hasil kerja Anda sendiri supaya calon pelanggan bisa menilai kualitasnya.
          </p>
          <Button variant="primary" size="sm" onClick={openCreateModal} className="mt-2">
            Unggah Karya Pertama
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {portfolios.map((item) => (
            <div
              key={item.id}
              className="card-interactive h-full overflow-hidden flex flex-col justify-between"
            >
              {/^(\/|https?:\/\/)/.test(item.media_path || '') ? (
                <img
                  src={item.media_path}
                  alt={item.title}
                  loading="lazy"
                  className="h-44 w-full object-cover border-b border-hairline bg-cream"
                />
              ) : (
                <div className="p-4 bg-cream/60 border-b border-hairline h-44 flex flex-col justify-center items-center text-center gap-1">
                  <StoreIcon className="w-8 h-8 text-forest/40" />
                  <span className="text-xs text-sage-muted">Foto belum tersedia. Edit karya ini untuk mengunggah foto.</span>
                </div>
              )}

              <div className="p-4 flex flex-col gap-1.5 flex-1">
                {item.service && (
                  <span className="text-xs font-medium text-forest">
                    {item.service.title}
                  </span>
                )}
                <h3 className="text-[15px] font-semibold text-forest-dark leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-sage-muted leading-relaxed line-clamp-3">
                  {item.description || 'Tanpa deskripsi.'}
                </p>
              </div>

              <div className="mt-auto px-4 py-3 border-t border-hairline bg-cream/40 flex items-center justify-between text-xs">
                <span className="text-[11px] text-sage-muted tabular-nums">
                  {formatDateTimeWib(item.created_at)}
                </span>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="text-xs text-sage-muted hover:text-forest-dark font-medium"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="text-xs text-rust-red hover:underline font-medium"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative w-full max-w-lg bg-white border border-hairline rounded-2xl p-5 sm:p-6 shadow-floating flex flex-col gap-4 z-10 max-h-[90vh] overflow-y-auto animate-modal-in">
            <div className="flex items-start justify-between gap-3 border-b border-sage-pastel pb-3">
              <div>
                <h3 className="text-base font-bold text-forest-dark">
                  {editingPortfolio ? 'Edit Karya Portofolio' : 'Tambah Karya Portofolio'}
                </h3>
                <p className="text-xs text-sage-muted mt-0.5">
                  Tampilkan bukti nyata pengerjaan yang pernah Anda selesaikan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded text-sage-muted hover:text-forest-dark"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input
                label="Judul Pekerjaan / Karya"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Perbaikan Modul Inverter Mesin Cuci LG Front Loading"
                required
              />

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-forest-dark">Kaitkan ke Layanan (Opsional):</label>
                <select
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="w-full p-2.5 text-xs bg-cream border border-sage-pastel rounded-md font-medium text-forest-dark"
                >
                  <option value="">Portofolio Kios Umum</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="foto-karya" className="text-xs font-bold text-forest-dark">
                  {editingPortfolio ? 'Ganti Foto Karya (kosongkan bila tidak diganti)' : 'Foto Karya (wajib)'}
                </label>
                <input
                  id="foto-karya"
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required={!editingPortfolio}
                  onChange={handleFileChange}
                  className="text-xs text-sage-muted file:mr-3 file:py-2 file:px-3 file:rounded-md file:border file:border-sage-bar file:bg-cream file:text-xs file:font-semibold file:text-forest-dark hover:file:bg-sage-pastel/60"
                />
                {mediaError ? (
                  <span className="text-xs text-rust-red font-medium">{mediaError}</span>
                ) : (
                  <span className="text-[10px] text-sage-muted">
                    JPEG, PNG, atau WEBP, maksimal 5 MB. Harus foto asli hasil kerja Anda.
                  </span>
                )}
                {mediaPreviewUrl ? (
                  <img
                    src={mediaPreviewUrl}
                    alt="Pratinjau foto karya yang akan diunggah"
                    className="mt-1 h-32 w-full object-cover rounded-md border border-sage-pastel"
                  />
                ) : editingPortfolio && /^(\/|https?:\/\/)/.test(editingPortfolio.media_path || '') ? (
                  <img
                    src={editingPortfolio.media_path}
                    alt="Foto karya saat ini"
                    className="mt-1 h-32 w-full object-cover rounded-md border border-sage-pastel"
                  />
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-forest-dark flex items-center justify-between">
                  <span>Deskripsi Pengerjaan</span>
                  <span className="text-[10px] text-sage-muted font-normal tabular-nums">
                    {description.length}/1000
                  </span>
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={1000}
                  placeholder="Ceritakan kendala awal kerusakan pada barang pelanggan, komponen yang diperbaiki, dan hasil akhir setelah uji fungsi..."
                  className="w-full p-3 text-xs bg-cream border border-sage-pastel rounded-md focus:outline-none focus:border-forest resize-none leading-relaxed"
                />
              </div>

              <div className="p-3 bg-cream rounded border border-sage-pastel text-[11px] text-sage-muted leading-relaxed">
                <b>Hak Cipta Karya:</b> Hanya unggah foto karya hasil kerja Anda sendiri yang telah diizinkan oleh pemilik barang untuk ditampilkan ke publik.
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-sage-pastel">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  loading={submitting}
                >
                  {editingPortfolio ? 'Simpan Perubahan' : 'Terbitkan Karya'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
