import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { PhotoPreviewModal } from '../../components/common/PhotoPreviewModal';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import {
  ArrowLeftIcon,
  AlertCircleIcon,
  CheckCircleIcon,
  ClockIcon,
  InfoIcon,
  LockIcon,
  PhotoIcon,
} from '../../components/common/Icons';
import { OsmMapPicker } from '../../components/map/OsmMapPicker';
import {
  imageFileError,
  fetchCities,
  fetchDistricts,
  fetchProviderProfileSettings,
  updateProviderProfileSettings,
  uploadVerificationDocument,
  deleteVerificationDocument,
  submitProviderOnboarding,
} from '../../api/account';

const BIO_MIN = 30;

const DOCUMENT_SLOTS = [
  {
    type: 'identity',
    title: 'KTP',
    required: true,
    description: 'Foto KTP pemilik usaha. Pastikan nama dan NIK terbaca jelas.',
  },
  {
    type: 'skill',
    title: 'Sertifikat atau bukti keahlian',
    required: false,
    description: 'Sertifikat pelatihan, surat pengalaman kerja, atau bukti lain yang menunjukkan keahlian Anda.',
  },
  {
    type: 'workshop',
    title: 'Foto kios atau bengkel',
    required: false,
    description: 'Foto tampak depan tempat usaha, bila pelanggan bisa datang ke lokasi Anda.',
  },
];

const DOCUMENT_STATUS = {
  pending: { label: 'Menunggu ditinjau', className: 'text-turmeric bg-turmeric/10 border-turmeric/30' },
  approved: { label: 'Disetujui', className: 'text-leaf bg-leaf/10 border-leaf/20' },
  rejected: { label: 'Ditolak', className: 'text-rust-red bg-rust-red/10 border-rust-red/20' },
};

const formatDateTime = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
};

const formFromProfile = (p) => ({
  displayName: p.display_name || '',
  bio: p.bio || '',
  experienceYears: p.experience_years === null || p.experience_years === undefined ? '' : String(p.experience_years),
  districtId: p.base_area_id ? String(p.base_area_id) : '',
  approxLat: p.approximate_latitude ?? null,
  approxLon: p.approximate_longitude ?? null,
  hasWorkshop: Boolean(p.workshop_address) || (p.workshop_latitude ?? null) !== null,
  workshopAddress: p.workshop_address || '',
  workshopLat: p.workshop_latitude ?? null,
  workshopLon: p.workshop_longitude ?? null,
});

const payloadFromForm = (f) => ({
  display_name: f.displayName.trim(),
  bio: f.bio.trim() || null,
  experience_years: f.experienceYears === '' ? null : Number(f.experienceYears),
  base_area_id: f.districtId ? Number(f.districtId) : null,
  approximate_latitude: f.approxLat,
  approximate_longitude: f.approxLon,
  workshop_address: f.hasWorkshop ? f.workshopAddress.trim() || null : null,
  workshop_latitude: f.hasWorkshop ? f.workshopLat : null,
  workshop_longitude: f.hasWorkshop ? f.workshopLon : null,
});

const Section = ({ title, description, children }) => (
  <section className="card-surface p-5 space-y-5">
    <div className="border-b border-hairline pb-3 space-y-0.5">
      <h2 className="text-base font-semibold text-forest-dark">{title}</h2>
      {description && <p className="text-xs text-sage-muted leading-relaxed">{description}</p>}
    </div>
    {children}
  </section>
);

