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
        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md border text-sm font-semibold transition-colors ${
          saved ? 'bg-brick/10 border-brick text-brick' : 'bg-surface border-border text-ink hover:border-brick hover:text-brick'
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
      className={`w-10 h-10 rounded-full flex items-center justify-center bg-surface/95 border border-hairline shadow-sm transition-colors ${
        saved ? 'text-brick' : 'text-ink-soft hover:text-brick'
      } ${className}`}
    >
      <HeartIcon className="w-5 h-5" filled={saved} />
    </button>
  );
};
