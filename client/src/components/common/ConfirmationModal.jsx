import React from 'react';
import { Button } from './Button';
import { AlertCircleIcon, XIcon } from './Icons';

export const ConfirmationModal = ({
  isOpen = false,
  title = 'Konfirmasi Tindakan',
  message = 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  confirmVariant = 'primary',
  onConfirm,
  onCancel,
  children,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in"
        onClick={onCancel}
      />
      <div className="relative w-full max-w-md bg-white border border-hairline rounded-2xl p-5 sm:p-6 shadow-floating flex flex-col gap-4 animate-modal-in">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-cream border border-hairline text-forest flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-forest-dark">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-sage-muted hover:text-forest-dark hover:bg-cream transition-colors"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {message && <p className="text-sm text-sage-muted leading-relaxed">{message}</p>}
        {children && <div className="w-full">{children}</div>}

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline mt-1">
          <Button variant="secondary" size="md" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} size="md" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
