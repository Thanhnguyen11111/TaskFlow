'use client';

import React from 'react';
import { useTheme } from '../../hooks/use-theme';
import { Moon, Sun } from 'lucide-react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-[var(--paper)] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative">
      <button
        onClick={toggleTheme}
        title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        aria-label="Toggle theme"
        className="absolute top-5 right-5 p-2 rounded-[10px] bg-[var(--surface)] border border-[var(--edge-strong)] text-[var(--ink-2)] hover:text-[var(--ink)] transition-colors"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-[var(--yellow)]" />
        ) : (
          <Moon className="w-4 h-4" />
        )}
      </button>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-8">
        <div className="inline-grid grid-cols-2 gap-1 p-2 rounded-[12px] bg-[var(--surface)] border border-[var(--edge-strong)] mb-4">
          <span className="w-3.5 h-3.5 rounded-[3px] bg-[var(--yellow)]" />
          <span className="w-3.5 h-3.5 rounded-[3px] bg-[var(--mint)]" />
          <span className="w-3.5 h-3.5 rounded-[3px] bg-[var(--blue)]" />
          <span className="w-3.5 h-3.5 rounded-[3px] bg-[var(--coral)]" />
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight text-[var(--ink)]">
          Task<span className="jk-mark ml-1">Flow</span>
        </h2>
        <p className="mt-2 text-sm text-[var(--ink-3)]">
          Streamline your day, prioritize what matters.
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="jk-card py-8 px-6 sm:px-10">{children}</div>
      </div>
    </div>
  );
}
