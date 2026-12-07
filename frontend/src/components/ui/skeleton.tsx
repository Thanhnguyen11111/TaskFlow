import React from 'react';

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse bg-[var(--surface-2)] rounded-md ${className}`}
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="jk-card p-6 flex items-center justify-between">
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-16" />
      </div>
      <Skeleton className="w-12 h-12 rounded-[10px]" />
    </div>
  );
}

export function TaskRowSkeleton() {
  return (
    <div className="jk-card p-4 flex items-center justify-between gap-4">
      <div className="space-y-2 flex-1">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="h-6 w-14 rounded-md" />
        <Skeleton className="h-8 w-8 rounded-lg" />
      </div>
    </div>
  );
}
