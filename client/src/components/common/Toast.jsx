import React from 'react';
import { CheckIcon, AlertCircleIcon, InfoIcon, ClockIcon, XIcon } from './Icons';

const CONFIG = {
  success: { icon: CheckIcon, badge: 'bg-sage-bar text-forest-dark', title: 'Berhasil' },
  error: { icon: AlertCircleIcon, badge: 'bg-red-200 text-red-900', title: 'Perhatian' },
  warning: { icon: ClockIcon, badge: 'bg-amber-200 text-amber-900', title: 'Peringatan' },
  info: { icon: InfoIcon, badge: 'bg-white/15 text-white', title: 'Informasi' },
};

export const Toast = ({ toasts = [], onDismiss }) => {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-5 right-5 sm:right-auto z-[70] flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none" aria-live="polite">
      {toasts.map((t) => {
        const config = CONFIG[t.type] || CONFIG.info;
        const IconComponent = config.icon;
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto bg-forest-dark text-white rounded-xl shadow-floating border border-white/10 p-3.5 flex items-start gap-3 animate-fade-in-up"
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${config.badge}`}>
              <IconComponent className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-sage-bar">{t.title || config.title}</span>
              <p className="text-sm text-white/90 leading-relaxed break-words">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss && onDismiss(t.id)}
              className="p-1.5 -m-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              aria-label="Tutup pemberitahuan"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
