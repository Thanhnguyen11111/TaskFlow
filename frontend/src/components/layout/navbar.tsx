'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../../hooks/use-auth';
import { useTheme } from '../../hooks/use-theme';
import { CheckSquare, LogOut, Moon, Search, Settings, Sun, Users } from 'lucide-react';
import { NotificationBell } from './notification-bell';

export function Navbar({ onOpenCommandPalette }: { onOpenCommandPalette?: () => void }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();

  const pageTitle = pathname.startsWith('/workspaces')
    ? 'Workspaces'
    : pathname === '/settings' ? 'Settings' : pathname === '/tasks' ? 'My Tasks' : 'Dashboard';

  return (
    <header className="h-14 bg-[var(--paper)]/95 backdrop-blur-sm border-b border-[var(--edge)] sticky top-0 z-40 px-2 sm:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" aria-label="Dashboard" className="flex items-center gap-2.5 md:hidden">
          <div className="grid grid-cols-2 gap-0.5 p-1 rounded-[8px] bg-[var(--surface)] border border-[var(--edge)]">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--yellow)]" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--mint)]" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--blue)]" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--coral)]" />
          </div>
          <span className="hidden min-[400px]:inline text-sm font-extrabold tracking-tight uppercase text-[var(--ink)]">
            TaskFlow
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-2 text-xs">
          <span className="text-[var(--ink-3)] font-medium">Workspace</span>
          <span className="text-[var(--ink-4)]">/</span>
          <span className="font-bold text-[var(--ink)]">{pageTitle}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5">
        {onOpenCommandPalette && (
          <button
            onClick={onOpenCommandPalette}
            className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-[9px] bg-[var(--surface)] border border-[var(--edge)] hover:border-[var(--edge-strong)] text-xs text-[var(--ink-3)] hover:text-[var(--ink)] transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[var(--surface-2)] border border-[var(--edge)] text-[var(--ink-2)]">
              Ctrl K
            </kbd>
          </button>
        )}

        <Link href="/tasks" aria-label="My Tasks" className="md:hidden p-2 rounded-[9px] border border-[var(--edge)]">
          <CheckSquare className="w-4 h-4" />
        </Link>
        <Link href="/workspaces" aria-label="Workspaces" className="md:hidden p-2 rounded-[9px] border border-[var(--edge)]">
          <Users className="w-4 h-4" />
        </Link>
        <Link href="/settings" aria-label="Settings" className="md:hidden p-2 rounded-[9px] border border-[var(--edge)]">
          <Settings className="w-4 h-4" />
        </Link>
        <NotificationBell />

        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle theme"
          className="p-2 rounded-[9px] bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:border-[var(--edge-strong)] transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[var(--yellow)]" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        {user && (
          <div className="flex items-center gap-2.5 pl-2.5 border-l border-[var(--edge)]">
            <div className="w-8 h-8 rounded-[9px] bg-[var(--yellow)] text-[var(--on-cat)] flex items-center justify-center font-extrabold text-xs border border-[var(--edge-strong)]">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-bold text-[var(--ink)] leading-none">
                {user.name}
              </p>
              <p className="text-[11px] text-[var(--ink-3)] mt-1 leading-none">
                {user.email}
              </p>
            </div>
            <button
              onClick={() => logout()}
              title="Logout"
              className="p-2 text-[var(--ink-3)] hover:text-[var(--danger)] rounded-[9px] hover:bg-[var(--danger-soft)] transition-colors ml-0.5"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
