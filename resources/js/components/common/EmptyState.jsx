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
      className={`w-full p-8 sm:p-12 text-center bg-surface border border-hairline rounded-md flex flex-col items-center justify-center gap-4 ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-paper flex items-center justify-center text-ink-soft border border-hairline">
        <InfoIcon className="w-6 h-6" />
      </div>
      <div className="max-w-md flex flex-col gap-1.5">
        <h3 className="text-lg font-bold text-ink">{title}</h3>
        <p className="text-sm text-ink-soft leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-2">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
