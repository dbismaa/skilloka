import React, { useId } from 'react';
import { Button } from './Button';
import { ModalDialog } from './ModalDialog';
import { AlertCircleIcon, XIcon } from './Icons';

export const AlertModal = ({
  isOpen = false,
  title = 'Perhatian',
  message = '',
  buttonLabel = 'Saya Mengerti',
  variant = 'primary',
  onClose,
}) => {
  const titleId = useId();

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy={titleId}
      maxWidthClass="max-w-sm"
    >
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-paper border border-hairline text-brick flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-4 h-4" aria-hidden="true" />
            </div>
            <h1 id={titleId} className="text-base font-bold text-ink">
              {title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-ink-soft hover:text-ink hover:bg-paper transition-colors"
          >
            <XIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm text-ink-soft leading-relaxed">{message}</p>

        <div className="flex justify-end pt-3 border-t border-hairline">
          <Button variant={variant} size="sm" onClick={onClose} autoFocus className="w-full sm:w-auto px-5">
            {buttonLabel}
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
};
