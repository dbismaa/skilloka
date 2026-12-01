import React from 'react';
import { InfoIcon } from './Icons';
import { Button } from './Button';

export const EmptyState = ({
  title = 'Belum ada data',
  description = 'Tidak ada data yang tersedia saat ini.',
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`w-full p-8 sm:p-10 text-center card-surface flex flex-col items-center justify-center gap-3.5 ${className}`}
    >
      <div className="w-11 h-11 rounded-full bg-cream flex items-center justify-center text-sage-muted border border-hairline">
        <InfoIcon className="w-5 h-5" />
      </div>
      <div className="max-w-md flex flex-col gap-1">
        <h3 className="text-base font-semibold text-forest-dark">{title}</h3>
        <p className="text-sm text-sage-muted leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-2">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
