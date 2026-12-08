'use client';

import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Timer, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { useToast } from '../../components/ui/toast';
import { Task } from '../../types';

const WORK = 25 * 60_000;
const BREAK = 5 * 60_000;
const FocusContext = createContext<(task: Task) => void>(() => {});

interface FocusSession {
  taskTitle: string;
  phase: 'focus' | 'break';
  end: number | null;
  remaining: number;
}

export const useStartFocus = () => useContext(FocusContext);

export function FocusTimerProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const storageKey = `taskflow:focus:${userId}`;
  const [session, setSession] = useState<FocusSession | null>(null);
  const [now, setNow] = useState(0);
  const toast = useToast();

  useEffect(() => {
    const stored = sessionStorage.getItem(storageKey);
    if (stored) {
      try {
        setSession(JSON.parse(stored) as FocusSession);
        setNow(Date.now());
      } catch {
        sessionStorage.removeItem(storageKey);
      }
    }
  }, [storageKey]);

  useEffect(() => {
    if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
  }, [session, storageKey]);

  useEffect(() => {
    if (!session?.end) return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (session.end === null || current < session.end) return;
      if (session.phase === 'focus' && current < session.end + BREAK) {
        setSession({ ...session, phase: 'break', end: session.end + BREAK, remaining: BREAK });
        toast.success('Focus complete. Take a 5-minute break.');
      } else {
        setSession(null);
        sessionStorage.removeItem(storageKey);
        toast.success('Focus session finished');
      }
    };
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [session, storageKey, toast]);

  const start = (task: Task) => {
    const current = Date.now();
    setNow(current);
    setSession({ taskTitle: task.title, phase: 'focus', end: current + WORK, remaining: WORK });
  };
  const stop = () => {
    setSession(null);
    sessionStorage.removeItem(storageKey);
  };
  const togglePause = () => {
    if (!session) return;
    const current = Date.now();
    setNow(current);
    setSession(session.end === null
      ? { ...session, end: current + session.remaining }
      : { ...session, end: null, remaining: Math.max(0, session.end - current) });
  };

  const remaining = session ? (session.end === null ? session.remaining : Math.max(0, session.end - now)) : 0;
  const seconds = Math.ceil(remaining / 1000);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <FocusContext.Provider value={start}>
      {children}
      {session && (
        <aside aria-label="Focus timer" className="fixed z-[60] bottom-4 right-4 w-[min(17rem,calc(100vw-2rem))] jk-card p-4 shadow-xl">
          <div className="flex justify-between items-center gap-3">
            <h2 className="flex items-center gap-2 text-sm font-bold"><Timer className="w-4 h-4 text-[var(--mint)]" />{session.phase === 'focus' ? 'Focus' : 'Break'}</h2>
            <button type="button" aria-label="Stop focus timer" onClick={stop} className="rounded p-1 hover:bg-[var(--surface-2)]"><X className="w-4 h-4" /></button>
          </div>
          <p className="text-xs text-[var(--ink-3)] truncate mt-1" title={session.taskTitle}>{session.taskTitle}</p>
          <div className="flex justify-between items-center mt-2 gap-3">
            <p role="timer" className="font-mono text-3xl font-bold tabular-nums">{clock}</p>
            <Button variant="outline" size="sm" onClick={togglePause}>{session.end === null ? 'Resume' : 'Pause'}</Button>
          </div>
          <progress className="w-full h-1.5 mt-2 accent-[var(--mint)]" aria-label="Time remaining" max={session.phase === 'focus' ? WORK : BREAK} value={remaining} />
        </aside>
      )}
    </FocusContext.Provider>
  );
}
