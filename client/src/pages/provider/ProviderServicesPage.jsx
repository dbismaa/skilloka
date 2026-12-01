import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { StatusPill } from '../../components/common/StatusPill';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import {
  ArrowLeftIcon,
  PlusIcon,
  StoreIcon,
  XIcon,
  TrashIcon,
  PhotoIcon,
} from '../../components/common/Icons';
import {
  getProviderServices,
  createProviderService,
  updateProviderService,
  deleteProviderService,
  uploadServiceMedia,
  deleteServiceMedia,
  validateImageFile,
} from '../../api/provider';
import { fetchCategories } from '../../api/catalog';
import { formatRupiah, serviceModeLabels } from '../../messages';

const MAX_SERVICE_PHOTOS = 6;

const LISTING_STATUS_LABELS = {
  published: 'Aktif',
  draft: 'Draf',
  suspended: 'Nonaktif',
};

export const ProviderServicesPage = ({ onNavigate }) => {
  const toast = useToast();
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [serviceMode, setServiceMode] = useState('onsite');
  const [priceType, setPriceType] = useState('starting_from');
  const [basePrice, setBasePrice] = useState('50000');
  const [estimatedDuration, setEstimatedDuration] = useState('60');

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState(null);
  const photoInputRef = useRef(null);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const resetPhotoDraft = () => {
    setPhotoFile(null);
    setPhotoCaption('');
    setPhotoError('');
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const loadData = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [svcData, catData] = await Promise.all([
        getProviderServices(),
        fetchCategories(),
      ]);
      setServices(svcData);
      setCategories(catData);
      if (catData.length > 0 && !categoryId) {
        setCategoryId(catData[0].id);
      }
    } catch (e) {
      toast.error(e.message || 'Gagal memuat data layanan kios.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingService(null);
    setTitle('');
    if (categories.length > 0) setCategoryId(categories[0].id);
    setDescription('');
    setServiceMode('onsite');
    setPriceType('starting_from');
    setBasePrice('50000');
    setEstimatedDuration('60');
    resetPhotoDraft();
    setModalOpen(true);
  };

  const openEditModal = (service) => {
    setEditingService(service);
    setTitle(service.title);
    setCategoryId(service.category_id);
    setDescription(service.description);
    setServiceMode(service.service_mode);
    setPriceType(service.price_type);
    setBasePrice(String(service.base_price));
    setEstimatedDuration(String(service.estimated_duration_minutes || 60));
    resetPhotoDraft();
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting || uploadingPhoto) return;
    setModalOpen(false);
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target.files && e.target.files[0] ? e.target.files[0] : null;
    if (!file) {
      setPhotoFile(null);
      setPhotoError('');
      return;
    }
    const problem = validateImageFile(file);
    if (problem) {
      setPhotoFile(null);
      setPhotoError(problem);
      e.target.value = '';
      return;
    }
    setPhotoError('');
    setPhotoFile(file);
  };

  const handleUploadPhoto = async () => {
    if (!editingService || uploadingPhoto) return;
    const problem = validateImageFile(photoFile);
    if (problem) {
      setPhotoError(problem);
      return;
    }
    setUploadingPhoto(true);
    try {
      const created = await uploadServiceMedia(editingService.id, photoFile, photoCaption);
      setEditingService((prev) => (prev ? { ...prev, media: [...(prev.media || []), created] } : prev));
      resetPhotoDraft();
      toast.success('Foto layanan berhasil ditambahkan.');
      loadData({ silent: true });
    } catch (err) {
      toast.error(err.message || 'Gagal mengunggah foto layanan.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async (mediaId) => {
    if (!editingService || deletingPhotoId) return;
    if (!window.confirm('Hapus foto ini dari layanan? Foto yang dihapus tidak bisa dikembalikan.')) return;
    setDeletingPhotoId(mediaId);
    try {
      await deleteServiceMedia(editingService.id, mediaId);
      setEditingService((prev) => (prev ? { ...prev, media: (prev.media || []).filter((m) => m.id !== mediaId) } : prev));
      toast.success('Foto layanan dihapus.');
      loadData({ silent: true });
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus foto layanan.');
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (description.trim().length < 20) {
      toast.error('Deskripsi layanan minimal 20 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        category_id: Number(categoryId),
        description: description.trim(),
        service_mode: serviceMode,
        price_type: priceType,
        base_price: Number(basePrice),
        estimated_duration_minutes: Number(estimatedDuration),
      };

      if (editingService) {
        await updateProviderService(editingService.id, payload);
        toast.success('Layanan berhasil diperbarui.');
        setModalOpen(false);
      } else {
        // Foto butuh id layanan, jadi form tetap terbuka dalam mode edit setelah layanan dibuat
        const created = await createProviderService(payload);
        setEditingService({ ...created, media: [] });
        resetPhotoDraft();
        toast.success('Layanan terbit di katalog. Sekarang tambahkan fotonya.');
      }

      loadData({ silent: true });
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan layanan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async (serviceId) => {
    if (!window.confirm('Apakah Anda yakin ingin menonaktifkan layanan ini dari katalog?')) {
      return;
    }

    try {
      await deleteProviderService(serviceId);
      toast.info('Layanan telah dinonaktifkan.');
      loadData({ silent: true });
    } catch (err) {
      toast.error(err.message || 'Gagal menonaktifkan layanan');
    }
  };

  const editingMedia = editingService ? editingService.media || [] : [];
  const photoLimitReached = editingMedia.length >= MAX_SERVICE_PHOTOS;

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
          <h1 className="text-2xl font-bold text-forest-dark">Kelola Layanan Kios Jasa</h1>
          <p className="text-xs text-sage-muted mt-0.5">
            Daftar keahlian, tarif awal acuan, estimasi waktu kerja, mode layanan, dan foto tiap layanan.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 text-xs"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Tambah Layanan Baru</span>
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LoadingSkeleton lines={4} />
          <LoadingSkeleton lines={4} />
        </div>
      ) : services.length === 0 ? (
        <div className="p-10 text-center card-surface flex flex-col items-center gap-3">
          <StoreIcon className="w-11 h-11 text-sage-muted/50" />
          <h3 className="text-base font-semibold text-forest-dark">Belum Ada Layanan Terdaftar</h3>
          <p className="text-xs text-sage-muted max-w-sm">
            Kios Anda belum memiliki listing layanan aktif. Tambahkan layanan pertama agar pelanggan dapat menemukan keahlian Anda di katalog lokal.
          </p>
          <Button variant="primary" size="sm" onClick={openCreateModal} className="mt-2">
            Tambah Layanan Pertama
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {services.map((svc) => (
            <div
              key={svc.id}
              className="p-5 card-interactive h-full flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  {svc.media && svc.media.length > 0 ? (
                    <img
                      src={svc.media[0].file_path}
                      alt={svc.media[0].caption || `Foto sampul ${svc.title}`}
                      loading="lazy"
                      className="w-20 h-16 object-cover rounded-lg border border-hairline bg-cream shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-16 rounded-lg border border-dashed border-hairline-strong bg-cream flex items-center justify-center shrink-0">
                      <PhotoIcon className="w-6 h-6 text-sage-muted/50" />
                    </div>
                  )}
                  <div className="text-xs text-sage-muted min-w-0">
                    <p className="font-semibold text-forest-dark tabular-nums">
                      {(svc.media || []).length}/{MAX_SERVICE_PHOTOS} foto
                    </p>
                    <p>
                      {(svc.media || []).length > 0
                        ? 'Foto pertama tampil sebagai sampul di katalog.'
                        : 'Belum ada foto. Layanan berfoto lebih mudah dipercaya pelanggan.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => openEditModal(svc)}
                      className="font-medium text-forest hover:underline mt-0.5"
                    >
                      Kelola Foto
                    </button>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-forest block">
                      {svc.category?.name || 'Jasa Umum'}
                    </span>
                    <h3 className="text-base font-semibold text-forest-dark mt-0.5 leading-snug">
                      {svc.title}
                    </h3>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                    svc.listing_status === 'published'
                      ? 'bg-leaf/10 text-leaf border border-leaf/20'
                      : 'bg-turmeric/10 text-turmeric border border-turmeric/25'
                  }`}>
                    {LISTING_STATUS_LABELS[svc.listing_status] || svc.listing_status}
                  </span>
                </div>

                <p className="text-xs text-sage-muted line-clamp-2 leading-relaxed">
                  {svc.description}
                </p>

                <div className="pt-3 border-t border-hairline grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[11px] text-sage-muted block">Mode Layanan</span>
                    <span className="font-medium text-forest-dark">
                      {serviceModeLabels[svc.service_mode] || svc.service_mode}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-sage-muted block">Estimasi Durasi</span>
                    <span className="font-medium text-forest-dark tabular-nums">
                      {svc.estimated_duration_minutes || 60} Menit
                    </span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-hairline flex items-center justify-between">
                  <span className="text-xs text-sage-muted">Tarif Mulai Dari</span>
                  <span className="text-base font-bold text-forest tabular-nums">
                    {formatRupiah(svc.base_price)}
                  </span>
                </div>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 pt-3 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate(`/jasa/${svc.id}`)}
                  className="text-xs text-sage-muted hover:text-forest-dark font-semibold"
                >
                  Lihat di Katalog
                </button>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(svc)}
                    className="text-xs px-2.5 py-1"
                  >
                    Edit
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDeactivate(svc.id)}
                    className="text-xs px-2.5 py-1"
                  >
                    Nonaktifkan
                  </Button>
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
            onClick={closeModal}
          />
          <div className="relative w-full max-w-lg bg-white border border-hairline rounded-2xl p-5 sm:p-6 shadow-floating flex flex-col gap-4 z-10 max-h-[90vh] overflow-y-auto animate-modal-in">
            <div className="flex items-start justify-between gap-3 border-b border-sage-pastel pb-3">
              <div>
                <h3 className="text-base font-bold text-forest-dark">
                  {editingService ? 'Edit Layanan Kios' : 'Tambah Layanan Jasa Baru'}
                </h3>
                <p className="text-xs text-sage-muted mt-0.5">
                  Isi spesifikasi layanan secara transparan sesuai standar keahlian Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup"
                className="p-1 rounded text-sage-muted hover:text-forest-dark"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input
                label="Judul Layanan"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Servis Mesin Cuci 1 & 2 Tabung Panggilan"
                required
              />

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-forest-dark">Kategori Layanan:</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full p-2.5 text-xs bg-cream border border-sage-pastel rounded-md font-medium text-forest-dark"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-forest-dark">Mode Layanan:</label>
                  <select
                    value={serviceMode}
                    onChange={(e) => setServiceMode(e.target.value)}
                    className="w-full p-2.5 text-xs bg-cream border border-sage-pastel rounded-md font-medium text-forest-dark"
                  >
                    <option value="onsite">Kunjungan ke Lokasi (Onsite)</option>
                    <option value="workshop">Datang ke Kios / Bengkel</option>
                    <option value="remote">Layanan Jarak Jauh (Remote)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-forest-dark">Skema Harga:</label>
                  <select
                    value={priceType}
                    onChange={(e) => setPriceType(e.target.value)}
                    className="w-full p-2.5 text-xs bg-cream border border-sage-pastel rounded-md font-medium text-forest-dark"
                  >
                    <option value="starting_from">Tarif Mulai Dari</option>
                    <option value="fixed">Tarif Tetap (Fixed)</option>
                    <option value="quote_only">Berdasarkan Pemeriksaan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Tarif Dasar / Awal (Rp)"
                  type="number"
                  min="0"
                  step="5000"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  placeholder="50000"
                  required
                />

                <Input
                  label="Estimasi Durasi (Menit)"
                  type="number"
                  min="15"
                  step="15"
                  value={estimatedDuration}
                  onChange={(e) => setEstimatedDuration(e.target.value)}
                  placeholder="60"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-forest-dark flex items-center justify-between">
                  <span>Deskripsi Lengkap Keahlian & Jasa</span>
                  <span className="text-[10px] text-sage-muted font-normal tabular-nums">
                    {description.length} karakter (min 20)
                  </span>
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan jenis kerusakan yang biasa ditangani, garansi personal, keaslian sparepart, dan syarat pelaksanaan..."
                  className="w-full p-3 text-xs bg-cream border border-sage-pastel rounded-md focus:outline-none focus:border-forest resize-none leading-relaxed"
                  required
                />
              </div>

              <div className="p-3 bg-cream rounded border border-sage-pastel text-[11px] text-sage-muted leading-relaxed">
                <b>Kepatuhan Listing SKILLOKA:</b> Biaya material/sparepart yang belum pasti wajib ditulis terpisah pada dokumen penawaran resmi (Offer Builder), tidak diperkenankan memasukkan total palsu.
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-sage-pastel">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  disabled={submitting}
                  onClick={closeModal}
                >
                  {editingService ? 'Tutup' : 'Batal'}
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  loading={submitting}
                >
                  {editingService ? 'Simpan Perubahan' : 'Terbitkan Layanan'}
                </Button>
              </div>
            </form>

            <div className="flex flex-col gap-3 border-t border-sage-pastel pt-4">
              <div>
                <h4 className="text-sm font-bold text-forest-dark">
                  Foto Layanan{editingService ? ` (${editingMedia.length}/${MAX_SERVICE_PHOTOS})` : ''}
                </h4>
                <p className="text-xs text-sage-muted mt-0.5">
                  Maksimal {MAX_SERVICE_PHOTOS} foto per layanan. Foto pertama menjadi sampul di katalog.
                </p>
              </div>

              {!editingService ? (
                <p className="p-3 bg-cream rounded border border-sage-pastel text-[11px] text-sage-muted leading-relaxed">
                  Foto bisa ditambahkan setelah layanan diterbitkan. Form ini tetap terbuka supaya Anda bisa langsung mengunggahnya.
                </p>
              ) : (
                <>
                  {editingMedia.length === 0 ? (
                    <p className="text-xs text-sage-muted italic">Layanan ini belum punya foto.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {editingMedia.map((m, idx) => (
                        <div key={m.id} className="border border-sage-pastel rounded bg-cream overflow-hidden flex flex-col">
                          <div className="relative">
                            <img
                              src={m.file_path}
                              alt={m.caption || `Foto layanan ${idx + 1}`}
                              loading="lazy"
                              className="w-full h-24 object-cover"
                            />
                            {idx === 0 && (
                              <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-forest-dark text-white text-[10px] font-bold uppercase rounded-full">
                                Sampul
                              </span>
                            )}
                          </div>
                          <div className="p-1.5 flex items-start justify-between gap-1">
                            <span className="text-[11px] text-sage-muted line-clamp-2 min-w-0 break-words">
                              {m.caption || 'Tanpa keterangan'}
                            </span>
                            <button
                              type="button"
                              disabled={deletingPhotoId !== null}
                              onClick={() => handleDeletePhoto(m.id)}
                              className="p-1.5 text-sage-muted hover:text-rust-red disabled:opacity-40 shrink-0"
                              title="Hapus foto"
                              aria-label={`Hapus foto ${idx + 1}`}
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {photoLimitReached ? (
                    <p className="p-3 bg-cream rounded border border-sage-pastel text-[11px] text-sage-muted leading-relaxed">
                      Batas {MAX_SERVICE_PHOTOS} foto sudah tercapai. Hapus salah satu foto untuk mengunggah yang baru.
                    </p>
                  ) : (
                    <div className="p-3 bg-cream rounded border border-sage-pastel flex flex-col gap-2">
                      <label htmlFor="foto-layanan" className="text-xs font-bold text-forest-dark">Tambah Foto</label>
                      <input
                        id="foto-layanan"
                        ref={photoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoFileChange}
                        className="text-xs text-sage-muted file:mr-3 file:py-2 file:px-3 file:rounded-md file:border file:border-sage-bar file:bg-white file:text-xs file:font-semibold file:text-forest-dark"
                      />
                      {photoError ? (
                        <span className="text-xs text-rust-red font-medium">{photoError}</span>
                      ) : (
                        <span className="text-[10px] text-sage-muted">JPEG, PNG, atau WEBP, maksimal 5 MB.</span>
                      )}
                      {photoPreviewUrl && (
                        <>
                          <img
                            src={photoPreviewUrl}
                            alt="Pratinjau foto layanan"
                            className="h-32 w-full object-cover rounded-md border border-sage-pastel"
                          />
                          <input
                            type="text"
                            value={photoCaption}
                            onChange={(e) => setPhotoCaption(e.target.value)}
                            maxLength={200}
                            placeholder="Keterangan foto (opsional)"
                            aria-label="Keterangan foto"
                            className="w-full p-2.5 text-xs bg-white border border-hairline-strong rounded-lg text-forest-dark focus:outline-none focus:border-forest"
                          />
                          <div className="flex justify-end">
                            <Button
                              variant="primary"
                              size="sm"
                              type="button"
                              loading={uploadingPhoto}
                              onClick={handleUploadPhoto}
                            >
                              Unggah Foto
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
