import React from 'react';

export const Textarea = ({
  id,
  label,
  value,
  onChange,
  rows = 4,
  placeholder,
  error,
  helperText,
  required = false,
  disabled = false,
  className = '',
  ...props
}) => {
  const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label htmlFor={textareaId} className="text-sm font-semibold text-ink flex items-center gap-1">
          {label}
          {required && <span className="text-rust-red">*</span>}
        </label>
      )}
      <textarea
        id={textareaId}
        value={value}
        onChange={onChange}
        rows={rows}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        className={`w-full px-3.5 py-2.5 text-base text-ink bg-surface border rounded-md transition-colors duration-150 placeholder:text-ink-soft/60 focus:bg-surface focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2 disabled:bg-paper disabled:text-ink-soft disabled:cursor-not-allowed ${
          error ? 'border-rust-red' : 'border-border focus:border-brick'
        } ${className}`}
        {...props}
      />
      {error && <span className="text-sm text-rust-red font-medium">{error}</span>}
      {!error && helperText && <span className="text-xs text-ink-soft">{helperText}</span>}
    </div>
  );
};
