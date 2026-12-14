'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  PlusCircle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FilterX,
  List,
  LayoutGrid,
  CalendarDays,
  Download,
} from 'lucide-react';
import { TASKS_CHANGED, taskService } from '../../services/task.service';
import { tagService } from '../../services/tag.service';
import {
  CreateTaskInput,
  ProjectDetail,
  QueryTaskParams,
  Tag,
  Task,
  TaskListResponse,
  TaskStatus,
} from '../../types';
import { TaskFilterBar } from './task-filter-bar';
import { TaskItem } from './task-item';
import { KanbanBoard } from './kanban-board';
import { TaskModal } from './task-modal';
import { TaskDetailModal } from './task-detail-modal';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton, TaskRowSkeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';
import { useToast } from '../../components/ui/toast';
import { getErrorMessage, isMissingResource } from '../../lib/api-client';
import { useWorkspaceRealtime } from '../../hooks/use-workspace-realtime';
import { CalendarView } from './calendar-view';
import { downloadTasks } from './export-tasks';
import { ProjectProgress } from './project-progress';

export type ViewMode = 'list' | 'board' | 'calendar';

const VIEW_OPTIONS = [
  { mode: 'list', label: 'List', Icon: List },
  { mode: 'board', label: 'Board', Icon: LayoutGrid },
  { mode: 'calendar', label: 'Calendar', Icon: CalendarDays },
] as const;

