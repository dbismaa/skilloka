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
  const baseStyles =
    'btn-tactile inline-flex items-center justify-center gap-2 rounded-full font-medium focus-visible:outline-2 focus-visible:outline-forest focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variants = {
    primary: 'bg-forest hover:bg-forest-hover active:bg-forest-hover text-white border border-transparent shadow-xs',
    secondary: 'bg-white hover:bg-sage-pastel/70 text-forest-dark border border-hairline-strong hover:border-forest/40',
    danger: 'bg-rust-red hover:bg-red-800 active:bg-red-800 text-white border border-transparent shadow-xs',
    subtle: 'bg-transparent hover:bg-sage-pastel/70 text-sage-muted hover:text-forest-dark border border-transparent',
  };

  const sizes = {
    sm: 'text-xs sm:text-sm py-1.5 px-4 min-h-[36px]',
    md: 'text-sm py-2 px-5 min-h-[42px]',
    lg: 'text-sm sm:text-base py-2.5 px-6 min-h-[48px] font-semibold',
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
      {loading && <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
};
