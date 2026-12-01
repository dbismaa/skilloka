import React from 'react';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  className = '',
  onClick,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variants = {
    primary: 'bg-brick hover:bg-brick-dk active:bg-brick-dk text-white border border-transparent shadow-none',
    secondary: 'bg-surface hover:bg-paper text-ink border border-border shadow-none',
    danger: 'bg-rust-red hover:bg-red-800 active:bg-red-800 text-white border border-transparent shadow-none',
    subtle: 'bg-transparent hover:bg-hairline/60 text-ink-soft hover:text-ink border border-transparent',
  };

  const sizes = {
    sm: 'text-sm py-1.5 px-3 rounded-md min-h-[38px]',
    md: 'text-base py-2.5 px-4 rounded-md min-h-[44px]',
    lg: 'text-lg py-3 px-6 rounded-md min-h-[50px] font-semibold',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={onClick}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && (
        <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
      )}
      {children}
    </button>
  );
};