export function TasksView({
  isCreateOpen,
  setIsCreateOpen,
  project,
  refreshProject,
}: {
  isCreateOpen: boolean;
  setIsCreateOpen: (open: boolean) => void;
  project?: ProjectDetail;
  refreshProject?: () => void;
}) {
  const projectId = project?.id;
  const workspaceId = project?.workspace.id;
  const [tasksData, setTasksData] = useState<TaskListResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [createInitialStatus, setCreateInitialStatus] = useState<TaskStatus>('TODO');
  const [userTags, setUserTags] = useState<Tag[]>([]);
  const [month, setMonth] = useState(() => new Date());
  const [createDueDate, setCreateDueDate] = useState('');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [calendarTasks, setCalendarTasks] = useState<Task[]>([]);
  const request = useRef(0);
  const liveRefresh = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const changedTaskIds = useRef(new Set<string>());
  const refreshAll = useRef(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const linkedTaskId = searchParams.get('task');

  const [filters, setFilters] = useState<QueryTaskParams>(() => ({
    page: 1,
    limit: 8,
    search: searchParams.get('search') ?? '',
    status: (searchParams.get('status') as TaskStatus | null) ?? '',
    priority: '',
    tagId: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  }));

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [progressRevision, setProgressRevision] = useState(0);
  const [detailRevision, setDetailRevision] = useState(0);

  const toast = useToast();

  useEffect(() => {
    let active = true;
    tagService.getTags(workspaceId).then((tags) => {
      if (active) setUserTags(tags);
    }).catch(() => {});
    return () => { active = false; };
  }, [workspaceId]);

  const handleTagCreated = (tag: Tag) => {
    setUserTags((tags) => [...tags, tag].sort((a, b) => a.name.localeCompare(b.name)));
  };

  const fetchTasks = useCallback(async ({ showLoading = true, showErrors = true } = {}) => {
    const current = ++request.current;
    if (showLoading) setIsLoading(true);
    try {
      if (viewMode === 'calendar') {
        const year = month.getFullYear();
        const monthIndex = month.getMonth();
        const tasks = await taskService.exportTasks({
          ...filters,
          projectId,
          dueFrom: new Date(year, monthIndex, 1).toISOString(),
          dueBefore: new Date(year, monthIndex + 1, 1).toISOString(),
        });
        if (current === request.current) setCalendarTasks(tasks);
        return;
      }
      const res = await taskService.getTasks({ ...filters, projectId });
      if (current !== request.current) return;
      if (res.meta.page > res.meta.totalPages) {
        setFilters((prev) => ({ ...prev, page: res.meta.totalPages }));
      }
      setTasksData(res);
    } catch (error) {
      if (current === request.current && showErrors) toast.error(getErrorMessage(error));
    } finally {
      if (current === request.current) setIsLoading(false);
    }
  }, [filters, month, projectId, toast, viewMode]);

  useEffect(() => {
    void fetchTasks();
    const refresh = () => { void fetchTasks({ showLoading: false }); };
    window.addEventListener(TASKS_CHANGED, refresh);
    return () => {
      request.current++;
      window.removeEventListener(TASKS_CHANGED, refresh);
    };
  }, [fetchTasks]);

  useEffect(() => {
    if (!linkedTaskId) return;
    let active = true;
    taskService.getTaskById(linkedTaskId).then((task) => {
      if (!active) return;
      if ((task.projectId ?? undefined) === projectId) setSelectedTask(task);
      else toast.error('This task belongs to another list');
    }).catch((error) => {
      if (active) toast.error(getErrorMessage(error));
    });
    return () => { active = false; };
  }, [linkedTaskId, projectId, toast]);

  const closeTask = useCallback(() => {
    setSelectedTask(null);
    if (linkedTaskId) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('task');
      router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false });
    }
  }, [linkedTaskId, pathname, router, searchParams]);

  const selectedTaskId = selectedTask?.id;
  const latestRefresh = useRef({ fetchTasks, selectedTaskId, closeTask });
  latestRefresh.current = { fetchTasks, selectedTaskId, closeTask };
  const detailRequest = useRef(0);

  useEffect(() => () => {
    clearTimeout(liveRefresh.current);
    detailRequest.current++;
  }, []);

  const queueRefresh = (taskIds?: string[]) => {
    if (!taskIds) refreshAll.current = true;
    taskIds?.forEach((id) => changedTaskIds.current.add(id));
    if (liveRefresh.current) return;
    liveRefresh.current = setTimeout(() => {
      liveRefresh.current = undefined;
      const latest = latestRefresh.current;
      const id = latest.selectedTaskId;
      const refreshDetail = id && (refreshAll.current || changedTaskIds.current.has(id));
      refreshAll.current = false;
      changedTaskIds.current.clear();
      void latest.fetchTasks({ showLoading: false, showErrors: false });
      setProgressRevision((value) => value + 1);
      if (!refreshDetail || !id) return;
      const current = ++detailRequest.current;
      taskService.getTaskById(id).then((updated) => {
        if (current !== detailRequest.current || latestRefresh.current.selectedTaskId !== id) return;
        setSelectedTask((task) => task?.id === id ? updated : task);
        setDetailRevision((value) => value + 1);
      }).catch((error) => {
        if (current === detailRequest.current && latestRefresh.current.selectedTaskId === id && isMissingResource(error)) {
          latestRefresh.current.closeTask();
        }
      });
    }, 100);
  };

  const syncProjectMetadata = () => {
    if (!workspaceId) return;
    refreshProject?.();
    tagService.getTags(workspaceId).then(setUserTags).catch(() => {});
  };
  const live = useWorkspaceRealtime(workspaceId, {
    onReady: () => { syncProjectMetadata(); queueRefresh(); },
    onTasks: ({ projectId: changedProject, taskIds }) => {
      if (changedProject === (projectId ?? null)) queueRefresh(taskIds);
    },
    onWorkspace: ({ projectMetadataChanged }) => {
      if (projectMetadataChanged) { syncProjectMetadata(); queueRefresh(); }
    },
    onRevoked: () => router.replace('/workspaces'),
  });

  const handleViewModeChange = (mode: ViewMode) => {
    setCheckedIds([]);
    setViewMode(mode);
    setFilters((prev) => ({
      ...prev,
      page: 1,
      limit: mode === 'board' ? 50 : 8,
    }));
  };

  const handleFilterChange = (newFilters: Partial<QueryTaskParams>) => {
    setCheckedIds([]);
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const handleResetFilters = () => {
    setCheckedIds([]);
    setFilters({
      page: 1,
      limit: viewMode === 'board' ? 50 : 8,
      search: '',
      status: '',
      priority: '',
      tagId: '',
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
  };

  const handleCreateTask = async (data: CreateTaskInput) => {
    try {
      setIsSubmitting(true);
      await taskService.createTask({ ...data, projectId });
      toast.success('Task created successfully!');
      setIsCreateOpen(false);
      setCreateInitialStatus('TODO');
      setCreateDueDate('');
      tagService.getTags(workspaceId).then(setUserTags).catch(() => {});
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateTask = async (data: CreateTaskInput) => {
    if (!editingTask) return;
    try {
      setIsSubmitting(true);
      await taskService.updateTask(editingTask.id, data);
      toast.success('Task updated successfully!');
      setEditingTask(null);
      tagService.getTags(workspaceId).then(setUserTags).catch(() => {});
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async (task: Task, newStatus: TaskStatus) => {
    if (task.status === newStatus) return;

    try {
      const updated = await taskService.updateStatus(task.id, newStatus);
      if (viewMode === 'board' && latestRefresh.current.fetchTasks === fetchTasks) {
        setTasksData((current) => current && ({
          ...current,
          data: current.data.flatMap((item) => {
            if (item.id !== updated.id || item.updatedAt > updated.updatedAt) return [item];
            if (filters.status && updated.status !== filters.status) return [];
            return [updated];
          }),
        }));
      }
      toast.success(`Moved to ${newStatus.replace('_', ' ')}`);
    } catch (error) {
      toast.error(`Failed to update status: ${getErrorMessage(error)}`);
    }
  };

  const handleReschedule = async (task: Task, date: string) => {
    if (!task.dueDate) return;
    const [year, monthNumber, day] = date.split('-').map(Number);
    const dueDate = new Date(task.dueDate);
    dueDate.setFullYear(year, monthNumber - 1, day);

    try {
      const updated = await taskService.updateTask(task.id, {
        dueDate: dueDate.toISOString(),
        recurrenceTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      setCalendarTasks((tasks) => tasks.map((item) => item.id === task.id ? updated : item));
      setMonth((current) => {
        if (current !== month || (year === current.getFullYear() && monthNumber - 1 === current.getMonth())) return current;
        return new Date(year, monthNumber - 1, 1);
      });
      toast.success('Deadline updated');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleQuickAdd = (status: TaskStatus, date = '') => {
    setCreateInitialStatus(status);
    setCreateDueDate(date);
    setIsCreateOpen(true);
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    try {
      setIsSubmitting(true);
      await taskService.deleteTask(deletingTask.id);
      toast.success('Task deleted successfully');
      setDeletingTask(null);
      setCheckedIds((ids) => ids.filter((id) => id !== deletingTask.id));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkAction = async (status?: TaskStatus) => {
    if (checkedIds.length === 0 || isSubmitting) return;
    try {
      setIsSubmitting(true);
      if (status) await taskService.bulkStatus(checkedIds, status, projectId);
      else await taskService.bulkDelete(checkedIds, projectId);
      toast.success(status ? 'Selected tasks updated' : 'Selected tasks deleted');
      setCheckedIds([]);
      setConfirmBulkDelete(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExport = async (format: 'csv' | 'json') => {
    try {
      setIsExporting(true);
      downloadTasks(await taskService.exportTasks({ ...filters, projectId }), format);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[var(--ink)]">
            {project?.name ?? 'My Tasks'}
          </h1>
          {project && <p role="status" className="mt-1 flex items-center gap-2 text-xs text-[var(--ink-3)]">
            <span aria-hidden="true" className={`size-2 rounded-full ${live ? 'bg-[var(--mint)]' : 'bg-[var(--ink-3)]'}`} />
            {live ? 'Live updates connected' : 'Connecting live updates…'}
          </p>}
          {(!project || project.description) && (
            <p className="mt-1 break-words text-sm text-[var(--ink-3)]">
              {project ? project.description : 'Your personal tasks, in one place.'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto sm:justify-end">
          <div className="flex items-center bg-[var(--surface-2)] p-1 rounded-[10px] border border-[var(--edge)]">
            {VIEW_OPTIONS.map(({ mode, label, Icon }) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewMode === mode}
                onClick={() => handleViewModeChange(mode)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors ${viewMode === mode ? 'bg-[var(--ink)] text-[var(--paper)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'}`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          <Button
            variant="accent"
            onClick={() => handleQuickAdd('TODO')}
          >
            <PlusCircle className="w-4 h-4 mr-2" />
            Create Task
          </Button>
        </div>
      </div>

      {project && <ProjectProgress projectId={project.id} workspaceId={project.workspace.id} revision={progressRevision} />}

      <TaskFilterBar
        filters={filters}
        onFilterChange={handleFilterChange}
        onReset={handleResetFilters}
        tags={userTags}
      />

      {project && (
        <label className="inline-flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="accent-[var(--accent)]"
            checked={filters.assignedToMe === 'true'}
            onChange={(event) => handleFilterChange({ assignedToMe: event.target.checked ? 'true' : undefined, page: 1 })}
          />
          Assigned to me
        </label>
      )}

      {viewMode === 'list' && (
        <div className="flex flex-wrap items-center gap-2">
          {tasksData && tasksData.data.length > 0 && (
            <label className="inline-flex items-center gap-2 mr-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={tasksData.data.every((task) => checkedIds.includes(task.id))}
                disabled={isLoading || isSubmitting}
                onChange={(event) => setCheckedIds(event.target.checked ? tasksData.data.map((task) => task.id) : [])}
                className="accent-[var(--accent)]"
              />
              Select page
            </label>
          )}
          {checkedIds.length > 0 && (
            <>
              <span className="text-xs text-[var(--ink-3)]">{checkedIds.length} selected</span>
              <select
                aria-label="Change status of selected tasks"
                value=""
                disabled={isLoading || isSubmitting}
                onChange={(event) => handleBulkAction(event.target.value as TaskStatus)}
                className="rounded-[9px] border border-[var(--edge)] bg-[var(--field)] px-2 py-1.5 text-xs"
              >
                <option value="" disabled>Move to…</option>
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="DONE">Done</option>
              </select>
              <Button size="sm" variant="danger" disabled={isLoading || isSubmitting} onClick={() => setConfirmBulkDelete(true)}>Delete selected</Button>
            </>
          )}
          <div className="flex gap-2 sm:ml-auto">
            <Button size="sm" variant="outline" disabled={isExporting} onClick={() => handleExport('csv')}>
              <Download className="w-3.5 h-3.5 mr-1" /> Export CSV
            </Button>
            <Button size="sm" variant="outline" disabled={isExporting} onClick={() => handleExport('json')}>Export JSON</Button>
          </div>
        </div>
      )}

      {viewMode === 'calendar' ? (
        <CalendarView
          month={month}
          tasks={calendarTasks}
          loading={isLoading}
          onMonthChange={setMonth}
          onCreate={(date) => handleQuickAdd('TODO', date)}
          onView={setSelectedTask}
          onReschedule={handleReschedule}
        />
      ) : viewMode === 'board' ? (
        isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6" role="status" aria-label="Loading board" aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="h-10 rounded-lg" />
                <Skeleton className="h-32 rounded-lg" />
                <Skeleton className="h-32 rounded-lg" />
              </div>
            ))}
          </div>
        ) : (
          <KanbanBoard
            tasks={tasksData?.data || []}
            onView={(t) => setSelectedTask(t)}
            onEdit={(t) => setEditingTask(t)}
            onDelete={(t) => setDeletingTask(t)}
            onStatusChange={handleStatusChange}
            onQuickAdd={handleQuickAdd}
          />
        )
      ) : (
        <div className="space-y-3">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => <TaskRowSkeleton key={i} />)
          ) : tasksData && tasksData.data.length > 0 ? (
            tasksData.data.map((task) => (
              <div key={task.id} className="flex items-start gap-2 sm:gap-3">
                <input
                  type="checkbox"
                  aria-label={`Select ${task.title}`}
                  checked={checkedIds.includes(task.id)}
                  disabled={isSubmitting}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setCheckedIds((ids) => checked ? [...ids, task.id] : ids.filter((id) => id !== task.id));
                  }}
                  className="mt-6 shrink-0 accent-[var(--accent)]"
                />
                <div className="flex-1 min-w-0">
                  <TaskItem
                    task={task}
                    onView={setSelectedTask}
                    onEdit={setEditingTask}
                    onDelete={setDeletingTask}
                    onStatusChange={handleStatusChange}
                  />
                </div>
              </div>
            ))
          ) : (
            <EmptyState
              icon={
                filters.search || filters.status || filters.priority || filters.assignedToMe
                  ? FilterX
                  : CheckSquare
              }
              title={
                filters.search || filters.status || filters.priority || filters.assignedToMe
                  ? 'No matching tasks found'
                  : 'No tasks created yet'
              }
              description={
                filters.search || filters.status || filters.priority || filters.assignedToMe
                  ? 'Try adjusting your search criteria or resetting filters.'
                  : 'Get started by creating your very first task now.'
              }
              actionText={
                filters.search || filters.status || filters.priority || filters.assignedToMe
                  ? 'Reset Filters'
                  : 'Create Task'
              }
              onAction={
                filters.search || filters.status || filters.priority || filters.assignedToMe
                  ? handleResetFilters
                  : () => setIsCreateOpen(true)
              }
            />
          )}
        </div>
      )}

      {viewMode === 'list' && tasksData && tasksData.meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[var(--edge)] pt-4 px-2">
          <p className="text-xs font-mono text-[var(--ink-3)]">
            Showing Page{' '}
            <strong className="text-[var(--ink)]">{tasksData.meta.page}</strong> of{' '}
            <strong className="text-[var(--ink)]">{tasksData.meta.totalPages}</strong> (
            {tasksData.meta.total} total tasks)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!tasksData.meta.hasPrevPage}
              onClick={() =>
                handleFilterChange({ page: (filters.page || 1) - 1 })
              }
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!tasksData.meta.hasNextPage}
              onClick={() =>
                handleFilterChange({ page: (filters.page || 1) + 1 })
              }
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      <TaskModal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setCreateInitialStatus('TODO');
          setCreateDueDate('');
        }}
        onSubmit={handleCreateTask}
        initialDueDate={createDueDate}
        members={project?.workspace.members}
        workspaceId={workspaceId}
        onTagCreated={handleTagCreated}
        initialStatus={createInitialStatus}
        isLoading={isSubmitting}
      />

      <TaskModal
        isOpen={!!editingTask}
        onClose={() => setEditingTask(null)}
        onSubmit={handleUpdateTask}
        task={editingTask}
        members={project?.workspace.members}
        workspaceId={workspaceId}
        onTagCreated={handleTagCreated}
        isLoading={isSubmitting}
      />

      <TaskDetailModal
        remoteActivityRevision={detailRevision}
        key={selectedTask?.id}
        isOpen={!!selectedTask}
        onClose={closeTask}
        task={selectedTask}
        onEdit={(t) => setEditingTask(t)}
        onDelete={(t) => setDeletingTask(t)}
        onTaskUpdated={(updatedTask) => {
          setSelectedTask((current) => current?.id === updatedTask.id ? updatedTask : current);
          setCalendarTasks((tasks) => tasks.map((task) => task.id === updatedTask.id ? updatedTask : task));
          setTasksData((prev) =>
            prev
              ? {
                  ...prev,
                  data: prev.data.map((t) =>
                    t.id === updatedTask.id ? updatedTask : t,
                  ),
                }
              : prev,
          );
        }}
      />

      <ConfirmDialog
        isOpen={confirmBulkDelete}
        onClose={() => { if (!isSubmitting) setConfirmBulkDelete(false); }}
        onConfirm={() => handleBulkAction()}
        title="Delete selected tasks"
        message={`Permanently delete the ${checkedIds.length} selected tasks?`}
        confirmText="Delete selected"
        isLoading={isSubmitting}
      />

      <ConfirmDialog
        isOpen={!!deletingTask}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
        title="Delete Task"
        message={`Are you sure you want to permanently delete "${deletingTask?.title}"? This action cannot be undone.`}
        confirmText="Delete Task"
        isLoading={isSubmitting}
      />
    </div>
  );
}
