import React from 'react';

export const Input = ({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  helperText,
  required = false,
  disabled = false,
  className = '',
  ...props
}) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-forest-dark flex items-center gap-1">
          {label}
          {required && <span className="text-rust-red">*</span>}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        className={`w-full min-h-[42px] px-3.5 py-2 text-sm sm:text-[15px] text-forest-dark bg-white border rounded-lg transition-colors duration-150 placeholder:text-sage-muted/70 focus:bg-white focus-visible:outline-2 focus-visible:outline-forest focus-visible:outline-offset-2 disabled:bg-cream disabled:text-sage-muted disabled:cursor-not-allowed ${
          error ? 'border-rust-red' : 'border-hairline-strong hover:border-forest/40 focus:border-forest'
        } ${className}`}
        {...props}
      />
      {error && <span className="text-sm text-rust-red font-medium">{error}</span>}
      {!error && helperText && <span className="text-xs text-sage-muted">{helperText}</span>}
    </div>
  );
};
