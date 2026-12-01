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
        className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in"
        onClick={onClose}
      />
      <div className="relative w-full max-w-sm bg-white border border-hairline rounded-2xl shadow-floating p-5 flex flex-col gap-4 animate-modal-in">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-cream border border-hairline text-forest flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-forest-dark">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-sage-muted hover:text-forest-dark hover:bg-cream transition-colors"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-sage-muted leading-relaxed">{message}</p>

        <div className="flex justify-end pt-3 border-t border-hairline">
          <Button variant={variant} size="sm" onClick={onClose} className="w-full sm:w-auto px-5">
            {buttonLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
