import React, { useState } from 'react';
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

export const AuthModal = ({ isOpen, onClose, initialTab = 'demo', onNavigate }) => {
  const { demoUsers, switchUser, login, register, user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loginIdentifier, setLoginIdentifier] = useState('081234567890');
  const [password, setPassword] = useState('password');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState('buyer');

  if (!isOpen) return null;

  const handleQuickSwitch = (targetUser) => {
    switchUser(targetUser);
    toast.success(`Beralih akun ke: ${targetUser.full_name} (${targetUser.primary_role === 'provider' ? 'Mitra' : targetUser.primary_role === 'admin' ? 'Admin' : 'Pelanggan'})`);
    onClose();

    if (onNavigate) {
      if (targetUser.primary_role === 'provider') {
        onNavigate('/mitra');
      } else if (targetUser.primary_role === 'admin') {
        onNavigate('/admin');
      } else {
        onNavigate('/');
      }
    }
  };

  const handleManualLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const loggedUser = await login(loginIdentifier, password);
      toast.success(`Selamat datang kembali, ${loggedUser.full_name}!`);
      onClose();

      if (onNavigate) {
        if (loggedUser.primary_role === 'provider') {
          onNavigate('/mitra');
        } else if (loggedUser.primary_role === 'admin') {
          onNavigate('/admin');
        } else {
          onNavigate('/');
        }
      }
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
        password: regPassword,
        role: regRole,
      });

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
            <h2 className="text-lg font-bold text-ink">Masuk / Kelola Akun</h2>
            <p className="text-xs text-ink-soft">Pilih akun simulasi untuk pengujian atau masuk akun mandiri.</p>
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
          <button
            type="button"
            onClick={() => { setActiveTab('demo'); setErrorMsg(''); }}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'demo'
                ? 'border-brick text-brick'
                : 'border-transparent text-ink-soft hover:text-ink'
            }`}
          >
            Pilih Akun Demo (1-Klik)
          </button>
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

          {activeTab === 'demo' && (
            <div className="flex flex-col gap-3">
              <div className="text-xs text-ink-soft mb-1">
                Akun aktif saat ini: <strong className="text-ink">{user?.full_name}</strong> ({user?.phone})
              </div>

              {demoUsers.map((u) => {
                const isCurrent = user?.id === u.id;
                const isProv = u.primary_role === 'provider';
                const isAdmin = u.primary_role === 'admin';

                return (
                  <div
                    key={u.id}
                    onClick={() => handleQuickSwitch(u)}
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
                            : u.primary_address
                            ? u.primary_address.full_address
                            : u.phone}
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
                          Pilih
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
                required
              />
              <Input
                label="Kata Sandi"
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
                label="Kata Sandi (Minimal 6 Karakter)"
                type="password"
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
