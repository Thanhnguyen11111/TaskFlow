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
      'inline-flex items-center justify-center font-semibold rounded-lg transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2 text-sm',
      lg: 'px-5 py-2.5 text-base',
    };

    const variantStyles = {
      primary:
        'bg-[#0D9488] text-white hover:bg-[#0F766E] focus-visible:ring-[#0D9488]',
      secondary:
        'bg-[#E8F1F4] text-[#134E4A] hover:bg-[#CCFBF1] focus-visible:ring-[#0D9488]',
      accent:
        'bg-[#EA580C] text-white hover:bg-[#C2410C] focus-visible:ring-[#EA580C]',
      danger:
        'bg-[#DC2626] text-white hover:bg-red-700 focus-visible:ring-[#DC2626]',
      outline:
        'border border-slate-300 text-slate-700 bg-white hover:bg-[#F0FDFA] hover:border-[#0D9488] hover:text-[#134E4A] focus-visible:ring-[#0D9488]',
      ghost:
        'text-slate-600 hover:text-[#134E4A] hover:bg-[#F0FDFA] focus-visible:ring-[#0D9488]',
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
