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
        <label htmlFor={selectId} className="text-sm font-medium text-forest-dark flex items-center gap-1">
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
          className={`w-full min-h-[42px] pl-3.5 pr-10 py-2 text-sm sm:text-[15px] text-forest-dark bg-white border rounded-lg appearance-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-forest focus-visible:outline-offset-2 disabled:bg-cream disabled:text-sage-muted disabled:cursor-not-allowed ${
            error ? 'border-rust-red' : 'border-hairline-strong hover:border-forest/40 focus:border-forest'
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
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-sage-muted">
          <ChevronDownIcon className="w-4 h-4" />
        </div>
      </div>
      {error && <span className="text-sm text-rust-red font-medium">{error}</span>}
      {!error && helperText && <span className="text-xs text-sage-muted">{helperText}</span>}
    </div>
  );
};
