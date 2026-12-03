'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '../../hooks/use-auth';
import { CheckCheck, LogOut } from 'lucide-react';

export function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="h-16 bg-white border-b border-teal-100 sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between">
      <Link href="/dashboard" className="flex items-center gap-3 group">
        <div className="w-9 h-9 rounded-lg bg-[#0D9488] group-hover:bg-[#0F766E] transition-colors flex items-center justify-center text-white">
          <CheckCheck className="w-5 h-5" />
        </div>
        <span className="text-xl font-extrabold tracking-tight text-[#134E4A]">
          Task<span className="text-[#0D9488]">Flow</span>
        </span>
      </Link>

      <div className="flex items-center gap-4">
        {user && (
          <div className="flex items-center gap-3 pl-3 border-l border-teal-100">
            <div className="w-8 h-8 rounded-lg bg-[#CCFBF1] text-[#134E4A] flex items-center justify-center font-bold text-xs">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-semibold text-[#134E4A] leading-none">
                {user.name}
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-none">
                {user.email}
              </p>
            </div>
            <button
              onClick={logout}
              title="Logout"
              className="p-2 text-slate-500 hover:text-[#DC2626] rounded-lg hover:bg-red-50 transition-colors duration-150 ml-1"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
