import React from 'react';
import { CheckCheck } from 'lucide-react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F0FDFA] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-8">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#0D9488] text-white mb-3">
          <CheckCheck className="w-7 h-7" />
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight text-[#134E4A]">
          Task<span className="text-[#0D9488]">Flow</span>
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Streamline your day, prioritize what matters.
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 rounded-2xl border border-teal-200 sm:px-10">
          {children}
        </div>
      </div>
    </div>
  );
}
