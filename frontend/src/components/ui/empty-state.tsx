import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Button } from './button';

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionText,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-10 text-center bg-[var(--surface)] jk-stripes rounded-[14px] border border-dashed border-[var(--edge-strong)]">
      <div className="w-12 h-12 rounded-[10px] bg-[var(--surface-2)] border border-[var(--edge)] flex items-center justify-center text-[var(--ink-2)] mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-[var(--ink)] mb-1">{title}</h3>
      <p className="text-sm text-[var(--ink-3)] max-w-sm mb-5">{description}</p>
      {actionText && onAction && (
        <Button variant="accent" size="sm" onClick={onAction}>
          {actionText}
        </Button>
      )}
    </div>
  );
}
