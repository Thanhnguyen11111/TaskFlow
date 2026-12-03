'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, CheckSquare, PlusCircle } from 'lucide-react';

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
    },
    {
      label: 'My Tasks',
      href: '/tasks',
      icon: CheckSquare,
    },
  ];

  return (
    <aside className="w-64 bg-white border-r border-teal-100 hidden md:flex flex-col h-[calc(100vh-4rem)] sticky top-16">
      <div className="p-4">
        {onOpenCreateModal && (
          <button
            onClick={onOpenCreateModal}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold rounded-lg transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2"
          >
            <PlusCircle className="w-4 h-4" />
            New Task
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors duration-150 border-l-2 ${
                isActive
                  ? 'bg-[#F0FDFA] text-[#0F766E] border-[#0D9488]'
                  : 'text-slate-600 border-transparent hover:text-[#134E4A] hover:bg-slate-50'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${
                  isActive ? 'text-[#0D9488]' : 'text-slate-400'
                }`}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-teal-100 text-xs text-slate-500">
        <p className="font-semibold text-[#134E4A]">TaskFlow Workspace</p>
        <p className="mt-0.5 text-slate-400">Flat Design · UI UX Pro Max</p>
      </div>
    </aside>
  );
}
