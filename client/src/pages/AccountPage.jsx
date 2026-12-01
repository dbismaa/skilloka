import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Select } from '../components/common/Select';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { ErrorState } from '../components/common/ErrorState';
import { CheckCircleIcon, AlertCircleIcon, InfoIcon } from '../components/common/Icons';
import {
  imageFileError,
  updateAccountProfile,
  uploadAccountPhoto,
  deleteAccountPhoto,
  changeAccountPhone,
  changeAccountPassword,
  fetchSessions,
  revokeSession,
  revokeOtherSessions,
  becomeProvider,
  fetchCities,
  fetchDistricts,
} from '../api/account';

const ROLE_LABELS = {
  buyer: { name: 'Pelanggan', description: 'Mencari jasa, meminta penawaran, dan memesan layanan.' },
  provider: { name: 'Mitra penyedia jasa', description: 'Menawarkan layanan dan menerima pesanan dari pelanggan.' },
  admin: { name: 'Administrator', description: 'Meninjau mitra dan mengelola platform.' },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const initialsOf = (name) =>
  String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '?';

const formatDateTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
};

const describeDevice = (userAgent) => {
  const ua = String(userAgent || '');
  if (!ua) return 'Perangkat tidak dikenal';

  let browser = '';
  if (/Edg\//.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/.test(ua)) browser = 'Samsung Internet';
  else if (/Firefox\/|FxiOS/.test(ua)) browser = 'Firefox';
  else if (/Chrome\/|CriOS/.test(ua)) browser = 'Chrome';
  else if (/Safari\//.test(ua)) browser = 'Safari';
  else if (/^curl\//i.test(ua)) browser = 'curl';

  let os = '';
  if (/Android/.test(ua)) os = 'Android';
  else if (/iPhone|iPod/.test(ua)) os = 'iPhone';
  else if (/iPad/.test(ua)) os = 'iPad';
  else if (/Windows/.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/.test(ua)) os = 'Mac';
  else if (/CrOS/.test(ua)) os = 'ChromeOS';
  else if (/Linux/.test(ua)) os = 'Linux';

  if (browser && os) return `${browser} di ${os}`;
  return browser || os || 'Perangkat tidak dikenal';
};

const Section = ({ title, description, children }) => (
  <section className="card-surface p-5 space-y-5">
    <div className="border-b border-hairline pb-3 space-y-0.5">
      <h2 className="text-base font-semibold text-forest-dark">{title}</h2>
      {description && <p className="text-xs text-sage-muted leading-relaxed">{description}</p>}
    </div>
    {children}
  </section>
);

const ProfileSection = ({ user, refreshUser }) => {
  const toast = useToast();
  const fileInputRef = useRef(null);
  const [fullName, setFullName] = useState(user.full_name || '');
  const [email, setEmail] = useState(user.email || '');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setFullName(user.full_name || '');
    setEmail(user.email || '');
  }, [user.full_name, user.email]);

  const dirty = fullName.trim() !== (user.full_name || '') || email.trim().toLowerCase() !== (user.email || '');

  const handleSave = async (e) => {
    e.preventDefault();
    const next = {};
    if (!fullName.trim()) next.full_name = 'Nama lengkap wajib diisi.';
    else if (fullName.trim().length > 120) next.full_name = 'Nama lengkap maksimal 120 karakter.';
    if (email.trim() && !EMAIL_RE.test(email.trim())) next.email = 'Format email tidak valid.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await updateAccountProfile({ full_name: fullName.trim(), email: email.trim() });
      await refreshUser();
      toast.success('Nama dan email berhasil disimpan.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleFileChosen = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const problem = imageFileError(file);
    if (problem) {
      toast.error(problem, 'Foto tidak dapat diunggah');
      return;
    }
    setPhotoBusy('upload');
    try {
      await uploadAccountPhoto(file);
      await refreshUser();
      toast.success('Foto profil berhasil diperbarui.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPhotoBusy('');
    }
  };

  const handleRemovePhoto = async () => {
    setConfirmRemove(false);
    setPhotoBusy('remove');
    try {
      await deleteAccountPhoto();
      await refreshUser();
      toast.success('Foto profil dihapus.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPhotoBusy('');
    }
  };

  return (
    <Section title="Profil" description="Nama dan foto ini terlihat oleh pengguna lain saat Anda bertransaksi.">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {user.photo_path ? (
          <img
            src={user.photo_path}
            alt={`Foto profil ${user.full_name}`}
            className="w-20 h-20 rounded-full object-cover border border-sage-pastel shrink-0"
          />
        ) : (
          <div
            className="w-20 h-20 rounded-full bg-cream border border-sage-pastel flex items-center justify-center text-2xl font-bold text-forest shrink-0"
            aria-hidden="true"
          >
            {initialsOf(user.full_name)}
          </div>
        )}
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={photoBusy === 'upload'}
              disabled={Boolean(photoBusy)}
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
            >
              {user.photo_path ? 'Ganti Foto' : 'Unggah Foto'}
            </Button>
            {user.photo_path && (
              <Button
                variant="subtle"
                size="sm"
                loading={photoBusy === 'remove'}
                disabled={Boolean(photoBusy)}
                onClick={() => setConfirmRemove(true)}
              >
                Hapus Foto
              </Button>
            )}
          </div>
          <p className="text-xs text-sage-muted">JPEG, PNG, atau WEBP. Ukuran maksimal 5 MB.</p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileChosen}
          />
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            id="account-full-name"
            label="Nama lengkap"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={errors.full_name}
            maxLength={120}
            autoComplete="name"
            required
          />
          <Input
            id="account-email"
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            helperText="Opsional. Kosongkan bila tidak ingin menyimpan email."
            maxLength={190}
            autoComplete="email"
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="md" loading={saving} disabled={!dirty}>
            Simpan Profil
          </Button>
        </div>
      </form>

      <ConfirmationModal
        isOpen={confirmRemove}
        title="Hapus foto profil?"
        message="Foto akan dihapus dan profil Anda menampilkan inisial nama."
        confirmLabel="Ya, Hapus Foto"
        onConfirm={handleRemovePhoto}
        onCancel={() => setConfirmRemove(false)}
      />
    </Section>
  );
};

const PhoneSection = ({ user, refreshUser }) => {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const close = () => {
    setOpen(false);
    setPhone('');
    setPassword('');
    setErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    const cleaned = phone.replace(/[\s-]/g, '');
    if (!cleaned) next.phone = 'Nomor HP baru wajib diisi.';
    else if (!/^\+?[0-9]{8,20}$/.test(cleaned)) next.phone = 'Nomor HP hanya berisi angka, 8 sampai 20 digit.';
    if (!password) next.password = 'Kata sandi saat ini wajib diisi.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await changeAccountPhone({ phone: cleaned, current_password: password });
      await refreshUser();
      toast.success('Nomor HP berhasil diganti. Nomor baru belum bertanda terverifikasi.');
      close();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section title="Nomor HP" description="Nomor ini dipakai untuk masuk ke akun dan dihubungi terkait pesanan.">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <p className="text-lg font-bold text-forest-dark tabular-nums break-all">{user.phone || 'Belum ada nomor'}</p>
          {user.phone_verified ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-leaf bg-leaf/10 border border-leaf/20 rounded-2xl">
              <CheckCircleIcon className="w-3.5 h-3.5" />
              Terverifikasi
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-turmeric bg-turmeric/10 border border-turmeric/30 rounded-2xl">
              <AlertCircleIcon className="w-3.5 h-3.5" />
              Belum terverifikasi
            </span>
          )}
        </div>
        {!open && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)} className="self-start sm:self-auto">
            Ganti Nomor HP
          </Button>
        )}
      </div>

      {open && (
        <form onSubmit={handleSubmit} className="space-y-4 border-t border-sage-pastel pt-4" noValidate>
          <div className="p-3 bg-cream border border-turmeric/40 flex items-start gap-2 text-xs text-forest-dark leading-relaxed rounded-2xl">
            <AlertCircleIcon className="w-4 h-4 text-turmeric shrink-0 mt-0.5" />
            <p>
              Setelah nomor diganti, tanda <strong>terverifikasi</strong> pada akun Anda dicabut karena nomor baru belum
              diperiksa. Anda masuk ke akun memakai nomor baru.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              id="account-new-phone"
              label="Nomor HP baru"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              error={errors.phone}
              autoComplete="tel"
              required
            />
            <Input
              id="account-phone-password"
              label="Kata sandi saat ini"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="current-password"
              required
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="secondary" size="md" onClick={close} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" size="md" loading={saving}>
              Simpan Nomor Baru
            </Button>
          </div>
        </form>
      )}
    </Section>
  );
};

