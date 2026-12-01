import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { PhotoPreviewModal } from '../../components/common/PhotoPreviewModal';
import { ChevronLeftIcon, ChevronRightIcon, PhotoIcon, XIcon } from '../../components/common/Icons';
import { fetchAdminList } from '../../api/admin';

/**
 * Daftar admin berpaginasi dengan filter status.
 * `reload()` memuat ulang halaman aktif tanpa mengosongkan daftar yang sedang tampil.
 */
export const usePagedList = (resource, initialStatus = 'all') => {
  const [query, setQuery] = useState({ status: initialStatus, page: 1, nonce: 0 });
  const [state, setState] = useState({ loading: true, error: null, rows: [], meta: null });

  useEffect(() => {
    let cancelled = false;
    fetchAdminList(resource, { status: query.status, page: query.page })
      .then((result) => {
        if (cancelled) return;
        const rows = Array.isArray(result?.data) ? result.data : [];
        const lastPage = result?.last_page || 1;
        if (rows.length === 0 && query.page > lastPage) {
          setQuery((q) => ({ ...q, page: lastPage }));
          return;
        }
        setState({ loading: false, error: null, rows, meta: result });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({ loading: false, error: err.message, rows: [], meta: null });
      });
    return () => {
      cancelled = true;
    };
  }, [resource, query]);

  const begin = () => setState((s) => ({ ...s, loading: true, error: null }));

  const setStatus = useCallback((status) => {
    begin();
    setQuery((q) => ({ status, page: 1, nonce: q.nonce + 1 }));
  }, []);

  const setPage = useCallback((page) => {
    begin();
    setQuery((q) => ({ ...q, page, nonce: q.nonce + 1 }));
  }, []);

  const reload = useCallback(() => {
    begin();
    setQuery((q) => ({ ...q, nonce: q.nonce + 1 }));
  }, []);

  return {
    ...state,
    status: query.status,
    page: state.meta?.current_page || query.page,
    lastPage: state.meta?.last_page || 1,
    total: state.meta?.total ?? 0,
    setStatus,
    setPage,
    reload,
  };
};

const pillTones = {
  neutral: 'bg-cream text-sage-muted border-hairline',
  success: 'bg-leaf/10 text-leaf border-leaf/25',
  warning: 'bg-turmeric/10 text-turmeric border-turmeric/25',
  danger: 'bg-rust-red/10 text-rust-red border-rust-red/25',
};