const StatusBanner = ({ profile }) => {
  const status = profile.onboarding_status;
  const submittedAt = formatDateTime(profile.submitted_at);

  if (status === 'approved') {
    return (
      <div className="p-4 bg-leaf/10 border border-leaf/30 flex items-start gap-3 rounded-2xl">
        <CheckCircleIcon className="w-5 h-5 text-leaf shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-forest-dark">Profil mitra Anda sudah disetujui admin</p>
          <p className="text-xs text-sage-muted leading-relaxed">
            Layanan Anda tampil di katalog. Perubahan profil di halaman ini langsung berlaku.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'pending') {
    return (
      <div className="p-4 bg-cream border border-sage-bar flex items-start gap-3 rounded-2xl">
        <ClockIcon className="w-5 h-5 text-forest shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-forest-dark">Pengajuan Anda sedang ditinjau admin</p>
          <p className="text-xs text-sage-muted leading-relaxed">
            {submittedAt ? `Diajukan ${submittedAt}. ` : ''}
            Anda akan menerima notifikasi begitu admin memutuskan. Layanan belum tampil di katalog sampai profil disetujui.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'rejected') {
    return (
      <div className="p-4 bg-rust-red/10 border border-rust-red/30 flex items-start gap-3 rounded-2xl">
        <AlertCircleIcon className="w-5 h-5 text-rust-red shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-bold text-forest-dark">Pengajuan Anda ditolak admin</p>
          <p className="text-xs text-forest-dark leading-relaxed break-words">
            <span className="font-semibold">Alasan: </span>
            {profile.rejection_reason || 'Admin tidak menuliskan alasan.'}
          </p>
          <p className="text-xs text-sage-muted leading-relaxed">
            Perbaiki profil atau dokumen sesuai alasan di atas, lalu ajukan ulang di bagian bawah halaman ini.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-turmeric/10 border border-turmeric/40 flex items-start gap-3 rounded-2xl">
      <InfoIcon className="w-5 h-5 text-turmeric shrink-0 mt-0.5" />
      <div className="space-y-0.5">
        <p className="text-sm font-bold text-forest-dark">Profil Anda masih draf</p>
        <p className="text-xs text-sage-muted leading-relaxed">
          Lengkapi profil lalu ajukan verifikasi agar layanan Anda tampil di katalog.
        </p>
      </div>
    </div>
  );
};

const DocumentSlot = ({ slot, doc, busy, anyBusy, onUpload, onDelete, onPreview }) => {
  const inputRef = useRef(null);
  const status = doc ? DOCUMENT_STATUS[doc.verification_status] || DOCUMENT_STATUS.pending : null;
  const approved = doc && doc.verification_status === 'approved';

  return (
    <li className="py-4 flex flex-col sm:flex-row gap-4">
      {doc ? (
        <button
          type="button"
          onClick={() => onPreview(slot, doc)}
          className="w-full sm:w-28 h-40 sm:h-20 shrink-0 bg-cream border border-sage-pastel overflow-hidden focus-visible:outline-2 focus-visible:outline-forest focus-visible:outline-offset-2"
          aria-label={`Lihat ${slot.title}`}
        >
          <img src={doc.file_url} alt={slot.title} className="w-full h-full object-cover" />
        </button>
      ) : (
        <div className="w-full sm:w-28 h-20 shrink-0 bg-cream border border-dashed border-sage-bar flex items-center justify-center text-sage-muted">
          <PhotoIcon className="w-6 h-6" />
        </div>
      )}

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-forest-dark">{slot.title}</h3>
          <span className="text-xs text-sage-muted">{slot.required ? 'Wajib' : 'Opsional'}</span>
          {status && (
            <span className={`px-2 py-0.5 text-xs font-medium border ${status.className}`}>{status.label}</span>
          )}
        </div>
        <p className="text-xs text-sage-muted leading-relaxed">{slot.description}</p>
        {doc && doc.reviewer_notes && (
          <p className="text-xs text-forest-dark leading-relaxed break-words">
            <span className="font-semibold">Catatan admin: </span>
            {doc.reviewer_notes}
          </p>
        )}

        {approved ? (
          <p className="text-xs text-sage-muted">Dokumen yang sudah disetujui tidak bisa diganti atau dihapus.</p>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              variant="secondary"
              size="sm"
              loading={busy === 'upload'}
              disabled={anyBusy}
              onClick={() => inputRef.current && inputRef.current.click()}
            >
              {doc ? 'Ganti Berkas' : 'Unggah Berkas'}
            </Button>
            {doc && (
              <Button
                variant="subtle"
                size="sm"
                loading={busy === 'delete'}
                disabled={anyBusy}
                onClick={() => onDelete(slot, doc)}
              >
                Hapus
              </Button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files && e.target.files[0];
                e.target.value = '';
                if (file) onUpload(slot, file);
              }}
            />
          </div>
        )}
      </div>
    </li>
  );
};

export const ProviderProfileSettingsPage = ({ onNavigate }) => {
  const toast = useToast();
  const { refreshUser } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [profile, setProfile] = useState(null);
  const [cities, setCities] = useState([]);
  const [districts, setDistricts] = useState([]);

  const [form, setForm] = useState(null);
  const [cityId, setCityId] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [docBusy, setDocBusy] = useState({ type: '', action: '' });
  const [docToDelete, setDocToDelete] = useState(null);
  const [preview, setPreview] = useState(null);

  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverMissing, setServerMissing] = useState([]);

  const handleNav = (path) => {
    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };

  const applyProfile = useCallback((next) => {
    setProfile(next);
    setForm(formFromProfile(next));
    setCityId(next.base_area && next.base_area.parent_id ? String(next.base_area.parent_id) : '');
    setErrors({});
  }, []);

  const refreshProfile = useCallback(async () => {
    const data = await fetchProviderProfileSettings();
    applyProfile(data.profile);
  }, [applyProfile]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all([fetchProviderProfileSettings(), fetchCities(), fetchDistricts()])
      .then(([data, cityRows, districtRows]) => {
        if (!active) return;
        setCities(cityRows);
        setDistricts(districtRows);
        applyProfile(data.profile);
      })
      .catch((err) => active && setLoadError(err.message || 'Gagal memuat profil mitra.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey, applyProfile]);

  const districtOptions = useMemo(
    () => districts.filter((d) => String(d.parent_id) === cityId).map((d) => ({ value: String(d.id), label: d.name })),
    [districts, cityId]
  );

  const changes = useMemo(() => {
    if (!profile || !form) return {};
    const before = payloadFromForm(formFromProfile(profile));
    const after = payloadFromForm(form);
    return Object.fromEntries(Object.entries(after).filter(([key, value]) => value !== before[key]));
  }, [profile, form]);
  const dirty = Object.keys(changes).length > 0;

  // OsmMapPicker hanya membaca posisi awal saat dipasang, jadi titik awal dihitung dari profil tersimpan.
  const mapSeed = useMemo(() => {
    if (!profile) return null;
    const area = profile.base_area || {};
    const approxLat = profile.approximate_latitude ?? area.center_latitude ?? undefined;
    const approxLon = profile.approximate_longitude ?? area.center_longitude ?? undefined;
    return {
      approxLat,
      approxLon,
      workshopLat: profile.workshop_latitude ?? approxLat,
      workshopLon: profile.workshop_longitude ?? approxLon,
    };
  }, [profile]);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.displayName.trim()) found.displayName = 'Nama usaha wajib diisi.';
    else if (form.displayName.trim().length > 130) found.displayName = 'Nama usaha maksimal 130 karakter.';
    if (form.experienceYears !== '') {
      const years = Number(form.experienceYears);
      if (!Number.isInteger(years) || years < 0 || years > 60) found.experienceYears = 'Isi angka bulat 0 sampai 60.';
    }
    if (!form.districtId) found.districtId = 'Pilih kecamatan domisili usaha.';
    if (form.hasWorkshop) {
      if (!form.workshopAddress.trim()) found.workshopAddress = 'Alamat kios wajib diisi agar pelanggan bisa datang.';
      if (form.workshopLat === null || form.workshopLon === null) {
        found.workshopPin = 'Geser pin, cari alamat, atau pakai lokasi Anda untuk menandai kios di peta.';
      }
    }
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error('Periksa kembali isian yang ditandai merah.', 'Profil belum disimpan');
      return;
    }

    setSaving(true);
    try {
      await updateProviderProfileSettings(changes);
      await refreshProfile();
      await refreshUser();
      setServerMissing([]);
      toast.success('Profil kios berhasil disimpan.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDocument = async (slot, file) => {
    const problem = imageFileError(file);
    if (problem) {
      toast.error(problem, 'Dokumen tidak dapat diunggah');
      return;
    }
    setDocBusy({ type: slot.type, action: 'upload' });
    try {
      const res = await uploadVerificationDocument(slot.type, file);
      setProfile((prev) => ({ ...prev, verifications: res.data || [] }));
      setServerMissing([]);
      toast.success(`${slot.title} berhasil diunggah.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDocBusy({ type: '', action: '' });
    }
  };

  const handleDeleteDocument = async () => {
    const { slot, doc } = docToDelete;
    setDocToDelete(null);
    setDocBusy({ type: slot.type, action: 'delete' });
    try {
      const res = await deleteVerificationDocument(doc.id);
      setProfile((prev) => ({ ...prev, verifications: res.data || [] }));
      toast.success(`${slot.title} dihapus.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDocBusy({ type: '', action: '' });
    }
  };

  const handleSubmitOnboarding = async () => {
    setSubmitConfirmOpen(false);
    setSubmitting(true);
    try {
      await submitProviderOnboarding();
      setServerMissing([]);
      await refreshProfile();
      await refreshUser();
      toast.success('Pengajuan verifikasi terkirim. Admin akan meninjau profil Anda.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setServerMissing(err.missing || []);
      toast.error(err.message, 'Pengajuan belum terkirim');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full space-y-6">
        <LoadingSkeleton count={2} />
      </div>
    );
  }

  if (loadError || !profile || !form) {
    return (
      <div className="w-full">
        <ErrorState message={loadError || 'Profil mitra tidak ditemukan.'} onRetry={() => setReloadKey((k) => k + 1)} />
      </div>
    );
  }

  const status = profile.onboarding_status;
  const verifications = profile.verifications || [];
  const docOf = (type) => verifications.filter((v) => v.verification_type === type).pop() || null;
  const canSubmit = status === 'draft' || status === 'rejected';

  const savedBioLength = (profile.bio || '').trim().length;
  const requiredItems = [
    {
      key: 'bio',
      done: savedBioLength >= BIO_MIN,
      label: `Deskripsi usaha minimal ${BIO_MIN} karakter`,
      hint: savedBioLength >= BIO_MIN ? '' : `Tersimpan ${savedBioLength} karakter. Isi di formulir Profil kios lalu simpan.`,
    },
    {
      key: 'location',
      done: (profile.approximate_latitude ?? null) !== null || (profile.workshop_latitude ?? null) !== null,
      label: 'Titik lokasi usaha di peta',
      hint: 'Tandai titik perkiraan wilayah layanan atau lokasi kios, lalu simpan.',
    },
    {
      key: 'areas',
      done: (profile.service_areas || []).length > 0,
      label: 'Minimal satu wilayah layanan',
      hint: 'Pilih kecamatan yang Anda layani.',
      link: { path: '/mitra/wilayah-layanan', label: 'Atur wilayah layanan' },
    },
    {
      key: 'identity',
      done: Boolean(docOf('identity')),
      label: 'Dokumen identitas (KTP)',
      hint: 'Unggah foto KTP di bagian Dokumen verifikasi.',
    },
  ];
  const requiredDone = requiredItems.every((item) => item.done);
  const hasServices = Number(profile.services_count) > 0;

  return (
    <div className="w-full space-y-8">
      <div className="space-y-1 border-b border-sage-pastel pb-4">
        <button
          type="button"
          onClick={() => handleNav('/mitra')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest mb-1"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Kembali ke Ringkasan Kios
        </button>
        <h1 className="text-2xl font-bold tracking-tight text-forest-dark">Profil Kios dan Verifikasi</h1>
        <p className="text-xs text-sage-muted">
          Data usaha yang dilihat calon pelanggan, serta dokumen yang diperiksa admin sebelum layanan Anda tampil.
        </p>
      </div>

      <StatusBanner profile={profile} />

      <form onSubmit={handleSave} noValidate>
        <Section title="Profil kios" description="Informasi ini tampil di halaman publik usaha Anda.">
          <Input
            id="provider-display-name"
            label="Nama usaha"
            value={form.displayName}
            onChange={(e) => setField('displayName', e.target.value)}
            error={errors.displayName}
            maxLength={130}
            required
          />

          <Textarea
            id="provider-bio"
            label="Deskripsi usaha"
            rows={5}
            value={form.bio}
            onChange={(e) => setField('bio', e.target.value)}
            placeholder="Ceritakan jasa yang Anda kerjakan, pengalaman, dan hal yang membuat pelanggan percaya."
            helperText={`${form.bio.trim().length} karakter. Minimal ${BIO_MIN} karakter untuk bisa mengajukan verifikasi.`}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              id="provider-experience"
              label="Pengalaman (tahun)"
              type="number"
              inputMode="numeric"
              min={0}
              max={60}
              step={1}
              value={form.experienceYears}
              onChange={(e) => setField('experienceYears', e.target.value)}
              error={errors.experienceYears}
              helperText="Opsional."
            />
            <Select
              id="provider-city"
              label="Kota"
              value={cityId}
              onChange={(e) => {
                setCityId(e.target.value);
                setField('districtId', '');
              }}
              options={cities.map((c) => ({ value: String(c.id), label: c.name }))}
              placeholder="Pilih kota"
              required
            />
            <Select
              id="provider-district"
              label="Kecamatan domisili usaha"
              value={form.districtId}
              onChange={(e) => setField('districtId', e.target.value)}
              options={districtOptions}
              placeholder={cityId ? 'Pilih kecamatan' : 'Pilih kota dulu'}
              disabled={!cityId}
              error={errors.districtId}
              required
            />
          </div>

          <div className="space-y-3 border-t border-sage-pastel pt-5">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-forest-dark">Titik perkiraan wilayah layanan</h3>
              <p className="text-xs text-sage-muted leading-relaxed">
                Titik ini tampil ke publik hanya sebagai perkiraan pusat jangkauan Anda dan dipakai untuk menghitung
                perkiraan jarak ke pelanggan. Alamat rumah Anda tidak pernah ditampilkan. Jangan letakkan pin tepat di
                rumah: pilih patokan umum terdekat, misalnya persimpangan atau pasar.
              </p>
            </div>
            <OsmMapPicker
              initialLat={mapSeed.approxLat}
              initialLon={mapSeed.approxLon}
              onLocationChange={({ latitude, longitude }) =>
                setForm((prev) => ({ ...prev, approxLat: latitude, approxLon: longitude }))
              }
            />
            {(form.approxLat === null || form.approxLon === null) && (
              <p className="text-xs text-turmeric font-medium">
                Titik perkiraan belum ditentukan. Geser pin, cari nama jalan, atau pakai lokasi Anda untuk menetapkannya.
              </p>
            )}
          </div>

          <div className="space-y-3 border-t border-sage-pastel pt-5">
            <label htmlFor="provider-has-workshop" className="flex items-start gap-3 cursor-pointer">
              <input
                id="provider-has-workshop"
                type="checkbox"
                checked={form.hasWorkshop}
                onChange={(e) => setField('hasWorkshop', e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-forest"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-bold text-forest-dark">Saya punya kios atau bengkel yang bisa didatangi pelanggan</span>
                <span className="block text-xs text-sage-muted leading-relaxed">
                  Opsional. Alamat dan lokasi kios ditampilkan kepada pelanggan yang memilih datang ke tempat Anda.
                </span>
              </span>
            </label>

            {form.hasWorkshop && (
              <div className="space-y-4">
                <Input
                  id="provider-workshop-address"
                  label="Alamat kios / bengkel"
                  value={form.workshopAddress}
                  onChange={(e) => setField('workshopAddress', e.target.value)}
                  placeholder="Nama jalan, nomor, dan patokan"
                  error={errors.workshopAddress}
                  required
                />
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-forest-dark">Lokasi kios / bengkel di peta</p>
                  <OsmMapPicker
                    initialLat={mapSeed.workshopLat}
                    initialLon={mapSeed.workshopLon}
                    onLocationChange={({ latitude, longitude, addressText }) =>
                      setForm((prev) => ({
                        ...prev,
                        workshopLat: latitude,
                        workshopLon: longitude,
                        workshopAddress: prev.workshopAddress.trim() ? prev.workshopAddress : addressText || '',
                      }))
                    }
                  />
                  {errors.workshopPin && <p className="text-sm text-rust-red font-medium">{errors.workshopPin}</p>}
                  {!errors.workshopPin && (form.workshopLat === null || form.workshopLon === null) && (
                    <p className="text-xs text-turmeric font-medium">
                      Lokasi kios belum ditandai. Geser pin ke posisi kios Anda.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 border-t border-sage-pastel pt-4">
            {dirty && <span className="text-xs text-turmeric font-medium">Ada perubahan yang belum disimpan.</span>}
            <Button type="submit" size="md" loading={saving} disabled={!dirty}>
              Simpan Profil Kios
            </Button>
          </div>
        </Section>
      </form>

      <Section title="Dokumen verifikasi" description="Admin memeriksa dokumen ini untuk memastikan usaha Anda nyata.">
        <div className="p-3 bg-cream border border-sage-pastel flex items-start gap-2 text-xs text-forest-dark leading-relaxed rounded-2xl">
          <LockIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
          <p>
            Dokumen bersifat privat. Hanya Anda dan admin SKILLOKA yang bisa melihatnya; dokumen tidak pernah tampil di
            katalog atau dibagikan ke pelanggan. Format JPEG, PNG, atau WEBP, maksimal 5 MB per berkas.
          </p>
        </div>
        <ul className="divide-y divide-sage-pastel">
          {DOCUMENT_SLOTS.map((slot) => (
            <DocumentSlot
              key={slot.type}
              slot={slot}
              doc={docOf(slot.type)}
              busy={docBusy.type === slot.type ? docBusy.action : ''}
              anyBusy={Boolean(docBusy.type)}
              onUpload={handleUploadDocument}
              onDelete={(s, d) => setDocToDelete({ slot: s, doc: d })}
              onPreview={(s, d) => setPreview({ slot: s, doc: d })}
            />
          ))}
        </ul>
      </Section>

      <Section
        title="Kelengkapan sebelum mengajukan"
        description="Empat syarat pertama wajib terpenuhi. Daftar ini dihitung dari data yang sudah tersimpan."
      >
        <ul className="space-y-3">
          {requiredItems.map((item) => (
            <li key={item.key} className="flex items-start gap-2.5">
              {item.done ? (
                <CheckCircleIcon className="w-5 h-5 text-leaf shrink-0 mt-0.5" />
              ) : (
                <AlertCircleIcon className="w-5 h-5 text-rust-red shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-semibold text-forest-dark">
                  {item.label}
                  <span className="font-normal text-sage-muted"> ({item.done ? 'terpenuhi' : 'belum terpenuhi'})</span>
                </p>
                {!item.done && item.hint && <p className="text-xs text-sage-muted">{item.hint}</p>}
                {item.link && (
                  <button
                    type="button"
                    onClick={() => handleNav(item.link.path)}
                    className="text-xs font-bold text-forest hover:underline"
                  >
                    {item.link.label}
                  </button>
                )}
              </div>
            </li>
          ))}
          <li className="flex items-start gap-2.5 border-t border-sage-pastel pt-3">
            {hasServices ? (
              <CheckCircleIcon className="w-5 h-5 text-leaf shrink-0 mt-0.5" />
            ) : (
              <InfoIcon className="w-5 h-5 text-turmeric shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-forest-dark">
                Minimal satu layanan di katalog
                <span className="font-normal text-sage-muted"> (disarankan, {hasServices ? `${profile.services_count} layanan` : 'belum ada'})</span>
              </p>
              {!hasServices && (
                <>
                  <p className="text-xs text-sage-muted">
                    Tidak menghalangi pengajuan, tetapi tanpa layanan tidak ada yang bisa dipesan pelanggan setelah profil disetujui.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNav('/mitra/layanan')}
                    className="text-xs font-bold text-forest hover:underline"
                  >
                    Tambah layanan
                  </button>
                </>
              )}
            </div>
          </li>
        </ul>

        {serverMissing.length > 0 && (
          <div className="p-3 bg-rust-red/10 border border-rust-red/30 text-xs text-forest-dark space-y-1 rounded-2xl" role="alert">
            <p className="font-bold">Server menolak pengajuan karena masih kurang:</p>
            <ul className="list-disc pl-5 space-y-0.5">
              {serverMissing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {canSubmit ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 border-t border-sage-pastel pt-4">
            {dirty ? (
              <span className="text-xs text-turmeric font-medium">Simpan dulu perubahan profil kios sebelum mengajukan.</span>
            ) : !requiredDone ? (
              <span className="text-xs text-sage-muted">Penuhi syarat yang belum terpenuhi untuk bisa mengajukan.</span>
            ) : null}
            <Button
              size="md"
              loading={submitting}
              disabled={!requiredDone || dirty}
              onClick={() => setSubmitConfirmOpen(true)}
            >
              {status === 'rejected' ? 'Ajukan Ulang Verifikasi' : 'Ajukan Verifikasi'}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-sage-muted border-t border-sage-pastel pt-4">
            {status === 'pending'
              ? 'Pengajuan sudah terkirim dan sedang ditinjau admin. Tidak ada yang perlu Anda lakukan saat ini.'
              : 'Profil sudah disetujui, tidak perlu mengajukan lagi.'}
          </p>
        )}
      </Section>

      <ConfirmationModal
        isOpen={Boolean(docToDelete)}
        title={docToDelete ? `Hapus ${docToDelete.slot.title}?` : ''}
        message={
          docToDelete && docToDelete.slot.required
            ? 'Dokumen ini wajib untuk verifikasi. Setelah dihapus Anda perlu mengunggah berkas baru.'
            : 'Berkas akan dihapus dari server dan tidak bisa dikembalikan.'
        }
        confirmLabel="Ya, Hapus"
        onConfirm={handleDeleteDocument}
        onCancel={() => setDocToDelete(null)}
      />

      <ConfirmationModal
        isOpen={submitConfirmOpen}
        title="Ajukan profil untuk ditinjau admin?"
        message="Admin akan memeriksa profil dan dokumen Anda. Selama ditinjau, layanan belum tampil di katalog. Anda mendapat notifikasi setelah ada keputusan."
        confirmLabel="Ya, Ajukan"
        onConfirm={handleSubmitOnboarding}
        onCancel={() => setSubmitConfirmOpen(false)}
      />

      <PhotoPreviewModal
        isOpen={Boolean(preview)}
        onClose={() => setPreview(null)}
        photoUrl={preview ? preview.doc.file_url : ''}
        title={preview ? preview.slot.title : ''}
        roleText="Dokumen privat, hanya untuk admin"
      />
    </div>
  );
};
