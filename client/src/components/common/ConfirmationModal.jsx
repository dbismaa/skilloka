import React, { useId } from 'react';
import { Button } from './Button';
import { ModalDialog } from './ModalDialog';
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
  const titleId = useId();

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onCancel}
      labelledBy={titleId}
      maxWidthClass="max-w-md"
    >
      <div className="p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-paper border border-hairline text-brick flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 id={titleId} className="text-base font-bold text-ink">
              {title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-ink-soft hover:text-ink hover:bg-paper transition-colors"
          >
            <XIcon className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {message && <p className="text-sm text-ink-soft leading-relaxed">{message}</p>}
        {children && <div className="w-full">{children}</div>}

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline mt-1">
          <Button variant="secondary" size="md" onClick={onCancel} autoFocus>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} size="md" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
};
