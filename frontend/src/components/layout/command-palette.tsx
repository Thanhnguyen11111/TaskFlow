'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Moon,
  PlusCircle,
  Search,
  Sun,
  ArrowRight,
} from 'lucide-react';
import { taskService } from '../../services/task.service';
import { Task } from '../../types';
import { useTheme } from '../../hooks/use-theme';
import { useAuth } from '../../hooks/use-auth';
import { StatusBadge } from '../ui/badge';

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCreateModal: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  subtitle?: string;
  group: 'Actions' | 'Tasks';
  icon: React.ReactNode;
  badge?: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  onOpenCreateModal,
}: CommandPaletteProps) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuth();
  const [query, setQuery] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    setTimeout(() => inputRef.current?.focus(), 10);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(async () => {
      try {
        setIsSearching(true);
        const res = await taskService.getTasks({
          search: query.trim() || undefined,
          limit: 6,
        });
        setTasks(res.data);
      } catch {
        setTasks([]);
      } finally {
        setIsSearching(false);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const baseActions: PaletteItem[] = [
      {
        id: 'action-new-task',
        label: 'Create Personal Task',
        subtitle: 'Open quick task creation modal',
        group: 'Actions',
        icon: <PlusCircle className="w-4 h-4 text-[var(--yellow)]" />,
        onSelect: () => {
          onClose();
          onOpenCreateModal();
        },
      },
      {
        id: 'action-dashboard',
        label: 'Go to Dashboard',
        subtitle: 'View productivity stats overview',
        group: 'Actions',
        icon: <LayoutDashboard className="w-4 h-4 text-[var(--blue)]" />,
        onSelect: () => {
          onClose();
          router.push('/dashboard');
        },
      },
      {
        id: 'action-tasks',
        label: 'Go to My Tasks',
        subtitle: 'Open List & Kanban Board',
        group: 'Actions',
        icon: <CheckSquare className="w-4 h-4 text-[var(--mint)]" />,
        onSelect: () => {
          onClose();
          router.push('/tasks');
        },
      },
      {
        id: 'action-theme',
        label:
          theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        subtitle: 'Toggle Jellykit warm paper / obsidian theme',
        group: 'Actions',
        icon:
          theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[var(--yellow)]" />
          ) : (
            <Moon className="w-4 h-4 text-[var(--accent)]" />
          ),
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: 'action-logout',
        label: 'Sign Out',
        subtitle: 'Revoke session and return to login',
        group: 'Actions',
        icon: <LogOut className="w-4 h-4 text-[var(--danger)]" />,
        onSelect: () => {
          onClose();
          logout();
        },
      },
    ];

    const filteredActions = q
      ? baseActions.filter(
          (a) =>
            a.label.toLowerCase().includes(q) ||
            (a.subtitle && a.subtitle.toLowerCase().includes(q)),
        )
      : baseActions;

    const taskItems: PaletteItem[] = tasks.map((t) => ({
      id: `task-${t.id}`,
      label: t.title,
      subtitle: t.description || 'Open in My Tasks',
      group: 'Tasks',
      icon: <CheckSquare className="w-4 h-4 text-[var(--ink-3)]" />,
      badge: <StatusBadge status={t.status} />,
      onSelect: () => {
        onClose();
        router.push(`/tasks?search=${encodeURIComponent(t.title)}`);
      },
    }));

    return [...filteredActions, ...taskItems];
  }, [query, tasks, theme, toggleTheme, onClose, onOpenCreateModal, router, logout]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          items.length ? (prev - 1 + items.length) % items.length : 0,
        );
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onSelect();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, items, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[var(--surface)] border border-[var(--edge-strong)] rounded-[14px] overflow-hidden"
        style={{ boxShadow: 'var(--sh-lg)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--edge)]">
          <Search className="w-4 h-4 text-[var(--ink-3)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, jump to page, or run a command..."
            className="flex-1 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-4)] focus:outline-none"
          />
          <kbd className="px-2 py-0.5 text-[11px] font-mono rounded bg-[var(--surface-2)] border border-[var(--edge)] text-[var(--ink-3)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {isSearching && tasks.length === 0 && (
            <p className="px-3 py-4 text-xs font-mono text-[var(--ink-3)] text-center">
              Searching workspace...
            </p>
          )}

          {!isSearching && items.length === 0 && (
            <p className="px-3 py-6 text-xs text-[var(--ink-3)] text-center">
              No matching commands or tasks found.
            </p>
          )}

          {items.map((item, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={item.onSelect}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  isSelected
                    ? 'bg-[var(--surface-2)] border border-[var(--edge-strong)]'
                    : 'border border-transparent hover:bg-[var(--surface-2)]/60'
                }`}
              >
                <span className="w-8 h-8 rounded-[8px] bg-[var(--paper-2)] border border-[var(--edge)] flex items-center justify-center shrink-0">
                  {item.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--ink)] truncate">
                    {item.label}
                  </p>
                  {item.subtitle && (
                    <p className="text-[11px] text-[var(--ink-3)] truncate">
                      {item.subtitle}
                    </p>
                  )}
                </div>
                {item.badge}
                <ArrowRight className="w-3.5 h-3.5 text-[var(--ink-4)] shrink-0" />
              </button>
            );
          })}
        </div>

        <div className="px-4 py-2 border-t border-[var(--edge)] bg-[var(--paper-2)] flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
          <span>↑↓ navigate · ↵ select</span>
          <span>Ctrl K</span>
        </div>
      </div>
    </div>
  );
}
