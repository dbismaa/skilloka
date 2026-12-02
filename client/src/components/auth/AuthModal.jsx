import React, { useState, useEffect, useId } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { ModalDialog } from '../common/ModalDialog';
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
  const titleId = useId();

  // Gunakan tab 'demo' hanya bila server menyediakan akun demo (ENABLE_DEMO_AUTH=true).
  // Bila tidak, default ke 'login'.
  const resolvedInitialTab = initialTab === 'demo' && demoUsers.length === 0 ? 'login' : initialTab;

  const [activeTab, setActiveTab] = useState(resolvedInitialTab);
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

  useEffect(() => {
    if (isOpen) {
      setActiveTab(resolvedInitialTab);
      setErrorMsg('');
    }
  }, [isOpen, resolvedInitialTab]);

  const goHomeFor = (u) => {
    if (!onNavigate) return;
    if (u.primary_role === 'provider') onNavigate('/mitra');
    else if (u.primary_role === 'admin') onNavigate('/admin');
    else onNavigate('/');
  };

  const handleQuickSwitch = async (targetUser) => {
    setErrorMsg('');
    setSwitchingId(targetUser.id);
    try {
      const loggedUser = await switchUser(targetUser);
      toast.success(
        `Masuk sebagai ${loggedUser.full_name} (${
          loggedUser.primary_role === 'provider' ? 'Mitra' : loggedUser.primary_role === 'admin' ? 'Admin' : 'Pelanggan'
        })`
      );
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
      toast.success(`Selamat datang kembali, ${loggedUser.full_name}.`);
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
      toast.success(`Akun ${newUser.full_name} berhasil dibuat.`);
      onClose();
      goHomeFor(newUser);
    } catch (err) {
      setErrorMsg(err.message || 'Pendaftaran akun gagal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy={titleId}
      maxWidthClass="max-w-lg"
      className="overflow-hidden"
    >
      <div className="flex flex-col max-h-[88dvh]">
        <div className="p-4 sm:p-5 border-b border-hairline flex items-center justify-between bg-paper/50">
          <div>
            <h1 id={titleId} className="text-lg font-bold text-ink">
              {user ? 'Kelola Akun' : 'Masuk atau Daftar'}
            </h1>
            <p className="text-xs text-ink-soft">
              {user ? 'Ganti akun uji atau keluar dari sesi aktif.' : 'Pilih akun uji cepat atau masuk dengan nomor WhatsApp / email.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog akun"
            className="p-1.5 text-ink-soft hover:text-ink hover:bg-hairline/60 rounded-md transition-colors"
          >
            <XIcon className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex border-b border-hairline bg-paper/30 px-4 pt-2 gap-2 overflow-x-auto">
          {[
            ...(demoUsers.length > 0 ? [{ id: 'demo', label: 'Akun Uji Cepat' }] : []),
            { id: 'login', label: 'Masuk Sandi' },
            { id: 'register', label: 'Daftar Baru' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setErrorMsg('');
              }}
              aria-current={activeTab === tab.id ? 'true' : undefined}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-brick text-brick'
                  : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {errorMsg && (
            <div role="alert" className="mb-4 p-3 rounded-md bg-rust-red/10 border border-rust-red/30 text-rust-red text-xs flex items-center gap-2">
              <AlertCircleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {user && (
            <div className="mb-4 p-3 rounded-lg border border-hairline bg-paper/60 flex items-center justify-between gap-3">
              <div className="text-xs text-ink-soft min-w-0">
                Sedang masuk sebagai <strong className="text-ink">{user.full_name}</strong>
                <span className="block truncate">{user.email || user.phone}</span>
              </div>
              <Button type="button" variant="secondary" size="sm" loading={loading} onClick={handleLogout}>
                Keluar
              </Button>
            </div>
          )}

          {activeTab === 'demo' && (
            <div className="flex flex-col gap-2.5">
              <div className="text-xs text-ink-soft mb-1 flex items-start gap-1.5">
                <LockIcon className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                <span>Pilih akun di bawah untuk masuk langsung ke mode demonstrasi.</span>
              </div>

              {demoUsers.map((u) => {
                const isCurrent = user?.id === u.id;
                const isProv = u.primary_role === 'provider';
                const isAdmin = u.primary_role === 'admin';

                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={Boolean(switchingId) || isCurrent}
                    onClick={() => handleQuickSwitch(u)}
                    className={`w-full p-3.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-3 ${
                      isCurrent
                        ? 'bg-brick/5 border-brick text-ink cursor-default'
                        : 'bg-paper/40 border-hairline hover:border-border hover:bg-paper cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-md flex items-center justify-center font-bold text-sm text-white shrink-0 ${
                          isAdmin || isProv ? 'bg-ink' : 'bg-brick'
                        }`}
                      >
                        {isAdmin ? 'A' : isProv ? 'M' : 'P'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-ink">{u.full_name}</span>
                          <span
                            className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                              isAdmin || isProv ? 'bg-ink text-white' : 'bg-brick/15 text-brick'
                            }`}
                          >
                            {isAdmin ? 'Admin' : isProv ? 'Mitra' : 'Pelanggan'}
                          </span>
                        </div>
                        <span className="text-xs text-ink-soft block mt-0.5 truncate">
                          {isProv && u.provider_profile
                            ? u.provider_profile.display_name
                            : u.login_hint || u.email}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isCurrent ? (
                        <span className="text-xs font-semibold text-brick flex items-center gap-1">
                          <CheckCircleIcon className="w-4 h-4" aria-hidden="true" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-ink-soft bg-surface px-2.5 py-1 rounded border border-hairline">
                          {switchingId === u.id ? 'Masuk...' : 'Masuk'}
                        </span>
                      )}
                    </div>
                  </button>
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
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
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
                placeholder="Nama lengkap Anda"
                autoComplete="name"
                autoFocus
                required
              />
              <Input
                label="Nomor WhatsApp Aktif"
                type="tel"
                inputMode="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="Contoh: 081299887766"
                autoComplete="tel"
                required
              />
              <Input
                label="Email (Opsional)"
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="nama@email.com"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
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

              <fieldset className="flex flex-col gap-2">
                <legend className="text-xs font-semibold text-ink mb-1">Daftar Sebagai</legend>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`p-3 rounded-lg border cursor-pointer text-center transition-colors flex flex-col items-center gap-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brick has-[:focus-visible]:outline-offset-2 ${
                      regRole === 'buyer'
                        ? 'border-brick bg-brick/5 font-semibold text-brick'
                        : 'border-hairline bg-paper/50 text-ink-soft hover:border-border'
                    }`}
                  >
                    <input
                      type="radio"
                      name="register_role"
                      value="buyer"
                      checked={regRole === 'buyer'}
                      onChange={() => setRegRole('buyer')}
                      className="visually-hidden"
                    />
                    <ReceiptIcon className="w-5 h-5" aria-hidden="true" />
                    <span className="text-xs">Pencari Jasa</span>
                  </label>
                  <label
                    className={`p-3 rounded-lg border cursor-pointer text-center transition-colors flex flex-col items-center gap-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brick has-[:focus-visible]:outline-offset-2 ${
                      regRole === 'provider'
                        ? 'border-brick bg-brick/5 font-semibold text-brick'
                        : 'border-hairline bg-paper/50 text-ink-soft hover:border-border'
                    }`}
                  >
                    <input
                      type="radio"
                      name="register_role"
                      value="provider"
                      checked={regRole === 'provider'}
                      onChange={() => setRegRole('provider')}
                      className="visually-hidden"
                    />
                    <StoreIcon className="w-5 h-5" aria-hidden="true" />
                    <span className="text-xs">Penyedia Jasa</span>
                  </label>
                </div>
              </fieldset>

              <Button type="submit" variant="primary" loading={loading} className="w-full mt-2">
                Daftar Akun Baru
              </Button>
            </form>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};
