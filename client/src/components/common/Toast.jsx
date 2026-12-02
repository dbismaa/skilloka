import React from 'react';
import { CheckIcon, AlertCircleIcon, InfoIcon, ClockIcon, XIcon } from './Icons';

export const Toast = ({ toasts = [], onDismiss }) => {
  const getToastConfig = (type) => {
    switch (type) {
      case 'success':
        return {
          icon: CheckIcon,
          borderClass: 'border-leaf/40',
          badgeClass: 'bg-leaf/10 text-leaf',
          title: 'Berhasil',
        };
      case 'error':
        return {
          icon: AlertCircleIcon,
          borderClass: 'border-rust-red/40',
          badgeClass: 'bg-rust-red/10 text-rust-red',
          title: 'Perhatian',
        };
      case 'warning':
        return {
          icon: ClockIcon,
          borderClass: 'border-turmeric/40',
          badgeClass: 'bg-turmeric/10 text-turmeric',
          title: 'Peringatan',
        };
      default:
        return {
          icon: InfoIcon,
          borderClass: 'border-brick/40',
          badgeClass: 'bg-brick/10 text-brick',
          title: 'Info',
        };
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
    >
      {toasts.map((t) => {
        const config = getToastConfig(t.type);
        const IconComponent = config.icon;

        return (
          <div
            key={t.id}
            className={`pointer-events-auto bg-surface border ${config.borderClass} rounded-lg p-3.5 shadow-lg flex items-start gap-3`}
          >
            <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${config.badgeClass}`}>
              <IconComponent className="w-4 h-4" aria-hidden="true" />
            </div>

            <div className="flex-1 flex flex-col gap-0.5 min-w-0">
              <span className="text-xs font-bold text-ink">{t.title || config.title}</span>
              <p className="text-xs text-ink-soft leading-relaxed">{t.message}</p>
            </div>

            <button
              type="button"
              aria-label="Tutup notifikasi"
              onClick={() => onDismiss && onDismiss(t.id)}
              className="p-1 rounded-md text-ink-soft hover:text-ink transition-colors shrink-0"
            >
              <XIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
