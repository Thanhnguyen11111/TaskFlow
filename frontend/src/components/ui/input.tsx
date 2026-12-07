import React from 'react';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className = '', id, ...props }, ref) => {
    const inputId = id || props.name;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-[var(--ink-2)] mb-1.5"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`block w-full px-3.5 py-2 text-sm text-[var(--ink)] bg-[var(--field)] placeholder:text-[var(--ink-4)] border rounded-[10px] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-[var(--accent)] disabled:opacity-50 ${
            error
              ? 'border-[var(--danger)] focus:ring-[var(--danger)] focus:border-[var(--danger)]'
              : 'border-[var(--edge-strong)] hover:border-[var(--ink-3)]'
          } ${className}`}
          {...props}
        />
        {error && (
          <p className="mt-1 text-xs text-[var(--danger)] font-medium">{error}</p>
        )}
        {!error && helperText && (
          <p className="mt-1 text-xs text-[var(--ink-3)]">{helperText}</p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
