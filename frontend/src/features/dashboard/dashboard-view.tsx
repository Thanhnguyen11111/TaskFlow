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
  }, []);

  return (
    <div className="space-y-8">
      {/* Welcome & Action Banner - Flat Design */}
      <div className="bg-[#0D9488] rounded-2xl p-6 sm:p-8 text-white border border-[#0F766E] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-white/15 text-teal-50 mb-3">
            Productivity Hub
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome to TaskFlow
          </h1>
          <p className="text-teal-50 text-sm mt-1.5 max-w-xl">
            Stay organized, meet your deadlines, and track your task progress in real time.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="accent"
            className="font-semibold"
            onClick={onOpenCreateModal}
          >
            <PlusCircle className="w-4 h-4 mr-2" />
            Create Task
          </Button>
          <Link
            href="/tasks"
            className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-white text-[#134E4A] hover:bg-[#F0FDFA] transition-colors duration-150"
          >
            All Tasks
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Link>
        </div>
      </div>

      {/* Overdue Warning Alert */}
      {!isLoading && stats && stats.overdueTasks > 0 && (
        <div className="flex items-center gap-3 p-4 bg-orange-50 border border-orange-200 rounded-xl text-orange-900 text-sm">
          <AlertTriangle className="w-5 h-5 text-[#EA580C] shrink-0" />
          <p>
            You have{' '}
            <strong className="font-bold underline">
              {stats.overdueTasks} overdue{' '}
              {stats.overdueTasks === 1 ? 'task' : 'tasks'}
            </strong>{' '}
            requiring your attention.{' '}
            <Link
              href="/tasks?status=TODO"
              className="font-bold text-[#EA580C] underline hover:text-[#C2410C]"
            >
              View overdue tasks &rarr;
            </Link>
          </p>
        </div>
      )}

      {/* Stat Cards Grid */}
      <div>
        <h3 className="text-base font-bold text-[#134E4A] mb-4">
          Task Statistics Overview
        </h3>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : stats ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Total Tasks */}
            <div className="bg-white p-6 rounded-xl border border-teal-200/80 hover:border-[#0D9488] transition-colors duration-150 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Total Tasks
                </p>
                <p className="text-3xl font-extrabold text-[#134E4A] mt-1">
                  {stats.totalTasks}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-[#F0FDFA] text-[#0D9488] border border-teal-200 flex items-center justify-center">
                <Layers className="w-6 h-6" />
              </div>
            </div>

            {/* Completed Tasks */}
            <div className="bg-white p-6 rounded-xl border border-teal-200/80 hover:border-emerald-500 transition-colors duration-150 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Completed
                </p>
                <p className="text-3xl font-extrabold text-emerald-700 mt-1">
                  {stats.completedTasks}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>

            {/* In Progress Tasks */}
            <div className="bg-white p-6 rounded-xl border border-teal-200/80 hover:border-amber-500 transition-colors duration-150 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  In Progress
                </p>
                <p className="text-3xl font-extrabold text-amber-600 mt-1">
                  {stats.inProgressTasks}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
            </div>

            {/* Pending Tasks */}
            <div className="bg-white p-6 rounded-xl border border-teal-200/80 hover:border-slate-400 transition-colors duration-150 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  To Do (Pending)
                </p>
                <p className="text-3xl font-extrabold text-slate-800 mt-1">
                  {stats.pendingTasks}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center">
                <ListTodo className="w-6 h-6" />
              </div>
            </div>

            {/* Overdue Tasks */}
            <div className="bg-white p-6 rounded-xl border border-teal-200/80 hover:border-[#EA580C] transition-colors duration-150 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Overdue
                </p>
                <p
                  className={`text-3xl font-extrabold mt-1 ${
                    stats.overdueTasks > 0 ? 'text-[#EA580C]' : 'text-[#134E4A]'
                  }`}
                >
                  {stats.overdueTasks}
                </p>
              </div>
              <div
                className={`w-12 h-12 rounded-xl border flex items-center justify-center ${
                  stats.overdueTasks > 0
                    ? 'bg-orange-50 text-[#EA580C] border-orange-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>

            {/* Completion Rate */}
            <div className="bg-white p-6 rounded-xl border border-teal-200/80 hover:border-[#0D9488] transition-colors duration-150 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Completion Rate
                  </p>
                  <p className="text-3xl font-extrabold text-[#0D9488] mt-1">
                    {stats.completionRate}%
                  </p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-[#F0FDFA] text-[#0D9488] border border-teal-200 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6" />
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-[#E8F1F4] rounded-full h-2 mt-4 overflow-hidden">
                <div
                  className="bg-[#0D9488] h-2 rounded-full transition-all duration-300"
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
