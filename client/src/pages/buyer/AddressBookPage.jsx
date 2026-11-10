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
import { fetchUserAddresses, createUserAddress, deleteUserAddress } from '../../api/buyer';
import { fetchAreas } from '../../api/catalog';
import { messages } from '../../messages';

export const AddressBookPage = ({ onNavigate }) => {
  const toast = useToast();
  const { user } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showAddForm, setShowAddForm] = useState(false);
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
      });

      setAddresses((prev) => [...prev, created]);
      setShowAddForm(false);
      setLabel('Rumah');
      setFullAddress('');
      setAccessNotes('');
      toast.success('Alamat baru dengan titik koordinat peta berhasil disimpan!');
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
          onClick={() => onNavigate && onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-brick">
              BUKU ALAMAT PELANGGAN
            </span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500 text-ink">
              DEMO
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
            Kelola Alamat & Titik Lokasi
          </h1>
          <p className="text-xs text-ink-soft">
            Titik koordinat akurat memudahkan teknisi panggilan menemukan rumah Anda tanpa tersesat.
          </p>
        </div>

        {!showAddForm && (
          <Button
            variant="primary"
            size="md"
            onClick={() => setShowAddForm(true)}
            className="self-start sm:self-auto"
          >
            <span>+ Tambah Alamat Baru</span>
          </Button>
        )}
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSaveAddress}
          className="p-5 sm:p-6 bg-surface border-2 border-brick/40 rounded-md flex flex-col gap-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-hairline">
            <div className="flex items-center gap-2">
              <MapPinIcon className="w-5 h-5 text-brick" />
              <h2 className="text-base font-bold text-ink">Tambah Alamat Baru dengan Pin Peta</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-ink-soft hover:text-ink font-semibold"
            >
              Tutup Form
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Tentukan Titik Rumah di Peta OpenStreetMap</label>
            <OsmMapPicker
              initialLat={latitude}
              initialLon={longitude}
              onLocationChange={handleLocationPicked}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Label Alamat (misal: Rumah, Kantor)</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm text-ink bg-paper/60 border border-border rounded-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Kecamatan (Sumber Kebenaran Wilayah)</label>
              <select
                value={areaId}
                onChange={(e) => setAreaId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm text-ink bg-paper/60 border border-border rounded-md"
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
            <label className="text-xs font-bold text-ink">
              <span>Alamat Lengkap (Nama Jalan, No. Rumah, RT/RW, Kelurahan)</span>
              <span className="text-rust-red ml-1">*</span>
            </label>
            <textarea
              rows={2}
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              required
              placeholder="Contoh: Jl. Pajajaran No. 24, RT 02 / RW 05..."
              className="w-full px-3.5 py-2.5 text-sm text-ink bg-paper/60 border border-border rounded-md"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">
              <span>Patokan Lokasi Khusus (Wajib untuk Layanan Panggilan)</span>
              <span className="text-rust-red ml-1">*</span>
            </label>
            <input
              type="text"
              value={accessNotes}
              onChange={(e) => setAccessNotes(e.target.value)}
              required
              placeholder="Contoh: Pagar besi hitam, seberang warung kelontong Bu Siti, rumah cat putih..."
              className="w-full min-h-[44px] px-3.5 py-2 text-sm text-ink bg-paper/60 border border-border rounded-md"
            />
            <span className="text-xs text-ink-soft">
              Patokan ini sangat penting bagi teknisi panggilan agar tidak salah rumah saat tiba di lokasi.
            </span>
          </div>

          <div className="p-3 bg-paper rounded border border-hairline text-xs text-ink-soft flex items-start gap-2">
            <ShieldCheckIcon className="w-4 h-4 text-leaf shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Titik koordinat dan patokan rumah Anda <b>terlindungi privasinya</b>. Tidak dipublikasikan di katalog dan hanya dibuka kepada teknisi jika pesanan sudah berstatus Terkonfirmasi.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-hairline">
            <Button variant="secondary" size="md" onClick={() => setShowAddForm(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Alamat Ini'}
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-ink uppercase tracking-wider">Daftar Alamat Tersimpan</h2>

        {loading ? (
          <div className="p-6 text-center text-xs text-ink-soft">Memuat daftar alamat...</div>
        ) : addresses.length > 0 ? (
          <div className="flex flex-col gap-3">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="p-4 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-paper border border-hairline text-brick flex items-center justify-center shrink-0 mt-0.5">
                    <MapPinIcon className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ink">{addr.label}</span>
                      <span className="text-xs px-2 py-0.2 rounded bg-paper text-ink font-semibold border border-hairline">
                        {addr.area_name}
                      </span>
                      {addr.is_default && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-leaf/10 text-leaf font-bold">
                          UTAMA
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-ink">{addr.full_address}</span>
                    <span className="text-xs text-ink-soft">Patokan: <b className="text-ink">{addr.access_notes}</b></span>
                    <span className="text-[11px] text-ink-soft/70 tabular-nums">
                      Titik Peta: {addr.latitude}, {addr.longitude}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setAddressToDelete(addr);
                      setDeleteModalOpen(true);
                    }}
                    className="p-2 rounded text-ink-soft hover:text-rust-red hover:bg-paper transition-colors"
                    title="Hapus alamat"
                  >
                    <span className="text-xs font-semibold">Hapus</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 bg-surface border border-hairline rounded-md text-center flex flex-col items-center gap-3">
            <p className="text-xs text-ink-soft">Belum ada alamat tersimpan.</p>
            <Button variant="primary" size="sm" onClick={() => setShowAddForm(true)}>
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
