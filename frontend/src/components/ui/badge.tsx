import React from 'react';
import { TaskPriority, TaskStatus } from '../../types';

export function StatusBadge({ status }: { status: TaskStatus }) {
  const styles: Record<TaskStatus, { bg: string; dot: string; label: string }> = {
    TODO: {
      bg: 'bg-[var(--surface-2)] border-[var(--edge-strong)] text-[var(--ink-2)]',
      dot: 'bg-[var(--ink-3)]',
      label: 'To Do',
    },
    IN_PROGRESS: {
      bg: 'bg-[var(--warning-soft)] border-[var(--warning)]/40 text-[var(--warning)]',
      dot: 'bg-[var(--warning)]',
      label: 'In Progress',
    },
    DONE: {
      bg: 'bg-[var(--success-soft)] border-[var(--success)]/40 text-[var(--success)]',
      dot: 'bg-[var(--success)]',
      label: 'Done',
    },
  };

  const current = styles[status] || styles.TODO;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${current.bg}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${current.dot}`} />
      {current.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, { bg: string; label: string }> = {
    LOW: {
      bg: 'bg-[var(--blue)]/20 border-[var(--blue)]/40 text-[var(--ink)]',
      label: 'Low',
    },
    MEDIUM: {
      bg: 'bg-[var(--yellow)]/20 border-[var(--yellow)]/45 text-[var(--yellow)]',
      label: 'Medium',
    },
    HIGH: {
      bg: 'bg-[var(--danger-soft)] border-[var(--danger)]/40 text-[var(--danger)]',
      label: 'High',
    },
  };

  const current = styles[priority] || styles.MEDIUM;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[11px] font-semibold border font-mono uppercase tracking-wide ${current.bg}`}
    >
      {current.label}
    </span>
  );
}
