'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  ListTodo,
  AlertTriangle,
  TrendingUp,
  Layers,
  ArrowRight,
  PlusCircle,
} from 'lucide-react';
import { dashboardService } from '../../services/dashboard.service';
import { DashboardStats } from '../../types';
import { StatCardSkeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';
import { useToast } from '../../components/ui/toast';
import { getErrorMessage } from '../../lib/api-client';
import { TASKS_CHANGED } from '../../services/task.service';
import { Analytics } from './analytics';

export function DashboardView({
  onOpenCreateModal,
}: {
  onOpenCreateModal: () => void;
}) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const toast = useToast();

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      const data = await dashboardService.getStats();
      setStats(data);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    window.addEventListener(TASKS_CHANGED, fetchStats);
    return () => window.removeEventListener(TASKS_CHANGED, fetchStats);
  }, []);

  return (
    <div className="space-y-8">
      {/* Jellykit Editorial Hero Banner */}
      <div className="jk-card p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative overflow-hidden">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--edge)] text-[11px] font-semibold text-[var(--ink-2)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--mint)]" />
            TaskFlow · Productivity Workspace
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.04em] leading-[1.02] text-[var(--ink)]">
            Organize your <span className="jk-mark">workflow.</span>
          </h1>
          <p className="text-[var(--ink-3)] text-sm max-w-xl leading-relaxed">
            Stay on top of deadlines, manage priorities on Kanban or List view, and track your real-time progress.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Button variant="accent" onClick={onOpenCreateModal}>
            <PlusCircle className="w-4 h-4 mr-2" />
            Create Task
          </Button>
          <Link
            href="/tasks"
            className="inline-flex items-center justify-center px-4 py-2 text-[13px] font-semibold rounded-[10px] bg-[var(--surface-2)] border border-[var(--edge-strong)] text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--paper)] transition-colors duration-150"
          >
            All Tasks
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Link>
        </div>
      </div>

      <Analytics />

      {/* Overdue Warning Alert */}
      {!isLoading && stats && stats.overdueTasks > 0 && (
        <div className="flex items-center gap-3 p-4 bg-[var(--danger-soft)] border border-[var(--danger)]/35 rounded-[12px] text-[var(--ink)] text-sm">
          <AlertTriangle className="w-5 h-5 text-[var(--danger)] shrink-0" />
          <p>
            You have{' '}
            <strong className="font-bold underline text-[var(--danger)]">
              {stats.overdueTasks} overdue{' '}
              {stats.overdueTasks === 1 ? 'task' : 'tasks'}
            </strong>{' '}
            requiring your attention.{' '}
            <Link
              href="/tasks?status=TODO"
              className="font-bold text-[var(--yellow)] underline hover:opacity-80"
            >
              View overdue tasks &rarr;
            </Link>
          </p>
        </div>
      )}

      {/* Stat Cards Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-extrabold tracking-tight text-[var(--ink)]">
            Task Statistics Overview
          </h3>
          <span className="text-xs font-mono text-[var(--ink-3)]">
            06 metrics
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : stats ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Total Tasks */}
            <div className="jk-card jk-press p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
                  Total Tasks
                </p>
                <p className="text-3xl font-extrabold font-mono text-[var(--ink)] mt-1.5">
                  {stats.totalTasks}
                </p>
              </div>
              <div
                className="w-11 h-11 rounded-[10px] border border-[var(--edge-strong)] flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--blue)', color: 'var(--on-cat)' }}
              >
                <Layers className="w-5 h-5" />
              </div>
            </div>

            {/* Completed Tasks */}
            <div className="jk-card jk-press p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
                  Completed
                </p>
                <p className="text-3xl font-extrabold font-mono text-[var(--mint)] mt-1.5">
                  {stats.completedTasks}
                </p>
              </div>
              <div
                className="w-11 h-11 rounded-[10px] border border-[var(--edge-strong)] flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--mint)', color: 'var(--on-cat)' }}
              >
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            {/* In Progress Tasks */}
            <div className="jk-card jk-press p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
                  In Progress
                </p>
                <p className="text-3xl font-extrabold font-mono text-[var(--yellow)] mt-1.5">
                  {stats.inProgressTasks}
                </p>
              </div>
              <div
                className="w-11 h-11 rounded-[10px] border border-[var(--edge-strong)] flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--yellow)', color: 'var(--on-cat)' }}
              >
                <Clock className="w-5 h-5" />
              </div>
            </div>

            {/* Pending Tasks */}
            <div className="jk-card jk-press p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
                  To Do (Pending)
                </p>
                <p className="text-3xl font-extrabold font-mono text-[var(--ink)] mt-1.5">
                  {stats.pendingTasks}
                </p>
              </div>
              <div
                className="w-11 h-11 rounded-[10px] border border-[var(--edge-strong)] flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--lavender)',
                  color: 'var(--on-cat)',
                }}
              >
                <ListTodo className="w-5 h-5" />
              </div>
            </div>

            {/* Overdue Tasks */}
            <div className="jk-card jk-press p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
                  Overdue
                </p>
                <p
                  className={`text-3xl font-extrabold font-mono mt-1.5 ${
                    stats.overdueTasks > 0 ? 'text-[var(--coral)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {stats.overdueTasks}
                </p>
              </div>
              <div
                className="w-11 h-11 rounded-[10px] border border-[var(--edge-strong)] flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--coral)', color: 'var(--on-cat)' }}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>

            {/* Completion Rate */}
            <div className="jk-card jk-press p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
                    Completion Rate
                  </p>
                  <p className="text-3xl font-extrabold font-mono text-[var(--cyan)] mt-1.5">
                    {stats.completionRate}%
                  </p>
                </div>
                <div
                  className="w-11 h-11 rounded-[10px] border border-[var(--edge-strong)] flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--cyan)', color: 'var(--on-cat)' }}
                >
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>

              <div className="w-full bg-[var(--surface-2)] border border-[var(--edge)] rounded-full h-2 mt-4 overflow-hidden">
                <div
                  className="bg-[var(--mint)] h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, stats.completionRate))}%`,
                  }}
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
