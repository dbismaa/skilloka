import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../common/Button';
import { LockIcon, ShieldCheckIcon } from '../common/Icons';
import { LoadingSkeleton } from '../common/LoadingSkeleton';

const ROLE_LABEL = { buyer: 'Pelanggan', provider: 'Mitra', admin: 'Admin' };

const Gate = ({ icon: Icon, title, children, actions }) => (
  <div className="max-w-md mx-auto my-10 card-surface p-6 sm:p-8 text-center animate-fade-in-up">
    <div className="w-12 h-12 mx-auto rounded-full bg-sage-pastel text-forest flex items-center justify-center">
      <Icon className="w-5 h-5" />
    </div>
    <h1 className="mt-4 text-lg font-semibold text-forest-dark tracking-[-0.015em]">{title}</h1>
    <p className="mt-1.5 text-sm text-sage-muted leading-relaxed">{children}</p>
    <div className="mt-6 flex flex-wrap gap-2 justify-center">{actions}</div>
  </div>
);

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
      <Gate
        icon={LockIcon}
        title="Masuk untuk melanjutkan"
        actions={
          <Button className="w-full" onClick={() => openAuthModal('login')}>
            Masuk / Daftar
          </Button>
        }
      >
        Halaman ini berisi data pribadi Anda. Silakan masuk ke akun terlebih dahulu.
      </Gate>
    );
  }

  if (roles && !roles.some((r) => user.roles?.includes(r) || user.primary_role === r)) {
    const canBecomeProvider = roles.includes('provider') && user.primary_role === 'buyer';
    return (
      <Gate
        icon={ShieldCheckIcon}
        title={`Halaman khusus ${roles.map((r) => ROLE_LABEL[r]).join(' / ')}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate && onNavigate('/')}>
              Ke Beranda
            </Button>
            {canBecomeProvider ? (
              <Button onClick={() => onNavigate && onNavigate('/akun')}>Daftar sebagai Mitra</Button>
            ) : (
              <Button onClick={() => openAuthModal('login')}>Ganti Akun</Button>
            )}
          </>
        }
      >
        Anda masuk sebagai {ROLE_LABEL[user.primary_role]}.{' '}
        {canBecomeProvider
          ? 'Halaman ini untuk mitra penyedia jasa. Anda bisa mendaftar sebagai mitra dari halaman Akun.'
          : 'Akun ini tidak memiliki akses ke halaman tersebut.'}
      </Gate>
    );
  }

  return children;
};
