import React, { useState, useEffect } from 'react';
import { OsmMapPicker } from '../../components/map/OsmMapPicker';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { AlertModal } from '../../components/common/AlertModal';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  MapPinIcon,
  PlusIcon,
  TrashIcon,
  CheckIcon,
  ShieldCheckIcon,
  ArrowLeftIcon,
} from '../../components/common/Icons';
import { fetchUserAddresses, createUserAddress, updateUserAddress, setDefaultAddress, deleteUserAddress } from '../../api/buyer';
import { fetchAreas } from '../../api/catalog';
import { messages } from '../../messages';

export const AddressBookPage = ({ onNavigate }) => {
  const toast = useToast();
  const { user } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState(null); // id alamat yang sedang diubah (null = menambah baru)
  const [busyId, setBusyId] = useState(null);
  const [label, setLabel] = useState('Rumah');
  const [areaId, setAreaId] = useState('1');
  const [fullAddress, setFullAddress] = useState('');
  const [accessNotes, setAccessNotes] = useState('');
  const [latitude, setLatitude] = useState(-6.5971);
  const [longitude, setLongitude] = useState(106.806);
  const [saving, setSaving] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [addressToDelete, setAddressToDelete] = useState(null);
  const [alertModal, setAlertModal] = useState({ isOpen: false, title: '', message: '' });

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const [addrData, areaData] = await Promise.all([
          fetchUserAddresses(),
          fetchAreas(),
        ]);
        if (isMounted) {
          setAddresses(addrData);
          setAreas(areaData);
          if (areaData.length > 0) {
            setAreaId(String(areaData[0].id));
          }
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setLoading(false);
          toast.error(err.message || 'Gagal memuat buku alamat.');
        }
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const closeForm = () => {
    setShowAddForm(false);
    setEditingId(null);
    setLabel('Rumah');
    setFullAddress('');
    setAccessNotes('');
  };

  const openAddForm = () => {
    closeForm();
    setShowAddForm(true);
  };

  const openEditForm = (addr) => {
    setEditingId(addr.id);
    setLabel(addr.label);
    setAreaId(String(addr.area_id));
    setFullAddress(addr.full_address || '');
    setAccessNotes(addr.access_notes || '');
    setLatitude(Number(addr.latitude));
    setLongitude(Number(addr.longitude));
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSetDefault = async (addr) => {
    setBusyId(addr.id);
    try {
      await setDefaultAddress(addr.id);
      // Alamat utama selalu satu: tandai yang dipilih dan taruh di urutan pertama
      setAddresses((prev) =>
        prev.map((a) => ({ ...a, is_default: a.id === addr.id })).sort((a, b) => Number(b.is_default) - Number(a.is_default))
      );
      toast.success(`"${addr.label}" dijadikan alamat utama.`);
    } catch (err) {
      toast.error(err.message || 'Gagal mengubah alamat utama.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLocationPicked = (loc) => {
    setLatitude(loc.latitude);
    setLongitude(loc.longitude);
    if (loc.addressText) {
      setFullAddress(loc.addressText);
    }
    if (loc.matchedAreaId) {
      setAreaId(String(loc.matchedAreaId));
    }
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    if (!fullAddress.trim()) {
      setAlertModal({
        isOpen: true,
        title: 'Alamat Belum Lengkap',
        message: 'Tuliskan alamat lengkap atau nama jalan tempat tinggal Anda.',
      });
      return;
    }
    if (!accessNotes.trim()) {
      setAlertModal({
        isOpen: true,
        title: 'Patokan Lokasi Wajib',
        message: 'Patokan lokasi (access notes) wajib diisi untuk panduan teknisi panggilan agar tidak salah rumah.',
      });
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const updated = await updateUserAddress(editingId, {
          label,
          area_id: Number(areaId),
          full_address: fullAddress,
          access_notes: accessNotes,
          latitude,
          longitude,
        });
        setAddresses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        closeForm();
        toast.success('Perubahan alamat disimpan.');
        return;
      }
      const created = await createUserAddress({
        label,
        // Penerima default = pemilik akun yang sedang login
        recipient_name: user?.full_name,
        recipient_phone: user?.phone,
        area_id: areaId,
        full_address: fullAddress,
        access_notes: accessNotes,
        latitude,
        longitude,
        // Alamat pertama otomatis menjadi alamat utama
        is_default: addresses.length === 0,
      });

      setAddresses((prev) => [...prev, created]);
      closeForm();
      toast.success('Alamat baru berhasil disimpan.');
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan alamat.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!addressToDelete) return;
    setDeleteModalOpen(false);
    try {
      await deleteUserAddress(addressToDelete.id);
      setAddresses((prev) => prev.filter((a) => a.id !== addressToDelete.id));
      setAddressToDelete(null);
      toast.success('Alamat berhasil dihapus dari daftar.');
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus alamat.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('/akun')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest-dark transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Akun</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-forest">Buku Alamat Pelanggan</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em]">
            Kelola Alamat & Titik Lokasi
          </h1>
          <p className="text-xs sm:text-sm text-sage-muted">
            Titik koordinat akurat memudahkan teknisi panggilan menemukan rumah Anda tanpa tersesat.
          </p>
        </div>

        {!showAddForm && (
          <Button
            variant="primary"
            size="md"
            onClick={openAddForm}
            className="self-start sm:self-auto"
          >
            <span>+ Tambah Alamat Baru</span>
          </Button>
        )}
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSaveAddress}
          className="p-5 card-surface flex flex-col gap-5 animate-fade-in-up"
        >
          <div className="flex items-center justify-between pb-3 border-b border-hairline">
            <div className="flex items-center gap-2">
              <MapPinIcon className="w-5 h-5 text-forest" />
              <h2 className="text-base font-semibold text-forest-dark">{editingId ? 'Ubah Alamat' : 'Tambah Alamat Baru'}</h2>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="text-xs text-sage-muted hover:text-forest-dark font-medium"
            >
              Tutup Form
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-forest-dark">Tentukan Titik Rumah di Peta OpenStreetMap</label>
            <OsmMapPicker
              key={editingId || 'new'}
              initialLat={latitude}
              initialLon={longitude}
              onLocationChange={handleLocationPicked}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-forest-dark">Label Alamat (misal: Rumah, Kantor)</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                className="w-full min-h-[42px] px-3.5 py-2 text-sm text-forest-dark bg-cream/60 border border-hairline-strong rounded-lg focus:border-forest"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-forest-dark">Kecamatan (Sumber Kebenaran Wilayah)</label>
              <select
                value={areaId}
                onChange={(e) => setAreaId(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 text-sm text-forest-dark bg-cream/60 border border-hairline-strong rounded-lg focus:border-forest"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-forest-dark">
              <span>Alamat Lengkap (Nama Jalan, No. Rumah, RT/RW, Kelurahan)</span>
              <span className="text-rust-red ml-1">*</span>
            </label>
            <textarea
              rows={2}
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              required
              placeholder="Contoh: Jl. Pajajaran No. 24, RT 02 / RW 05..."
              className="w-full px-3.5 py-2.5 text-sm text-forest-dark bg-cream/60 border border-hairline-strong rounded-lg focus:border-forest"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-forest-dark">
              <span>Patokan Lokasi Khusus (Wajib untuk Layanan Panggilan)</span>
              <span className="text-rust-red ml-1">*</span>
            </label>
            <input
              type="text"
              value={accessNotes}
              onChange={(e) => setAccessNotes(e.target.value)}
              required
              placeholder="Contoh: Pagar besi hitam, seberang warung kelontong Bu Siti, rumah cat putih..."
              className="w-full min-h-[42px] px-3.5 py-2 text-sm text-forest-dark bg-cream/60 border border-hairline-strong rounded-lg focus:border-forest"
            />
            <span className="text-xs text-sage-muted">
              Patokan ini sangat penting bagi teknisi panggilan agar tidak salah rumah saat tiba di lokasi.
            </span>
          </div>

          <div className="p-3 bg-cream rounded-lg border border-hairline text-xs text-sage-muted flex items-start gap-2">
            <ShieldCheckIcon className="w-4 h-4 text-leaf shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Alamat, titik peta, dan patokan Anda tidak tampil di katalog. Mitra baru melihatnya setelah Anda menyetujui penawaran dan pesanan terbit.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline">
            <Button variant="secondary" size="md" onClick={closeForm} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="md" loading={saving}>
              {editingId ? 'Simpan Perubahan' : 'Simpan Alamat'}
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-forest-dark">Daftar Alamat Tersimpan</h2>

        {loading ? (
          <div className="p-6 text-center text-xs text-sage-muted">Memuat daftar alamat...</div>
        ) : addresses.length > 0 ? (
          <div className="flex flex-col gap-3">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className={`p-4 sm:p-5 rounded-xl border shadow-card transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  addr.is_default
                    ? 'bg-sage-pastel/35 border-forest/30'
                    : 'bg-white border-hairline hover:border-hairline-strong'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                    addr.is_default
                      ? 'bg-forest/10 border-forest/20 text-forest'
                      : 'bg-cream border-hairline text-sage-muted'
                  }`}>
                    <MapPinIcon className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-forest-dark">{addr.label}</span>
                      <span className="text-xs px-2 py-0.5 rounded-md bg-white/80 text-forest-dark font-medium border border-hairline">
                        {addr.area_name}
                      </span>
                      {addr.is_default && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-forest/10 text-forest font-medium">
                          Utama
                        </span>
                      )}
                    </div>
                    <span className="text-sm text-forest-dark/90">{addr.full_address}</span>
                    {addr.access_notes && (
                      <span className="text-xs text-sage-muted">Patokan: <span className="font-medium text-forest-dark">{addr.access_notes}</span></span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1 self-end sm:self-auto shrink-0">
                  {!addr.is_default && (
                    <Button variant="subtle" size="sm" loading={busyId === addr.id} onClick={() => handleSetDefault(addr)}>
                      Jadikan Utama
                    </Button>
                  )}
                  <Button variant="subtle" size="sm" onClick={() => openEditForm(addr)}>
                    Ubah
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    className="hover:text-rust-red"
                    onClick={() => {
                      setAddressToDelete(addr);
                      setDeleteModalOpen(true);
                    }}
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 card-surface text-center flex flex-col items-center gap-3">
            <p className="text-xs text-sage-muted">Belum ada alamat tersimpan.</p>
            <Button variant="primary" size="sm" onClick={openAddForm}>
              + Tambah Alamat Sekarang
            </Button>
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={deleteModalOpen}
        title="Hapus Alamat"
        message={`Apakah Anda yakin ingin menghapus alamat "${addressToDelete?.label}"? Alamat yang sedang terikat pesanan aktif tidak dapat dihapus.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        confirmVariant="secondary"
        onConfirm={handleDeleteConfirm}
        onCancel={() => {
          setDeleteModalOpen(false);
          setAddressToDelete(null);
        }}
      />

      <AlertModal
        isOpen={alertModal.isOpen}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() => setAlertModal({ isOpen: false, title: '', message: '' })}
      />
    </div>
  );
};
