import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../common/Button';
import { LockIcon, ShieldCheckIcon } from '../common/Icons';
import { LoadingSkeleton } from '../common/LoadingSkeleton';

const ROLE_LABEL = { buyer: 'Pelanggan', provider: 'Mitra', admin: 'Admin' };

/**
 * Penjaga halaman: menampilkan anak hanya bila pengguna sudah login dan perannya sesuai.
 * Ini hanya untuk pengalaman pengguna — keamanan sebenarnya tetap dicek di REST API (401/403).
 */
export const AccessGate = ({ roles, children, onNavigate }) => {
  const { user, authLoading, openAuthModal } = useAuth();

  if (authLoading) {
    return <LoadingSkeleton />;
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-10 bg-surface border border-hairline rounded-lg p-8 text-center">
        <div className="w-12 h-12 mx-auto rounded-lg bg-brick/10 text-brick flex items-center justify-center">
          <LockIcon className="w-6 h-6" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-ink">Masuk untuk melanjutkan</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Halaman ini berisi data pribadi Anda. Silakan masuk ke akun terlebih dahulu.
        </p>
        <Button className="mt-5 w-full" onClick={() => openAuthModal('login')}>
          Masuk / Daftar
        </Button>
      </div>
    );
  }

  if (roles && !roles.some((r) => user.roles?.includes(r) || user.primary_role === r)) {
    return (
      <div className="max-w-md mx-auto my-10 bg-surface border border-hairline rounded-lg p-8 text-center">
        <div className="w-12 h-12 mx-auto rounded-lg bg-hairline text-ink-soft flex items-center justify-center">
          <ShieldCheckIcon className="w-6 h-6" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-ink">Halaman khusus {roles.map((r) => ROLE_LABEL[r]).join(' / ')}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Anda masuk sebagai {ROLE_LABEL[user.primary_role]}.{' '}
          {roles.includes('provider') && user.primary_role === 'buyer'
            ? 'Halaman ini untuk mitra penyedia jasa. Anda bisa mendaftar sebagai mitra dari halaman Akun.'
            : 'Akun ini tidak memiliki akses ke halaman tersebut.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-2 justify-center">
          <Button variant="secondary" onClick={() => onNavigate && onNavigate('/')}>Ke Beranda</Button>
          {roles.includes('provider') && user.primary_role === 'buyer' ? (
            <Button onClick={() => onNavigate && onNavigate('/akun')}>Daftar sebagai Mitra</Button>
          ) : (
            <Button onClick={() => openAuthModal('login')}>Ganti Akun</Button>
          )}
        </div>
      </div>
    );
  }

  return children;
};
