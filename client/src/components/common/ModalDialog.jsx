import React, { useEffect, useRef } from 'react';

/**
 * Wrapper native <dialog> modal:
 * - Memakai showModal() (top-layer, focus containment, Esc, dan inert otomatis).
 * - Mendukung closedby="any" dengan fallback posisi pointer untuk browser tanpa closedBy (mis. Safari).
 */
export const ModalDialog = ({
  isOpen,
  onClose,
  labelledBy,
  label,
  dismissible = true,
  maxWidthClass = 'max-w-lg',
  className = '',
  children,
}) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (onClose) onClose();
    };

    const handleCancel = (e) => {
      if (!dismissible) {
        e.preventDefault();
      }
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);

    // Fallback light-dismiss untuk browser yang belum mendukung atribut closedby (mis. Safari)
    let cleanupFallback = null;
    if (dismissible && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onPointerDown = (e) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      if (cleanupFallback) cleanupFallback();
    };
  }, [dismissible, onClose]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      closedby={dismissible ? 'any' : 'none'}
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : label}
      className={`skilloka-dialog w-full ${maxWidthClass} ${className}`}
    >
      {children}
    </dialog>
  );
};
