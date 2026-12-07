import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className = '',
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      ...props
    },
    ref,
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold rounded-[10px] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--paper)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2 text-[13px]',
      lg: 'px-5 py-2.5 text-[15px] font-extrabold',
    };

    const variantStyles = {
      primary:
        'bg-[var(--ink)] text-[var(--paper)] hover:opacity-90 jk-press border border-[var(--ink)]',
      secondary:
        'bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface)] border border-[var(--edge)] jk-press',
      accent:
        'bg-[var(--yellow)] text-[var(--on-cat)] hover:brightness-95 border border-[var(--edge-strong)] jk-tactile',
      danger:
        'bg-[var(--danger)] text-white hover:brightness-95 border border-transparent jk-press',
      outline:
        'border border-[var(--edge-strong)] text-[var(--ink)] bg-[var(--surface)] hover:bg-[var(--surface-2)] jk-press',
      ghost:
        'text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
