import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import {
  XIcon,
  CheckCircleIcon,
  StoreIcon,
  ReceiptIcon,
  LockIcon,
  AlertCircleIcon,
  LeafIcon,
  EyeIcon,
} from '../common/Icons';

const PANEL_COPY = {
  login: { lead: 'Urusan rumah beres,', accent: 'tanpa repot.', text: 'Masuk untuk memantau permintaan, penawaran, dan pesanan jasa Anda.' },
  register: { lead: 'Mulai cari jasa', accent: 'di sekitar Anda.', text: 'Buat akun gratis sebagai pelanggan, atau daftarkan usaha jasa Anda sebagai mitra.' },
  demo: { lead: 'Coba semua peran', accent: 'dalam satu klik.', text: 'Akun uji untuk pengembangan: pelanggan, mitra, dan admin.' },
};
const HEADINGS = {
  login: { title: 'Selamat Datang Kembali', sub: 'Masuk ke akun SKILLOKA Anda' },
  register: { title: 'Buat Akun Baru', sub: 'Daftar dalam kurang dari satu menit' },
  demo: { title: 'Akun Uji', sub: 'Hanya tersedia di mode pengembangan' },
};
// Kolom isian bergaya "terisi lembut" seperti rujukan desain, tetap berlabel agar mudah dibaca pembaca layar
const FIELD = '!bg-cream !border-transparent focus:!border-forest !rounded-2xl !min-h-[50px]';

