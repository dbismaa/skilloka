import React from 'react';
import { CheckIcon, AlertCircleIcon, InfoIcon, ClockIcon, XIcon } from './Icons';

export const Toast = ({ toasts = [], onDismiss }) => {
  if (!toasts || toasts.length === 0) return null;

  const getToastConfig = (type) => {
    switch (type) {
      case 'success':
        return {
          icon: CheckIcon,
          borderClass: 'border-leaf/50',
          badgeClass: 'bg-leaf/10 text-leaf',
          title: 'Berhasil',
        };
      case 'error':
        return {
          icon: AlertCircleIcon,
          borderClass: 'border-rust-red/50',
          badgeClass: 'bg-rust-red/10 text-rust-red',
          title: 'Perhatian',
        };
      case 'warning':
        return {
          icon: ClockIcon,
          borderClass: 'border-turmeric/50',
          badgeClass: 'bg-turmeric/10 text-turmeric',
          title: 'Peringatan',
        };
      default:
        return {
          icon: InfoIcon,
          borderClass: 'border-brick/50',
          badgeClass: 'bg-brick/10 text-brick',
          title: 'Informasi',
        };
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none select-none">
      {toasts.map((t) => {
        const config = getToastConfig(t.type);
        const IconComponent = config.icon;

        return (
          <div
            key={t.id}
            className={`pointer-events-auto bg-surface border ${config.borderClass} rounded-md p-3.5 shadow-md flex items-start gap-3 transition-all duration-200 animate-in fade-in slide-in-from-bottom-2`}
          >
            <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${config.badgeClass}`}>
              <IconComponent className="w-4 h-4" />
            </div>

            <div className="flex-1 flex flex-col gap-0.5">
              <span className="text-xs font-bold text-ink uppercase tracking-wider">
                {t.title || config.title}
              </span>
              <p className="text-xs text-ink-soft leading-relaxed">{t.message}</p>
            </div>

            <button
              type="button"
              onClick={() => onDismiss && onDismiss(t.id)}
              className="p-1 rounded text-ink-soft hover:text-ink transition-colors shrink-0"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