const PasswordSection = ({ onChanged }) => {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!current) found.current = 'Kata sandi saat ini wajib diisi.';
    if (next.length < 8) found.next = 'Kata sandi baru minimal 8 karakter.';
    else if (next === current) found.next = 'Kata sandi baru harus berbeda dari yang lama.';
    if (confirm !== next) found.confirm = 'Ulangi kata sandi baru dengan tepat sama.';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await changeAccountPassword({ current_password: current, new_password: next });
      toast.success('Kata sandi berhasil diganti. Semua perangkat lain sudah dikeluarkan dari akun Anda.');
      setCurrent('');
      setNext('');
      setConfirm('');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section
      title="Kata sandi"
      description="Setelah kata sandi diganti, perangkat lain yang sedang masuk ke akun ini otomatis dikeluarkan."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="max-w-sm">
          <Input
            id="account-current-password"
            label="Kata sandi saat ini"
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            error={errors.current}
            autoComplete="current-password"
            required
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            id="account-new-password"
            label="Kata sandi baru"
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            error={errors.next}
            helperText="Minimal 8 karakter."
            autoComplete="new-password"
            required
          />
          <Input
            id="account-confirm-password"
            label="Ulangi kata sandi baru"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={errors.confirm}
            autoComplete="new-password"
            required
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="md" loading={saving}>
            Ganti Kata Sandi
          </Button>
        </div>
      </form>
    </Section>
  );
};

