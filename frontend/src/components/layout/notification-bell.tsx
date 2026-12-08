'use client';

import { Bell, CalendarClock, ChevronLeft, ChevronRight, MessageSquare, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../ui/toast';
import { getErrorMessage } from '../../lib/api-client';
import { TASKS_CHANGED } from '../../services/task.service';
import { notificationService } from '../../services/notification.service';
import { NotificationPage, TaskNotification } from '../../types';

const icons = { ASSIGNMENT: UserCheck, COMMENT: MessageSquare, DEADLINE: CalendarClock };

function describe(item: TaskNotification) {
  if (item.kind === 'ASSIGNMENT') return item.actor ? `${item.actor.name} assigned this task to you` : 'Task assigned to you';
  if (item.kind === 'COMMENT') return item.actor ? `${item.actor.name} commented` : 'New comment';
  if (!item.task.dueDate) return 'Deadline reminder';

  const date = new Date(item.task.dueDate);
  const label = date.getTime() < Date.now() ? 'Overdue' : 'Due soon';
  return `${label} · ${date.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`;
}

function taskHref(item: TaskNotification) {
  const { id, project } = item.task;
  const path = project ? `/workspaces/${project.workspaceId}/projects/${project.id}` : '/tasks';
  return `${path}?task=${encodeURIComponent(id)}`;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<NotificationPage | null>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const request = useRef(0);
  const toast = useToast();

  const refresh = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    try {
      const data = await notificationService.list(page);
      if (current !== request.current) return;
      setInbox(data);
      setFailed(false);
    } catch {
      if (current === request.current) setFailed(true);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener(TASKS_CHANGED, refresh);
    window.addEventListener('focus', refresh);
    return () => {
      request.current++;
      window.clearInterval(interval);
      window.removeEventListener(TASKS_CHANGED, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh, open]);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !details.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const update = async (action: () => Promise<void>) => {
    if (updating) return;
    setUpdating(true);
    try {
      await action();
      await refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setUpdating(false);
    }
  };

  const unread = inbox?.unread ?? 0;
  return (
    <div className="relative" ref={details}>
      <button
        ref={button}
        type="button"
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}
        aria-expanded={open}
        aria-controls={open ? 'task-notifications' : undefined}
        onClick={() => setOpen((value) => !value)}
        className="relative p-2 rounded-[9px] bg-[var(--surface)] border border-[var(--edge)] hover:border-[var(--edge-strong)]"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 min-w-4 px-1 rounded-full bg-[var(--coral)] text-[var(--on-cat)] text-[10px] leading-4 font-bold">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <section id="task-notifications" aria-label="Notification inbox" className="fixed right-4 top-14 sm:absolute sm:right-0 sm:top-full mt-2 w-[min(22rem,calc(100vw-2rem))] max-h-[65vh] overflow-auto jk-card p-3 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold">Notifications</h2>
            <button
              type="button"
              disabled={!unread || updating}
              onClick={() => update(() => notificationService.markAllRead())}
              className="rounded px-1.5 py-1 text-xs font-semibold hover:bg-[var(--surface-2)] disabled:opacity-50"
            >Mark all as read</button>
          </div>
          {failed && <p role="alert" className="mt-2 text-xs text-[var(--danger)]">Could not refresh notifications.</p>}
          {!inbox && !failed && <p role="status" className="mt-2 text-xs">Loading notifications…</p>}
          {inbox?.items.length === 0 && <p className="mt-2 text-xs text-[var(--ink-3)]">No notifications yet.</p>}
          {!!inbox?.items.length && (
            <ul className="mt-2 divide-y divide-[var(--edge)]" aria-busy={loading}>
              {inbox.items.map((item) => {
                const Icon = icons[item.kind];
                return (
                  <li key={item.id} className="flex items-center gap-1 py-1">
                    <Link
                      href={taskHref(item)}
                      onClick={() => {
                        setOpen(false);
                        if (!item.readAt) update(() => notificationService.setRead(item.id, true));
                      }}
                      className={`flex min-w-0 flex-1 items-start gap-2 rounded-lg px-2 py-2 hover:bg-[var(--surface-2)] ${item.readAt ? '' : 'bg-[var(--surface-2)]'}`}
                    >
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-3)]" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{item.task.title}</span>
                        <span className="block break-words text-xs text-[var(--ink-2)]">{describe(item)}</span>
                        <span className="mt-0.5 block truncate text-xs text-[var(--ink-3)]">
                          {item.task.project?.name ?? 'Personal tasks'} · {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      disabled={updating}
                      aria-label={`Mark ${item.task.title} ${item.readAt ? 'as unread' : 'as read'}`}
                      title={item.readAt ? 'Mark as unread' : 'Mark as read'}
                      onClick={() => update(() => notificationService.setRead(item.id, !item.readAt))}
                      className="shrink-0 rounded-lg p-2 hover:bg-[var(--surface-2)] disabled:opacity-50"
                    >
                      <span className={`block h-2.5 w-2.5 rounded-full border border-[var(--accent)] ${item.readAt ? '' : 'bg-[var(--accent)]'}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {inbox && inbox.totalPages > 1 && (
            <div className="mt-2 flex items-center justify-between border-t border-[var(--edge)] pt-2 text-xs">
              <button type="button" aria-label="Previous notification page" className="rounded p-1 disabled:opacity-40" disabled={loading || updating || inbox.page === 1} onClick={() => setPage(inbox.page - 1)}><ChevronLeft className="h-4 w-4" /></button>
              <span>{inbox.page} / {inbox.totalPages}</span>
              <button type="button" aria-label="Next notification page" className="rounded p-1 disabled:opacity-40" disabled={loading || updating || inbox.page === inbox.totalPages} onClick={() => setPage(inbox.page + 1)}><ChevronRight className="h-4 w-4" /></button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
