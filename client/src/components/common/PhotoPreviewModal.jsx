import React, { useId } from 'react';
import { ModalDialog } from './ModalDialog';
import { Button } from './Button';
import { XIcon } from './Icons';

export const PhotoPreviewModal = ({ isOpen, onClose, photoUrl, title, caption, roleText }) => {
  const titleId = useId();

  if (!photoUrl) return null;

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy={titleId}
      maxWidthClass="max-w-2xl"
    >
      <div className="p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between border-b border-hairline pb-3 gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-brick">
              {roleText || 'Pratinjau Bukti Pengerjaan'}
            </span>
            <h1 id={titleId} className="text-base font-bold text-ink">
              {title || 'Dokumentasi Visual Lapangan'}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="text-ink-soft hover:text-ink p-1.5 rounded-md hover:bg-paper transition-colors"
          >
            <XIcon className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="w-full max-h-[65dvh] overflow-hidden flex items-center justify-center bg-paper border border-hairline rounded-md">
          <img
            src={photoUrl}
            alt={title || 'Pratinjau foto bukti pengerjaan'}
            className="max-h-[62dvh] w-auto max-w-full object-contain"
          />
        </div>

        {caption && (
          <div className="p-3 bg-paper border border-hairline rounded-md text-xs text-ink space-y-1">
            <span className="font-semibold text-ink-soft block">Keterangan teknis</span>
            <p className="text-ink">{caption}</p>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <Button variant="secondary" size="sm" onClick={onClose} autoFocus>
            Tutup Pratinjau
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
};
