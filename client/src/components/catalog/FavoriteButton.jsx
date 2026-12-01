import React, { useEffect, useState } from 'react';
import { HeartIcon } from '../common/Icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { setFavorite } from '../../api/catalog';

/**
 * Tombol simpan layanan (favorit). Perubahan langsung terlihat lalu dikirim ke server;
 * bila gagal, tampilan dikembalikan. Pengunjung yang belum masuk diarahkan ke login.
 */
export const FavoriteButton = ({ serviceId, initial = false, onChange, variant = 'icon', className = '' }) => {
  const { user, openAuthModal } = useAuth();
  const toast = useToast();
  const [saved, setSaved] = useState(Boolean(initial));
  const [busy, setBusy] = useState(false);

  useEffect(() => setSaved(Boolean(initial)), [initial, serviceId]);

  const toggle = async (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (!user) {
      toast.info ? toast.info('Masuk dulu untuk menyimpan layanan.') : toast.error('Masuk dulu untuk menyimpan layanan.');
      openAuthModal('login');
      return;
    }
    if (busy) return;
    const next = !saved;
    setSaved(next);
    setBusy(true);
    try {
      await setFavorite(serviceId, next);
      if (onChange) onChange(next);
    } catch (err) {
      setSaved(!next);
      toast.error(err.message || 'Gagal memperbarui layanan tersimpan.');
    } finally {
      setBusy(false);
    }
  };

  const label = saved ? 'Hapus dari layanan tersimpan' : 'Simpan layanan';

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={saved}
        className={`btn-tactile inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-lg border text-sm font-medium ${
          saved ? 'bg-forest/10 border-forest text-forest' : 'bg-white border-hairline-strong text-forest-dark hover:border-forest hover:text-forest'
        } ${className}`}
      >
        <HeartIcon className="w-4 h-4" filled={saved} />
        <span>{saved ? 'Tersimpan' : 'Simpan'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={label}
      title={label}
      className={`btn-tactile w-9 h-9 rounded-full flex items-center justify-center bg-white/95 border border-hairline shadow-xs ${
        saved ? 'text-forest' : 'text-sage-muted hover:text-forest'
      } ${className}`}
    >
      <HeartIcon className="w-4 h-4" filled={saved} />
    </button>
  );
};
