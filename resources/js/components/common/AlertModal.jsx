import React, { useEffect } from 'react';
import { Button } from './Button';
import { AlertCircleIcon, XIcon } from './Icons';

export const AlertModal = ({
  isOpen = false,
  title = 'Perhatian',
  message = '',
  buttonLabel = 'Saya Mengerti',
  variant = 'primary',
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div
        className="fixed inset-0 bg-ink/40 transition-opacity"
        onClick={onClose}
      />
      <div className="relative w-full max-w-sm bg-surface border border-hairline rounded-md p-5 shadow-xl flex flex-col gap-4 animate-in fade-in zoom-in-95">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-paper border border-hairline text-brick flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-ink uppercase tracking-wide">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-ink-soft hover:text-ink transition-colors"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-ink-soft leading-relaxed">{message}</p>

        <div className="flex justify-end pt-2 border-t border-hairline">
          <Button variant={variant} size="sm" onClick={onClose} className="w-full sm:w-auto px-5">
            {buttonLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