export const Pill = ({ tone = 'neutral', children, className = '' }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${
      pillTones[tone] || pillTones.neutral
    } ${className}`}
  >
    {children}
  </span>
);

/** Pill status dari peta { nilai: { label, tone } }; nilai tak dikenal ditampilkan apa adanya. */
export const StatusBadge = ({ map, value }) => {
  const entry = map[value];
  return <Pill tone={entry?.tone}>{entry?.label || value || '-'}</Pill>;
};

export const FilterBar = ({ label = 'Status', value, onChange, options, total, loading, unit = 'data' }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <label className="flex items-center gap-2 text-xs font-medium text-forest-dark">
      <span className="shrink-0">{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[38px] w-full sm:w-auto px-3 py-1.5 text-xs bg-white border border-hairline-strong rounded-lg font-medium text-forest-dark focus:border-forest"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
    <span className="text-xs text-sage-muted tabular-nums" aria-live="polite">
      {loading ? 'Memuat...' : `${total} ${unit}`}
    </span>
  </div>
);

export const Pagination = ({ page, lastPage, onChange, disabled }) => {
  if (lastPage <= 1) return null;
  return (
    <nav className="flex items-center justify-between gap-3 pt-1" aria-label="Navigasi halaman">
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeftIcon className="w-4 h-4" />
        <span>Sebelumnya</span>
      </Button>
      <span className="text-xs text-sage-muted tabular-nums whitespace-nowrap">
        Halaman {page} dari {lastPage}
      </span>
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled || page >= lastPage}
        onClick={() => onChange(page + 1)}
      >
        <span>Berikutnya</span>
        <ChevronRightIcon className="w-4 h-4" />
      </Button>
    </nav>
  );
};

export const PanelSkeleton = ({ rows = 4 }) => (
  <div className="flex flex-col gap-3" aria-busy="true">
    {Array.from({ length: rows }).map((_, idx) => (
      <div key={idx} className="card-surface p-4 flex flex-col gap-2 animate-pulse">
        <div className="w-1/3 h-4 bg-sage-pastel/70 rounded" />
        <div className="w-2/3 h-3 bg-sage-pastel/50 rounded" />
        <div className="w-1/2 h-3 bg-sage-pastel/50 rounded" />
      </div>
    ))}
  </div>
);

/**
 * Kerangka umum panel daftar: filter, galat, kerangka muat, kondisi kosong, paginasi.
 * `empty` berupa { title, description }.
 */
export const ListPanel = ({ list, filter, empty, children }) => (
  <div className="flex flex-col gap-4">
    {filter}
    {list.error ? (
      <ErrorState title="Gagal Memuat Data" message={list.error} onRetry={list.reload} />
    ) : list.loading && list.rows.length === 0 ? (
      <PanelSkeleton />
    ) : list.rows.length === 0 ? (
      <div className="card-surface p-10 text-center flex flex-col items-center gap-2">
        <h3 className="text-base font-semibold text-forest-dark">{empty.title}</h3>
        <p className="text-xs text-sage-muted max-w-md">{empty.description}</p>
      </div>
    ) : (
      <div className={list.loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>{children}</div>
    )}
    <Pagination page={list.page} lastPage={list.lastPage} onChange={list.setPage} disabled={list.loading} />
  </div>
);

export const Modal = ({ title, subtitle, onClose, busy = false, children, maxWidth = 'max-w-lg' }) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-forest-dark/55 backdrop-blur-[2px] animate-backdrop-in" onClick={() => !busy && onClose()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative w-full ${maxWidth} max-h-[90vh] overflow-y-auto bg-white border border-hairline rounded-2xl shadow-floating p-5 sm:p-6 flex flex-col gap-4 z-10 animate-modal-in`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-forest-dark">{title}</h3>
            {subtitle && <p className="text-xs text-sage-muted mt-0.5 break-words">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup"
            className="p-1 rounded-lg text-sage-muted hover:text-forest-dark hover:bg-cream disabled:opacity-50 transition-colors"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const ModalActions = ({ onCancel, busy, submitLabel, submitDisabled = false, cancelLabel = 'Batal' }) => (
  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-sage-pastel">
    <Button variant="secondary" size="sm" type="button" disabled={busy} onClick={onCancel}>
      {cancelLabel}
    </Button>
    <Button variant="primary" size="sm" type="submit" loading={busy} disabled={submitDisabled}>
      {submitLabel}
    </Button>
  </div>
);

export const NoteField = ({ id, label, value, onChange, placeholder, maxLength, minLength, required = false, rows = 4, hint }) => (
  <div className="flex flex-col gap-1">
    <label htmlFor={id} className="text-xs font-bold text-forest-dark">
      {label}
    </label>
    <textarea
      id={id}
      rows={rows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      minLength={minLength}
      required={required}
      className="w-full p-2.5 text-sm bg-cream border border-sage-pastel rounded resize-none text-forest-dark"
    />
    <div className="flex items-start justify-between gap-3 text-[11px] text-sage-muted">
      <span>{hint}</span>
      {maxLength && (
        <span className="tabular-nums shrink-0">
          {value.length}/{maxLength}
        </span>
      )}
    </div>
  </div>
);

export const RadioCards = ({ legend, name, value, onChange, options }) => (
  <fieldset className="flex flex-col gap-1.5">
    <legend className="text-xs font-bold text-forest-dark mb-1.5">{legend}</legend>
    {options.map((opt) => (
      <label
        key={opt.value}
        className={`flex items-start gap-2.5 p-2.5 rounded border cursor-pointer text-xs ${
          value === opt.value ? 'border-forest bg-cream' : 'border-sage-pastel bg-white hover:bg-cream'
        }`}
      >
        <input
          type="radio"
          name={name}
          value={opt.value}
          checked={value === opt.value}
          onChange={() => onChange(opt.value)}
          required
          className="mt-0.5 accent-forest"
        />
        <span className="flex flex-col">
          <span className="font-semibold text-forest-dark">{opt.label}</span>
          {opt.description && <span className="text-sage-muted">{opt.description}</span>}
        </span>
      </label>
    ))}
  </fieldset>
);

/** State pratinjau foto + modal siap pakai untuk satu panel. */
export const usePhotoPreview = () => {
  const [photo, setPhoto] = useState(null);
  const element = (
    <PhotoPreviewModal
      isOpen={Boolean(photo)}
      onClose={() => setPhoto(null)}
      photoUrl={photo?.url}
      title={photo?.title}
      caption={photo?.caption}
      roleText={photo?.roleText}
    />
  );
  return [setPhoto, element];
};

export const PhotoThumb = ({ url, label, onOpen, className = 'w-20 h-20' }) => {
  const [failed, setFailed] = useState(false);

  if (!url || failed) {
    return (
      <div
        className={`${className} shrink-0 rounded border border-sage-pastel bg-cream flex flex-col items-center justify-center gap-1 text-sage-muted p-1 text-center`}
      >
        <PhotoIcon className="w-5 h-5" />
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" className="text-[10px] font-semibold text-forest underline">
            Buka berkas
          </a>
        ) : (
          <span className="text-[10px]">Tanpa berkas</span>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Perbesar ${label}`}
      className={`${className} shrink-0 rounded border border-sage-pastel bg-cream overflow-hidden hover:border-forest transition-colors`}
    >
      <img src={url} alt={label} loading="lazy" onError={() => setFailed(true)} className="w-full h-full object-cover" />
    </button>
  );
};