export const AuthModal = ({ isOpen, onClose, initialTab = 'login', onNavigate }) => {
  const { demoUsers, switchUser, login, register, logout, user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [switchingId, setSwitchingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState('buyer');

  const hasDemo = demoUsers.length > 0;

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab === 'demo' && !hasDemo ? 'login' : initialTab);
      setErrorMsg('');
    }
  }, [isOpen, initialTab, hasDemo]);

  if (!isOpen) return null;

  const goHomeFor = (u) => {
    if (!onNavigate) return;
    if (u.primary_role === 'provider') onNavigate('/mitra');
    else if (u.primary_role === 'admin') onNavigate('/admin');
    else onNavigate('/');
  };

  // Masuk dengan akun demo (hanya tersedia di mode pengembangan)
  const handleQuickSwitch = async (targetUser) => {
    setErrorMsg('');
    setSwitchingId(targetUser.id);
    try {
      const loggedUser = await switchUser(targetUser);
      toast.success(`Masuk sebagai ${loggedUser.full_name} (${loggedUser.primary_role === 'provider' ? 'Mitra' : loggedUser.primary_role === 'admin' ? 'Admin' : 'Pelanggan'})`);
      onClose();
      goHomeFor(loggedUser);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal masuk dengan akun demo.');
    } finally {
      setSwitchingId(null);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    await logout();
    setLoading(false);
    toast.success('Anda telah keluar. Sesi login dicabut di server.');
    onClose();
    if (onNavigate) onNavigate('/');
  };

  const handleManualLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const loggedUser = await login(loginIdentifier, password);
      toast.success(`Selamat datang kembali, ${loggedUser.full_name}!`);
      setPassword('');
      onClose();
      goHomeFor(loggedUser);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal masuk akun.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualRegister = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const newUser = await register({
        full_name: regName,
        phone: regPhone,
        email: regEmail || null,
        password: regPassword,
        role: regRole,
      });
      setRegPassword('');

      toast.success(`Akun ${newUser.full_name} berhasil dibuat!`);
      onClose();

      if (onNavigate) {
        if (newUser.primary_role === 'provider') {
          onNavigate('/mitra');
        } else {
          onNavigate('/');
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Pendaftaran akun gagal.');
    } finally {
      setLoading(false);
    }
  };

  const copy = PANEL_COPY[activeTab] || PANEL_COPY.login;
  const heading = HEADINGS[activeTab] || HEADINGS.login;
  const switchTab = (tab) => {
    setActiveTab(tab);
    setErrorMsg('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-forest-dark/60 backdrop-blur-sm animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative bg-white rounded-[28px] shadow-2xl w-full max-w-4xl max-h-[94vh] overflow-hidden grid md:grid-cols-2 animate-modal-in">
        {/* Panel visual: foto pekerja jasa dengan gradien warna merek (disembunyikan di ponsel) */}
        <div className="hidden md:block p-4 pr-0">
          <div className="relative isolate h-full min-h-[560px] rounded-[24px] overflow-hidden bg-forest">
            <img
              src="/images/services/photo-1621905251189-08b45d6a269e.jpg"
              alt=""
              className="absolute inset-0 -z-10 w-full h-full object-cover object-[22%_center]"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-b from-forest from-20% via-forest/55 via-45% to-transparent to-75%" />
            <div className="p-8 lg:p-10 flex flex-col gap-4 text-white">
              <h2 className="text-3xl lg:text-[34px] font-extrabold leading-[1.15] tracking-[-0.02em]">
                {copy.lead}
                <br />
                <span className="relative inline-block">
                  {copy.accent}
                  <svg className="absolute -bottom-2 left-0 w-full h-2.5 text-white/90" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M2 7 C 50 1, 150 1, 198 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  </svg>
                </span>
              </h2>
              <p className="text-sm text-white/90 leading-relaxed max-w-[18rem] mt-1">{copy.text}</p>
            </div>
          </div>
        </div>

        <div className="relative flex flex-col max-h-[94vh] overflow-y-auto">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 w-10 h-10 flex items-center justify-center text-sage-muted hover:text-forest-dark hover:bg-sage-pastel rounded-full transition-colors z-10"
            aria-label="Tutup"
          >
            <XIcon className="w-5 h-5" />
          </button>

          <div className="px-6 sm:px-10 py-8 sm:py-10 flex flex-col gap-6 my-auto">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-11 h-11 rounded-full bg-forest flex items-center justify-center text-white">
                  <LeafIcon className="w-5 h-5" />
                </span>
                <span className="text-xl font-extrabold text-forest-dark tracking-[-0.02em]">SKILLOKA</span>
              </div>
              <div>
                <h2 id="auth-title" className="text-2xl sm:text-[28px] font-extrabold text-forest-dark tracking-[-0.02em]">
                  {heading.title}
                </h2>
                <p className="text-sm text-sage-muted mt-1">{heading.sub}</p>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rust-red/10 border border-rust-red/30 text-rust-red text-sm flex items-start gap-2" role="alert">
                <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {user && (
              <div className="p-3 rounded-2xl bg-cream flex items-center justify-between gap-3">
                <div className="text-xs text-sage-muted min-w-0">
                  Sedang masuk sebagai <strong className="text-forest-dark">{user.full_name}</strong>
                  <span className="block truncate">{user.email || user.phone}</span>
                </div>
                <Button type="button" variant="secondary" size="sm" loading={loading} onClick={handleLogout}>
                  Keluar
                </Button>
              </div>
            )}

          {activeTab === 'demo' && hasDemo && (
            <div className="flex flex-col gap-3">
              <div className="text-xs text-sage-muted mb-1 flex items-start gap-1.5">
                <LockIcon className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>
                  Akun uji hanya muncul di mode pengembangan dan tidak tersedia di situs yang sudah dirilis.
                </span>
              </div>

              {demoUsers.map((u) => {
                const isCurrent = user?.id === u.id;
                const isProv = u.primary_role === 'provider';
                const isAdmin = u.primary_role === 'admin';

                return (
                  <div
                    key={u.id}
                    onClick={() => !switchingId && !isCurrent && handleQuickSwitch(u)}
                    className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-center justify-between gap-3 ${
                      isCurrent ? 'bg-forest/5 border-forest text-forest-dark' : 'bg-cream border-transparent hover:border-sage-bar'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0 ${
                          isAdmin ? 'bg-forest-dark' : isProv ? 'bg-forest-dark' : 'bg-forest'
                        }`}
                      >
                        {isAdmin ? 'A' : isProv ? 'M' : 'P'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-forest-dark">{u.full_name}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isAdmin || isProv ? 'bg-forest-dark text-white' : 'bg-sage-pastel text-forest'
                          }`}>
                            {isAdmin ? 'ADMIN' : isProv ? 'MITRA' : 'PELANGGAN'}
                          </span>
                        </div>
                        <span className="text-xs text-sage-muted block mt-0.5">
                          {isProv && u.provider_profile
                            ? u.provider_profile.display_name
                            : u.login_hint || u.email}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isCurrent ? (
                        <span className="text-xs font-bold text-forest flex items-center gap-1">
                          <CheckCircleIcon className="w-4 h-4" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-forest bg-white px-3 py-1 rounded-full border border-sage-pastel">
                          {switchingId === u.id ? 'Masuk...' : 'Masuk'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'login' && (
            <form onSubmit={handleManualLogin} className="flex flex-col gap-4">
              <Input
                label="Nomor WhatsApp atau Email"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="Contoh: 081234567890"
                autoComplete="username"
                className={FIELD}
                required
              />
              <div className="relative">
                <Input
                  label="Kata Sandi"
                  autoComplete="current-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className={`${FIELD} !pr-12`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-2 bottom-[5px] w-10 h-10 flex items-center justify-center rounded-full text-sage-muted hover:text-forest-dark"
                >
                  <EyeIcon className={`w-4 h-4 ${showPassword ? 'text-forest' : ''}`} />
                </button>
              </div>
              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full mt-2">
                Masuk
              </Button>
            </form>
          )}

          {activeTab === 'register' && (
            <form onSubmit={handleManualRegister} className="flex flex-col gap-4">
              <Input
                label="Nama Lengkap"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Nama sesuai KTP"
                autoComplete="name"
                className={FIELD}
                required
              />
              <Input
                label="Nomor WhatsApp Aktif"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="Contoh: 081299887766"
                inputMode="tel"
                autoComplete="tel"
                className={FIELD}
                required
              />
              <Input
                label="Email (Opsional)"
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="nama@email.com"
                autoComplete="email"
                className={FIELD}
              />
              <Input
                label="Kata Sandi (Minimal 8 Karakter)"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Buat kata sandi akun"
                className={FIELD}
                required
              />

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-forest-dark">Daftar sebagai</span>
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Daftar sebagai">
                  {[
                    { value: 'buyer', label: 'Pelanggan', hint: 'Mencari jasa', icon: ReceiptIcon },
                    { value: 'provider', label: 'Mitra', hint: 'Menyediakan jasa', icon: StoreIcon },
                  ].map(({ value, label, hint, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={regRole === value}
                      onClick={() => setRegRole(value)}
                      className={`p-3 rounded-2xl border text-center transition-colors flex flex-col items-center gap-0.5 ${
                        regRole === value ? 'border-forest bg-forest/5 text-forest' : 'border-transparent bg-cream text-sage-muted hover:border-sage-bar'
                      }`}
                    >
                      <Icon className="w-5 h-5 mb-0.5" />
                      <span className="text-sm font-bold">{label}</span>
                      <span className="text-[11px]">{hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full mt-2">
                Daftar
              </Button>
            </form>
          )}

            <div className="flex flex-col items-center gap-2 text-sm text-sage-muted">
              {activeTab === 'login' ? (
                <span>
                  Belum punya akun?{' '}
                  <button type="button" onClick={() => switchTab('register')} className="font-bold text-forest underline underline-offset-2 hover:text-forest-hover">
                    Daftar
                  </button>
                </span>
              ) : (
                <span>
                  Sudah punya akun?{' '}
                  <button type="button" onClick={() => switchTab('login')} className="font-bold text-forest underline underline-offset-2 hover:text-forest-hover">
                    Masuk
                  </button>
                </span>
              )}
              {hasDemo && activeTab !== 'demo' && (
                <button type="button" onClick={() => switchTab('demo')} className="text-xs text-sage-muted underline underline-offset-2 hover:text-forest-dark">
                  Pakai akun uji (mode pengembangan)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
