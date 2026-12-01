import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';

/** Deretan nomor halaman ringkas: 1 … 4 5 [6] 7 8 … 20 */
function pageWindow(current, last) {
  const pages = new Set([1, last, current - 1, current, current + 1]);
  const list = [...pages].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b);
  const out = [];
  list.forEach((p, i) => {
    if (i > 0 && p - list[i - 1] > 1) out.push('gap-' + p);
    out.push(p);
  });
  return out;
}

export const Pagination = ({ page = 1, lastPage = 1, onChange, disabled = false, className = '' }) => {
  if (lastPage <= 1) return null;
  const base =
    'btn-tactile min-w-[38px] min-h-[38px] px-2 rounded-lg border text-sm font-medium tabular-nums flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed';
  const idle = 'bg-white border-hairline-strong text-forest-dark hover:border-forest hover:text-forest';

  return (
    <nav className={`flex flex-wrap items-center justify-center gap-1.5 ${className}`} aria-label="Navigasi halaman">
      <button type="button" className={`${base} ${idle}`} disabled={disabled || page <= 1} onClick={() => onChange(page - 1)} aria-label="Halaman sebelumnya">
        <ChevronLeftIcon className="w-4 h-4" />
      </button>
      {pageWindow(page, lastPage).map((p) =>
        typeof p === 'string' ? (
          <span key={p} className="px-1 text-sage-muted select-none">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            disabled={disabled}
            aria-current={p === page ? 'page' : undefined}
            onClick={() => p !== page && onChange(p)}
            className={`${base} ${p === page ? 'bg-forest border-forest text-white' : idle}`}
          >
            {p}
          </button>
        )
      )}
      <button type="button" className={`${base} ${idle}`} disabled={disabled || page >= lastPage} onClick={() => onChange(page + 1)} aria-label="Halaman berikutnya">
        <ChevronRightIcon className="w-4 h-4" />
      </button>
    </nav>
  );
};
