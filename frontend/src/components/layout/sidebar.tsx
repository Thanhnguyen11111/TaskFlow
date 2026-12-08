'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, CheckSquare, PlusCircle, Settings, Users } from 'lucide-react';

export function Sidebar({
  onOpenCreateModal,
}: {
  onOpenCreateModal?: () => void;
}) {
  const pathname = usePathname();

  const navItems = [
    {
      label: 'Dashboard',
      href: '/dashboard',
      icon: LayoutDashboard,
      swatch: 'var(--blue)',
    },
    {
      label: 'My Tasks',
      href: '/tasks',
      icon: CheckSquare,
      swatch: 'var(--mint)',
    },
    {
      label: 'Workspaces',
      href: '/workspaces',
      icon: Users,
      swatch: 'var(--blue)',
    },
    {
      label: 'Settings',
      href: '/settings',
      icon: Settings,
      swatch: 'var(--yellow)',
    },
  ];

  return (
    <aside className="w-[248px] shrink-0 bg-[var(--paper-2)] border-r border-[var(--edge)] hidden md:flex flex-col h-[calc(100vh-3.5rem)] sticky top-14">
      <div className="px-4 pt-5 pb-4 border-b border-[var(--line-soft)]">
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <div className="grid grid-cols-2 gap-1 p-1.5 rounded-[10px] bg-[var(--surface)] border border-[var(--edge-strong)]">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--yellow)]" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--mint)]" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--blue)]" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--coral)]" />
          </div>
          <div>
            <span className="text-base font-extrabold tracking-tight uppercase text-[var(--ink)] block leading-none">
              TaskFlow
            </span>
            <span className="text-[11px] font-mono text-[var(--ink-3)] mt-1 block">
              workspace.app
            </span>
          </div>
        </Link>
      </div>

      <div className="px-3 pt-4 pb-2">
        <p className="px-2.5 mb-2 text-[11px] font-mono uppercase tracking-wider text-[var(--ink-4)]">
          Navigation
        </p>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13px] font-semibold transition-all duration-150 ${
                  isActive
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isActive ? 'var(--yellow)' : 'var(--surface-2)',
                    color: isActive ? 'var(--on-cat)' : 'var(--ink-2)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto p-4 border-t border-[var(--edge)] space-y-3">
        {onOpenCreateModal && (
          <button
            onClick={onOpenCreateModal}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--yellow)] text-[var(--on-cat)] text-[13px] font-extrabold rounded-[10px] border border-[var(--edge-strong)] jk-tactile"
          >
            <PlusCircle className="w-4 h-4" />
            {pathname.startsWith('/workspaces') ? 'New Personal Task' : 'New Task'}
          </button>
        )}
        <div className="text-[11px] text-[var(--ink-4)] flex items-center justify-between px-1 font-mono">
          <span>TaskFlow v1.0</span>
          <span>Dark/Light</span>
        </div>
      </div>
    </aside>
  );
}
