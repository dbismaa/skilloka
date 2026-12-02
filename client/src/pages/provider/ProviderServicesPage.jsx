import React, { useState, useEffect, useId } from 'react';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { ModalDialog } from '../../components/common/ModalDialog';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import {
  ArrowLeftIcon,
  PlusIcon,
  StoreIcon,
  XIcon,
} from '../../components/common/Icons';
import {
  getProviderServices,
  createProviderService,
  updateProviderService,
  deleteProviderService,
} from '../../api/provider';
import { fetchCategories } from '../../api/catalog';
import { formatRupiah, serviceModeLabels } from '../../messages';

export const ProviderServicesPage = ({ onNavigate }) => {
  const toast = useToast();
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const modalTitleId = useId();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deactivateTargetId, setDeactivateTargetId] = useState(null);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [serviceMode, setServiceMode] = useState('onsite');
  const [priceType, setPriceType] = useState('starting_from');
  const [basePrice, setBasePrice] = useState('50000');
  const [estimatedDuration, setEstimatedDuration] = useState('60');

  const loadData = async () => {
    setLoading(true);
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
      toast.error('Gagal memuat data layanan kios');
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
    setModalOpen(true);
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
      } else {
        await createProviderService(payload);
        toast.success('Layanan baru berhasil diterbitkan ke katalog!');
      }

      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan layanan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTargetId) return;
    const targetId = deactivateTargetId;
    setDeactivateTargetId(null);
    try {
      await deleteProviderService(targetId);
      toast.info('Layanan telah dinonaktifkan.');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Gagal menonaktifkan layanan');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('/mitra')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink transition-colors mb-2"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Kembali ke Kios Mitra</span>
          </button>
          <h1 className="text-2xl font-bold text-ink">Kelola Layanan Kios Jasa</h1>
          <p className="text-xs text-ink-soft mt-0.5">
            Daftar keahlian, tarif awal acuan, estimasi waktu kerja, dan mode layanan Anda.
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
        <div className="p-12 text-center bg-surface border border-hairline rounded-lg flex flex-col items-center gap-3">
          <StoreIcon className="w-12 h-12 text-ink-soft/40" />
          <h3 className="text-base font-bold text-ink">Belum Ada Layanan Terdaftar</h3>
          <p className="text-xs text-ink-soft max-w-sm">
            Kios Anda belum memiliki listing layanan aktif. Tambahkan layanan pertama agar pelanggan dapat menemukan keahlian Anda di katalog lokal.
          </p>
          <Button variant="primary" onClick={openCreateModal} className="mt-2 text-xs">
            Tambah Layanan Pertama
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {services.map((svc) => (
            <div
              key={svc.id}
              className="p-5 bg-surface border border-hairline rounded-lg flex flex-col justify-between gap-4 shadow-sm hover:border-border transition-all"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-brick block">
                      {svc.category?.name || 'Jasa Umum'}
                    </span>
                    <h3 className="text-base font-bold text-ink mt-0.5 leading-snug">
                      {svc.title}
                    </h3>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    svc.listing_status === 'published'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {svc.listing_status === 'published' ? 'Aktif' : svc.listing_status}
                  </span>
                </div>

                <p className="text-xs text-ink-soft line-clamp-2 leading-relaxed">
                  {svc.description}
                </p>

                <div className="pt-3 border-t border-hairline grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] text-ink-soft block">Mode Layanan:</span>
                    <span className="font-semibold text-ink">
                      {serviceModeLabels[svc.service_mode] || svc.service_mode}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-ink-soft block">Estimasi Durasi:</span>
                    <span className="font-semibold text-ink tabular-nums">
                      {svc.estimated_duration_minutes || 60} Menit
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-hairline flex items-center justify-between">
                  <span className="text-[10px] text-ink-soft uppercase tracking-wider">Tarif Mulai Dari</span>
                  <span className="text-base font-bold text-brick tabular-nums">
                    {formatRupiah(svc.base_price)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate(`/jasa/${svc.id}`)}
                  className="text-xs text-ink-soft hover:text-ink font-semibold"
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
                    onClick={() => setDeactivateTargetId(svc.id)}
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

      <ConfirmationModal
        isOpen={Boolean(deactivateTargetId)}
        title="Nonaktifkan Layanan?"
        message="Layanan yang dinonaktifkan tidak akan tampil di katalog publik hingga diaktifkan kembali."
        confirmLabel="Ya, Nonaktifkan"
        confirmVariant="danger"
        onConfirm={handleConfirmDeactivate}
        onCancel={() => setDeactivateTargetId(null)}
      />

      <ModalDialog
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        labelledBy={modalTitleId}
        maxWidthClass="max-w-lg"
      >
        <div className="p-6 flex flex-col gap-4 max-h-[86dvh] overflow-y-auto">
          <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
            <div>
              <h1 id={modalTitleId} className="text-base font-bold text-ink">
                {editingService ? 'Edit Layanan Kios' : 'Tambah Layanan Jasa Baru'}
              </h1>
              <p className="text-xs text-ink-soft mt-0.5">
                Isi spesifikasi layanan secara transparan sesuai standar keahlian Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Tutup dialog"
              className="p-1.5 rounded-md text-ink-soft hover:text-ink"
            >
              <XIcon className="w-5 h-5" aria-hidden="true" />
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
                <label className="text-xs font-bold text-ink">Kategori Layanan:</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full p-2.5 text-xs bg-paper border border-hairline rounded-md font-medium text-ink"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-ink">Mode Layanan:</label>
                  <select
                    value={serviceMode}
                    onChange={(e) => setServiceMode(e.target.value)}
                    className="w-full p-2.5 text-xs bg-paper border border-hairline rounded-md font-medium text-ink"
                  >
                    <option value="onsite">Kunjungan ke Lokasi (Onsite)</option>
                    <option value="workshop">Datang ke Kios / Bengkel</option>
                    <option value="remote">Layanan Jarak Jauh (Remote)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-ink">Skema Harga:</label>
                  <select
                    value={priceType}
                    onChange={(e) => setPriceType(e.target.value)}
                    className="w-full p-2.5 text-xs bg-paper border border-hairline rounded-md font-medium text-ink"
                  >
                    <option value="starting_from">Tarif Mulai Dari</option>
                    <option value="fixed">Tarif Tetap (Fixed)</option>
                    <option value="quote_only">Berdasarkan Pemeriksaan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                <label className="text-xs font-bold text-ink flex items-center justify-between">
                  <span>Deskripsi Lengkap Keahlian & Jasa</span>
                  <span className="text-[10px] text-ink-soft font-normal tabular-nums">
                    {description.length} karakter (min 20)
                  </span>
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan jenis kerusakan yang biasa ditangani, garansi personal, keaslian sparepart, dan syarat pelaksanaan..."
                  className="w-full p-3 text-xs bg-paper border border-hairline rounded-md focus:outline-none focus:border-brick resize-none leading-relaxed"
                  required
                />
              </div>

              <div className="p-3 bg-paper rounded border border-hairline text-[11px] text-ink-soft leading-relaxed">
                <b>Kepatuhan Listing SKILLOKA:</b> Biaya material/sparepart yang belum pasti wajib ditulis terpisah pada dokumen penawaran resmi (Offer Builder), tidak diperkenankan memasukkan total palsu.
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-hairline">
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
                  {editingService ? 'Simpan Perubahan' : 'Terbitkan Layanan'}
                </Button>
              </div>
            </form>
        </div>
      </ModalDialog>
    </div>
  );
};
