import React from 'react';
import { ChevronDownIcon } from './Icons';

export const Select = ({
  id,
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Pilih salah satu',
  error,
  helperText,
  required = false,
  disabled = false,
  className = '',
  ...props
}) => {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-sm font-semibold text-ink flex items-center gap-1">
          {label}
          {required && <span className="text-rust-red">*</span>}
        </label>
      )}
      <div className="relative w-full">
        <select
          id={selectId}
          value={value}
          onChange={onChange}
          disabled={disabled}
          required={required}
          className={`w-full min-h-[44px] pl-3.5 pr-10 py-2.5 text-base text-ink bg-surface border rounded-md appearance-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2 disabled:bg-paper disabled:text-ink-soft disabled:cursor-not-allowed ${
            error ? 'border-rust-red' : 'border-border focus:border-brick'
          } ${className}`}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-ink-soft">
          <ChevronDownIcon className="w-4 h-4" />
        </div>
      </div>
      {error && <span className="text-sm text-rust-red font-medium">{error}</span>}
      {!error && helperText && <span className="text-xs text-ink-soft">{helperText}</span>}
    </div>
  );
};
