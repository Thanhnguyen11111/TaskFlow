'use client';

import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Button } from '../../components/ui/button';
import { localDateKey } from '../../lib/task-dates';
import { Task } from '../../types';

interface CalendarViewProps {
  month: Date;
  tasks: Task[];
  loading: boolean;
  onMonthChange: (month: Date) => void;
  onCreate: (date: string) => void;
  onView: (task: Task) => void;
  onReschedule: (task: Task, date: string) => Promise<void>;
}

const priorityColor = { LOW: 'var(--mint)', MEDIUM: 'var(--blue)', HIGH: 'var(--coral)' };

interface DragGesture {
  task: Task;
  source: string;
  pointerId: number;
  startX: number;
  startY: number;
  moving: boolean;
}

function dropDate(event: PointerEvent) {
  const cell = document.elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>('[data-calendar-date]');
  return cell?.dataset.calendarDate;
}

export function CalendarView({ month, tasks, loading, onMonthChange, onCreate, onView, onReschedule }: CalendarViewProps) {
  const gesture = useRef<DragGesture | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<{ task: Task; target?: string; x: number; y: number } | null>(null);
  const isDragging = drag !== null;
  const [saving, setSaving] = useState(false);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const today = localDateKey(new Date());
  const tasksByDate = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.dueDate) continue;
    const key = localDateKey(new Date(task.dueDate));
    const dayTasks = tasksByDate.get(key) ?? [];
    dayTasks.push(task);
    tasksByDate.set(key, dayTasks);
  }

  const clearGesture = useCallback(() => {
    gesture.current = null;
    setDrag(null);
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      clearGesture();
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [isDragging, clearGesture]);

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>, task: Task, source: string) => {
    if (!event.isPrimary || event.button !== 0 || saving || loading) return;
    suppressClick.current = false;
    gesture.current = {
      task, source, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moving: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current;
    if (!current || event.pointerId !== current.pointerId) return;
    if (!current.moving && Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < 6) return;
    current.moving = true;
    suppressClick.current = true;
    const target = dropDate(event);
    setDrag({
      task: current.task,
      target: target === current.source ? undefined : target,
      x: Math.min(event.clientX + 12, window.innerWidth - 168),
      y: Math.min(event.clientY + 12, window.innerHeight - 32),
    });
  };

  const handlePointerUp = async (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current;
    if (!current || event.pointerId !== current.pointerId) return;
    const target = current.moving ? dropDate(event) : undefined;
    clearGesture();
    if (!target || target === current.source) return;
    setSaving(true);
    try {
      await onReschedule(current.task, target);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="jk-card overflow-hidden" aria-label="Task calendar" aria-busy={loading || saving}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <h2 className="text-base sm:text-lg font-extrabold">
            {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </h2>
          {(saving || loading) && <span className="text-xs text-[var(--ink-3)]" role="status">{saving ? 'Saving deadline…' : 'Loading…'}</span>}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" aria-label="Previous month" onClick={() => onMonthChange(new Date(year, monthIndex - 1, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => onMonthChange(new Date())}>Today</Button>
          <Button variant="outline" size="sm" aria-label="Next month" onClick={() => onMonthChange(new Date(year, monthIndex + 1, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </header>
      <div className="grid grid-cols-7 border-b border-t border-[var(--edge)] bg-[var(--surface-2)]">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
          <div key={day} className="py-2 text-center text-[10px] sm:text-xs font-semibold text-[var(--ink-3)]">{day}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-[var(--edge)]">
        {Array.from({ length: cells }, (_, index) => {
          const day = index - firstWeekday + 1;
          const date = new Date(year, monthIndex, day);
          const key = localDateKey(date);
          const isCurrentMonth = date.getMonth() === monthIndex;
          const isDropTarget = drag?.target === key;
          const dayTasks = tasksByDate.get(key) ?? [];
          return (
            <div
              key={key}
              data-calendar-date={key}
              className={`relative min-h-[78px] sm:min-h-[108px] min-w-0 p-1 sm:p-2 ${isDropTarget ? 'bg-[var(--surface-2)] ring-2 ring-inset ring-[var(--accent)]' : isCurrentMonth ? 'bg-[var(--surface)]' : 'bg-[var(--surface-2)]'}`}
            >
              <button
                type="button"
                title="Create task on this date"
                aria-label={`Create task on ${date.toLocaleDateString('en-US', { dateStyle: 'long' })}`}
                onClick={() => {
                  if (!isCurrentMonth) onMonthChange(new Date(date.getFullYear(), date.getMonth(), 1));
                  onCreate(key);
                }}
                className={`group flex items-start justify-between rounded px-0.5 sm:px-1 hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${dayTasks.length ? 'w-full' : 'absolute inset-1 sm:inset-2'}`}
              >
                <span aria-current={key === today ? 'date' : undefined} className={`rounded-md min-w-5 text-center font-bold text-xs leading-5 ${key === today ? 'bg-[var(--yellow)] text-[var(--on-cat)]' : isCurrentMonth ? 'text-[var(--ink-2)]' : 'text-[var(--ink-4)]'}`}>{date.getDate()}</span>
                <Plus className="hidden sm:block w-3.5 h-3.5 mt-0.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
              </button>
              {dayTasks.length > 0 && (
                <ul className="space-y-1 mt-1">
                  {dayTasks.map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onPointerDown={(event) => handlePointerDown(event, task, key)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onLostPointerCapture={clearGesture}
                        onClick={(event) => {
                          if (event.detail > 0 && suppressClick.current) {
                            suppressClick.current = false;
                            return;
                          }
                          onView(task);
                        }}
                        title={`${task.title} · Drag to change deadline`}
                        style={{ borderLeftColor: priorityColor[task.priority] }}
                        className={`block w-full touch-none select-none cursor-grab active:cursor-grabbing truncate rounded border-l-2 bg-[var(--surface-2)] px-0.5 sm:px-1.5 py-1 text-left text-[10px] sm:text-xs hover:brightness-95 ${task.status === 'DONE' ? 'line-through text-[var(--ink-3)]' : 'text-[var(--ink)]'} ${drag?.task.id === task.id ? 'opacity-50' : ''}`}
                      >{task.title}</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      {drag && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 w-40 truncate rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold shadow-lg"
          style={{ left: drag.x, top: drag.y }}
        >
          {drag.task.title}
        </div>
      )}
    </section>
  );
}
