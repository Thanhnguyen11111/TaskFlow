'use client';

import { useEffect, useState } from 'react';
import { dashboardService } from '../../services/dashboard.service';
import { TASKS_CHANGED } from '../../services/task.service';
import { DashboardAnalytics } from '../../types';

type Bar = { id: string; label: string; color: string; count: number };

function Distribution({ title, bars, emptyText }: { title: string; bars: Bar[]; emptyText: string }) {
  const largest = Math.max(1, ...bars.map((bar) => bar.count));
  return (
    <section className="jk-card min-w-0 p-5">
      <h3 className="text-sm font-extrabold">{title}</h3>
      {bars.length === 0 ? <p className="mt-3 text-xs text-[var(--ink-3)]">{emptyText}</p> : (
        <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto">
          {bars.map((bar) => (
            <li key={bar.id}>
              <div className="flex justify-between gap-2 text-xs mb-1">
                <span className="truncate" title={bar.label}>{bar.label}</span>
                <span className="font-mono font-bold">{bar.count}</span>
              </div>
              <div className="h-2 bg-[var(--surface-2)] rounded-full" aria-hidden="true">
                <div className="h-2 rounded-full" style={{ width: `${bar.count * 100 / largest}%`, background: bar.color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const priorities = [
  { id: 'HIGH', label: 'High', color: 'var(--coral)' },
  { id: 'MEDIUM', label: 'Medium', color: 'var(--blue)' },
  { id: 'LOW', label: 'Low', color: 'var(--mint)' },
] as const;

export function Analytics() {
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let request = 0;
    const refresh = async () => {
      const current = ++request;
      try {
        const data = await dashboardService.getAnalytics();
        if (current === request) {
          setAnalytics(data);
          setFailed(false);
        }
      } catch {
        if (current === request) setFailed(true);
      }
    };
    refresh();
    window.addEventListener(TASKS_CHANGED, refresh);
    window.addEventListener('focus', refresh);
    return () => {
      request++;
      window.removeEventListener(TASKS_CHANGED, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const maxCompletions = Math.max(1, ...(analytics?.completions.map(({ count }) => count) ?? []));

  return (
    <section className="space-y-3" aria-labelledby="analytics-heading">
      <h2 id="analytics-heading" className="text-xl font-extrabold tracking-tight">Task analytics</h2>
      {failed && <p className="text-sm text-[var(--danger)]" role="alert">Could not refresh analytics.</p>}
      {!analytics && !failed && <p className="text-sm text-[var(--ink-3)]" role="status">Loading analytics…</p>}
      {analytics && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Distribution title="Tasks by priority" emptyText="No tasks yet." bars={priorities.map((priority) => ({
            ...priority,
            count: analytics.priorities.find((item) => item.priority === priority.id)?.count ?? 0,
          }))} />
          <Distribution title="Tasks by tag" emptyText="No tags yet." bars={analytics.tags.map((tag) => ({ ...tag, label: tag.name }))} />
          <section className="jk-card p-5 sm:col-span-2 xl:col-span-1">
            <h3 className="text-sm font-extrabold">Completed in the last 7 days</h3>
            <ol className="mt-4 grid grid-cols-7 gap-2">
              {analytics.completions.map(({ date, count }) => {
                const day = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
                return (
                  <li key={date} className="min-w-0 text-center text-[10px]" aria-label={`${date}, ${count} completed`}>
                    <div className="h-24 flex flex-col justify-end items-center gap-1">
                      <span className="font-mono font-bold">{count}</span>
                      <div aria-hidden="true" className="w-4 sm:w-5 rounded-t bg-[var(--mint)]" style={{ height: count ? `${count * 72 / maxCompletions}px` : '2px', opacity: count ? 1 : 0.35 }} />
                    </div>
                    <span className="block mt-1 border-t border-[var(--edge)] pt-1" title={date}>{day}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      )}
    </section>
  );
}
