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
} from '../common/Icons';

export const AuthModal = ({ isOpen, onClose, initialTab = 'login', onNavigate }) => {
  const { demoUsers, switchUser, login, register, logout, user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [switchingId, setSwitchingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-surface border border-hairline rounded-lg shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-4 sm:p-5 border-b border-hairline flex items-center justify-between bg-paper/50">
          <div>
            <h2 className="text-lg font-bold text-ink">{user ? 'Kelola Akun' : 'Masuk / Daftar'}</h2>
            <p className="text-xs text-ink-soft">
              {user ? 'Ganti akun atau keluar dari sesi ini.' : 'Masuk atau buat akun baru untuk melanjutkan.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-ink-soft hover:text-ink hover:bg-hairline/60 rounded-md transition-colors"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-hairline bg-paper/30 px-4 pt-2 gap-2 overflow-x-auto">
          {hasDemo && (
            <button
              type="button"
              onClick={() => { setActiveTab('demo'); setErrorMsg(''); }}
              className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'demo'
                  ? 'border-brick text-brick'
                  : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              Akun Uji (Pengembangan)
            </button>
          )}
          <button
            type="button"
            onClick={() => { setActiveTab('login'); setErrorMsg(''); }}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'login'
                ? 'border-brick text-brick'
                : 'border-transparent text-ink-soft hover:text-ink'
            }`}
          >
            Masuk Kata Sandi
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('register'); setErrorMsg(''); }}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'register'
                ? 'border-brick text-brick'
                : 'border-transparent text-ink-soft hover:text-ink'
            }`}
          >
            Daftar Baru
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="mb-4 p-3 rounded bg-brick/10 border border-brick/30 text-brick text-xs flex items-center gap-2">
              <AlertCircleIcon className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {user && (
            <div className="mb-4 p-3 rounded-md border border-hairline bg-paper/60 flex items-center justify-between gap-3">
              <div className="text-xs text-ink-soft min-w-0">
                Sedang masuk sebagai <strong className="text-ink">{user.full_name}</strong>
                <span className="block truncate">{user.email || user.phone}</span>
              </div>
              <Button type="button" variant="secondary" size="sm" loading={loading} onClick={handleLogout}>
                Keluar
              </Button>
            </div>
          )}

          {activeTab === 'demo' && hasDemo && (
            <div className="flex flex-col gap-3">
              <div className="text-xs text-ink-soft mb-1 flex items-start gap-1.5">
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
                    className={`p-3.5 rounded-md border text-left cursor-pointer transition-all flex items-center justify-between gap-3 ${
                      isCurrent
                        ? 'bg-brick/5 border-brick text-ink'
                        : 'bg-paper/50 border-hairline hover:border-border hover:bg-paper'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-md flex items-center justify-center font-bold text-sm text-white shrink-0 ${
                          isAdmin ? 'bg-ink' : isProv ? 'bg-ink' : 'bg-brick'
                        }`}
                      >
                        {isAdmin ? 'A' : isProv ? 'M' : 'P'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-ink">{u.full_name}</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                            isAdmin
                              ? 'bg-ink text-white'
                              : isProv
                              ? 'bg-ink text-white'
                              : 'bg-amber-500 text-ink'
                          }`}>
                            {isAdmin ? 'ADMIN' : isProv ? 'MITRA' : 'PELANGGAN'}
                          </span>
                        </div>
                        <span className="text-xs text-ink-soft block mt-0.5">
                          {isProv && u.provider_profile
                            ? u.provider_profile.display_name
                            : u.login_hint || u.email}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isCurrent ? (
                        <span className="text-xs font-bold text-brick flex items-center gap-1">
                          <CheckCircleIcon className="w-4 h-4" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-ink-soft bg-paper px-2.5 py-1 rounded border border-hairline hover:text-ink">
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
                required
              />
              <Input
                label="Kata Sandi"
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi akun"
                required
              />
              <Button type="submit" variant="primary" loading={loading} className="w-full mt-2">
                Masuk ke Akun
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
                required
              />
              <Input
                label="Nomor WhatsApp Aktif"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="Contoh: 081299887766"
                required
              />
              <Input
                label="Email (Opsional)"
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="nama@email.com"
              />
              <Input
                label="Kata Sandi (Minimal 8 Karakter)"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Buat kata sandi akun"
                required
              />

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Daftar Sebagai:</label>
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => setRegRole('buyer')}
                    className={`p-3 rounded-md border cursor-pointer text-center transition-colors ${
                      regRole === 'buyer'
                        ? 'border-brick bg-brick/5 font-bold text-brick'
                        : 'border-hairline bg-paper/50 text-ink-soft'
                    }`}
                  >
                    <ReceiptIcon className="w-5 h-5 mx-auto mb-1" />
                    <span className="text-xs">Pencari Jasa (Pelanggan)</span>
                  </div>
                  <div
                    onClick={() => setRegRole('provider')}
                    className={`p-3 rounded-md border cursor-pointer text-center transition-colors ${
                      regRole === 'provider'
                        ? 'border-brick bg-brick/5 font-bold text-brick'
                        : 'border-hairline bg-paper/50 text-ink-soft'
                    }`}
                  >
                    <StoreIcon className="w-5 h-5 mx-auto mb-1" />
                    <span className="text-xs">Penyedia Jasa (Mitra Kios)</span>
                  </div>
                </div>
              </div>

              <Button type="submit" variant="primary" loading={loading} className="w-full mt-2">
                Daftar Akun Baru
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
