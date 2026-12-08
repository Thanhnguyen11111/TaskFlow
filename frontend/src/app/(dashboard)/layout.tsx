'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../hooks/use-auth';
import { Navbar } from '../../components/layout/navbar';
import { Sidebar } from '../../components/layout/sidebar';
import { CommandPalette } from '../../components/layout/command-palette';
import { TaskModal } from '../../features/tasks/task-modal';
import { taskService } from '../../services/task.service';
import { useToast } from '../../components/ui/toast';
import { getErrorMessage } from '../../lib/api-client';
import { FocusTimerProvider } from '../../features/tasks/focus-timer';
import { CreateTaskInput } from '../../types';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const toast = useToast();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--paper)]">
        <div className="w-8 h-8 border-4 border-[var(--yellow)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const handleGlobalCreateTask = async (data: CreateTaskInput) => {
    try {
      setIsSubmitting(true);
      await taskService.createTask(data);
      toast.success('Task created successfully!');
      setIsCreateOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FocusTimerProvider userId={user.id} key={user.id}>
      <div className="min-h-screen bg-[var(--paper)] flex flex-col">
        <Navbar onOpenCommandPalette={() => setIsPaletteOpen(true)} />
        <div className="flex-1 flex w-full">
          <Sidebar onOpenCreateModal={() => setIsCreateOpen(true)} />
          <main className="flex-1 min-w-0 p-4 sm:p-8 max-w-6xl mx-auto w-full overflow-y-auto">
            {children}
          </main>
        </div>

        <CommandPalette
          isOpen={isPaletteOpen}
          onClose={() => setIsPaletteOpen(false)}
          onOpenCreateModal={() => setIsCreateOpen(true)}
        />

        <TaskModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onSubmit={handleGlobalCreateTask}
          isLoading={isSubmitting}
        />
      </div>
    </FocusTimerProvider>
  );
}
