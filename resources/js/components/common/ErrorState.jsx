import React from 'react';
import { AlertCircleIcon } from './Icons';
import { Button } from './Button';

export const ErrorState = ({
  title = 'Terjadi Kesalahan',
  message = 'Tidak dapat memuat data. Silakan coba kembali nanti.',
  retryLabel = 'Coba Lagi',
  onRetry,
  className = '',
}) => {
  return (
    <div
      className={`w-full p-6 sm:p-8 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row items-start sm:items-center gap-4 ${className}`}
    >
      <div className="w-10 h-10 rounded-full bg-rust-red/10 text-rust-red flex items-center justify-center shrink-0 border border-rust-red/20">
        <AlertCircleIcon className="w-5 h-5" />
      </div>
      <div className="flex-1 flex flex-col gap-1">
        <h4 className="text-base font-bold text-ink">{title}</h4>
        <p className="text-sm text-ink-soft">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0 mt-2 sm:mt-0">
          {retryLabel}
        </Button>
      )}
    </div>
  );
};