const SessionsSection = ({ reloadKey }) => {
  const toast = useToast();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [confirmAll, setConfirmAll] = useState(false);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setSessions(await fetchSessions());
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const others = sessions.filter((s) => !s.is_current);

  const handleRevoke = async (id) => {
    setBusyId(id);
    try {
      await revokeSession(id);
      toast.success('Perangkat tersebut sudah dikeluarkan dari akun Anda.');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleRevokeOthers = async () => {
    setConfirmAll(false);
    setBusyId('all');
    try {
      await revokeOtherSessions();
      toast.success('Semua perangkat lain sudah dikeluarkan dari akun Anda.');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId('');
    }
  };

  return (
    <Section
      title="Sesi login aktif"
      description="Perangkat yang saat ini masuk ke akun Anda. Keluarkan perangkat yang tidak Anda kenali, lalu ganti kata sandi."
    >
      {loading ? (
        <div className="space-y-3 animate-pulse" aria-busy="true">
          <div className="h-14 bg-sage-pastel/60 rounded-md" />
          <div className="h-14 bg-sage-pastel/40 rounded-md" />
        </div>
      ) : loadError ? (
        <ErrorState title="Daftar sesi gagal dimuat" message={loadError} onRetry={load} />
      ) : (
        <>
          <ul className="divide-y divide-sage-pastel">
            {sessions.map((session) => (
              <li key={session.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-forest-dark">{describeDevice(session.user_agent)}</span>
                    {session.is_current && (
                      <span className="px-2 py-0.5 text-xs font-medium text-leaf bg-leaf/10 border border-leaf/20 rounded-2xl">
                        Perangkat ini
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-sage-muted break-words">
                    Masuk {formatDateTime(session.created_at)}
                    {session.ip_address ? ` dari IP ${session.ip_address}` : ''}
                  </p>
                  <p className="text-xs text-sage-muted">Berakhir otomatis {formatDateTime(session.expires_at)}</p>
                </div>
                {!session.is_current && (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyId === session.id}
                    disabled={Boolean(busyId)}
                    onClick={() => handleRevoke(session.id)}
                    className="self-start sm:self-auto shrink-0"
                  >
                    Keluarkan
                  </Button>
                )}
              </li>
            ))}
          </ul>

          {others.length > 0 ? (
            <div className="flex justify-end border-t border-sage-pastel pt-4">
              <Button
                variant="secondary"
                size="md"
                loading={busyId === 'all'}
                disabled={Boolean(busyId)}
                onClick={() => setConfirmAll(true)}
              >
                Keluar dari semua perangkat lain
              </Button>
            </div>
          ) : (
            <p className="text-xs text-sage-muted">Akun Anda hanya sedang dipakai di perangkat ini.</p>
          )}
        </>
      )}

      <ConfirmationModal
        isOpen={confirmAll}
        title="Keluar dari semua perangkat lain?"
        message={`${others.length} perangkat lain akan dikeluarkan dan harus masuk lagi dengan nomor HP dan kata sandi. Perangkat ini tetap masuk.`}
        confirmLabel="Ya, Keluarkan"
        onConfirm={handleRevokeOthers}
        onCancel={() => setConfirmAll(false)}
      />
    </Section>
  );
};

const BecomeProviderForm = ({ refreshUser, onNavigate, onCancel }) => {
  const toast = useToast();
  const [cities, setCities] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [displayName, setDisplayName] = useState('');
  const [cityId, setCityId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all([fetchCities(), fetchDistricts()])
      .then(([cityRows, districtRows]) => {
        if (!active) return;
        setCities(cityRows);
        setDistricts(districtRows);
        if (cityRows.length === 1) setCityId(String(cityRows[0].id));
      })
      .catch((err) => active && setLoadError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const districtOptions = useMemo(
    () =>
      districts
        .filter((d) => String(d.parent_id) === cityId)
        .map((d) => ({ value: String(d.id), label: d.name })),
    [districts, cityId]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!displayName.trim()) next.displayName = 'Nama usaha wajib diisi.';
    else if (displayName.trim().length > 130) next.displayName = 'Nama usaha maksimal 130 karakter.';
    if (!cityId) next.cityId = 'Pilih kota tempat usaha Anda.';
    if (!districtId) next.districtId = 'Pilih kecamatan tempat usaha Anda.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await becomeProvider({ display_name: displayName.trim(), base_area_id: Number(districtId) });
      await refreshUser();
      toast.success('Akun mitra berhasil dibuat. Lengkapi profil kios lalu ajukan verifikasi.');
      onNavigate('/mitra/profil');
    } catch (err) {
      toast.error(err.message);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3 animate-pulse border-t border-sage-pastel pt-4" aria-busy="true">
        <div className="h-11 bg-sage-pastel/60 rounded-md" />
        <div className="h-11 bg-sage-pastel/40 rounded-md" />
      </div>
    );
  }

  if (loadError) {
    return (
      <ErrorState
        title="Daftar wilayah gagal dimuat"
        message={loadError}
        onRetry={() => setReloadKey((k) => k + 1)}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t border-sage-pastel pt-4" noValidate>
      <Input
        id="become-provider-name"
        label="Nama usaha"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        placeholder="Contoh: Servis AC Pak Budi"
        helperText="Nama ini tampil di katalog. Bisa diubah nanti."
        error={errors.displayName}
        maxLength={130}
        required
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          id="become-provider-city"
          label="Kota"
          value={cityId}
          onChange={(e) => {
            setCityId(e.target.value);
            setDistrictId('');
          }}
          options={cities.map((c) => ({ value: String(c.id), label: c.name }))}
          placeholder="Pilih kota"
          error={errors.cityId}
          required
        />
        <Select
          id="become-provider-district"
          label="Kecamatan"
          value={districtId}
          onChange={(e) => setDistrictId(e.target.value)}
          options={districtOptions}
          placeholder={cityId ? 'Pilih kecamatan' : 'Pilih kota dulu'}
          disabled={!cityId}
          error={errors.districtId}
          required
        />
      </div>
      <p className="text-xs text-sage-muted leading-relaxed">
        Profil mitra dibuat sebagai draf. Layanan Anda baru tampil di katalog setelah profil dilengkapi dan disetujui admin.
        Akun Anda tetap bisa dipakai untuk memesan jasa.
      </p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <Button variant="secondary" size="md" onClick={onCancel} disabled={saving}>
          Batal
        </Button>
        <Button type="submit" size="md" loading={saving}>
          Daftar sebagai Mitra
        </Button>
      </div>
    </form>
  );
};

const RolesSection = ({ user, refreshUser, onNavigate }) => {
  const [formOpen, setFormOpen] = useState(false);
  const roles = Array.isArray(user.roles) ? user.roles : [];
  const isProvider = roles.includes('provider');
  const canBecomeProvider = roles.includes('buyer') && !isProvider && !roles.includes('admin');

  return (
    <Section title="Peran akun" description="Peran menentukan fitur yang bisa Anda pakai di SKILLOKA.">
      <ul className="space-y-2">
        {roles.map((role) => {
          const label = ROLE_LABELS[role] || { name: role, description: '' };
          return (
            <li key={role} className="p-3 bg-cream border border-sage-pastel rounded-2xl">
              <p className="text-sm font-bold text-forest-dark">{label.name}</p>
              {label.description && <p className="text-xs text-sage-muted mt-0.5">{label.description}</p>}
            </li>
          );
        })}
      </ul>

      {isProvider && (
        <div className="flex flex-col sm:flex-row gap-2 border-t border-sage-pastel pt-4">
          <Button variant="primary" size="md" onClick={() => onNavigate('/mitra/profil')}>
            Profil Kios dan Verifikasi
          </Button>
          <Button variant="secondary" size="md" onClick={() => onNavigate('/mitra')}>
            Buka Dasbor Mitra
          </Button>
        </div>
      )}

      {canBecomeProvider && !formOpen && (
        <div className="border-t border-sage-pastel pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-sage-muted leading-relaxed">
            <InfoIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
            <p>Punya keahlian atau usaha jasa? Daftarkan akun ini sebagai mitra untuk menerima pesanan dari pelanggan.</p>
          </div>
          <Button variant="primary" size="md" onClick={() => setFormOpen(true)} className="shrink-0">
            Daftar sebagai Mitra
          </Button>
        </div>
      )}

      {canBecomeProvider && formOpen && (
        <BecomeProviderForm refreshUser={refreshUser} onNavigate={onNavigate} onCancel={() => setFormOpen(false)} />
      )}
    </Section>
  );
};

export const AccountPage = ({ onNavigate }) => {
  const { user, authLoading, refreshUser, openAuthModal } = useAuth();
  const [sessionsReloadKey, setSessionsReloadKey] = useState(0);

  const navigate = useCallback(
    (path) => {
      if (onNavigate) onNavigate(path);
      else window.location.href = path;
    },
    [onNavigate]
  );

  if (authLoading) {
    return (
      <div className="max-w-3xl mx-auto w-full flex flex-col gap-6 animate-pulse" aria-busy="true">
        <div className="h-8 w-48 bg-sage-pastel rounded" />
        <div className="h-56 bg-white border border-sage-pastel" />
        <div className="h-32 bg-white border border-sage-pastel" />
        <div className="h-56 bg-white border border-sage-pastel" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto w-full card-surface p-6 text-center space-y-4">
        <h1 className="text-xl font-semibold text-forest-dark">Masuk untuk membuka pengaturan akun</h1>
        <p className="text-sm text-sage-muted">Pengaturan akun hanya bisa dibuka setelah Anda masuk.</p>
        <Button variant="primary" size="md" onClick={() => openAuthModal('login')}>
          Masuk
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto w-full flex flex-col gap-6 animate-fade-in-up">
      <div className="space-y-1 border-b border-hairline pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-forest-dark">Pengaturan Akun</h1>
        <p className="text-xs sm:text-sm text-sage-muted">Kelola profil, nomor HP, kata sandi, dan perangkat yang masuk ke akun Anda.</p>
      </div>

      <ProfileSection user={user} refreshUser={refreshUser} />
      <PhoneSection user={user} refreshUser={refreshUser} />
      <PasswordSection onChanged={() => setSessionsReloadKey((k) => k + 1)} />
      <SessionsSection reloadKey={sessionsReloadKey} />
      <RolesSection user={user} refreshUser={refreshUser} onNavigate={navigate} />
    </div>
  );
};
