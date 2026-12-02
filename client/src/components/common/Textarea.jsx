import React, { useId } from 'react';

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
  const generatedId = useId();
  const textareaId = id || generatedId;
  const feedbackId = `${textareaId}-feedback`;
  const hasFeedback = Boolean(error || helperText);

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label htmlFor={textareaId} className="text-sm font-semibold text-ink flex items-center gap-1">
          <span>{label}</span>
          {required && (
            <span className="text-rust-red" aria-hidden="true">
              *
            </span>
          )}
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
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={hasFeedback ? feedbackId : undefined}
        className={`w-full px-3.5 py-2.5 text-base text-ink bg-surface border rounded-lg transition-colors duration-150 placeholder:text-ink-soft/60 focus:bg-surface disabled:bg-paper disabled:text-ink-soft disabled:cursor-not-allowed ${
          error ? 'border-rust-red' : 'border-border focus:border-brick'
        } ${className}`}
        {...props}
      />
      {error && (
        <span id={feedbackId} role="alert" className="text-xs text-rust-red font-medium">
          {error}
        </span>
      )}
      {!error && helperText && (
        <span id={feedbackId} className="text-xs text-ink-soft">
          {helperText}
        </span>
      )}
    </div>
  );
};
