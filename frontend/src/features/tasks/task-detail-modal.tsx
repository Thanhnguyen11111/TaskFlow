'use client';

import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Edit2,
  Plus,
  Trash2,
  Timer,
  X,
} from 'lucide-react';
import { Modal } from '../../components/ui/modal';
import { Button } from '../../components/ui/button';
import { PriorityBadge, StatusBadge } from '../../components/ui/badge';
import { TagBadge } from '../../components/ui/tag-badge';
import { Subtask, Task } from '../../types';
import { taskService } from '../../services/task.service';
import { useToast } from '../../components/ui/toast';
import { getErrorMessage } from '../../lib/api-client';
import { TaskTimeline } from './task-timeline';
import { useStartFocus } from './focus-timer';

export interface TaskDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onTaskUpdated?: (updatedTask: Task) => void;
  remoteActivityRevision?: number;
}

export function TaskDetailModal({
  isOpen,
  onClose,
  task,
  onEdit,
  onDelete,
  onTaskUpdated,
  remoteActivityRevision = 0,
}: TaskDetailModalProps) {
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isUpdatingChecklist, setIsUpdatingChecklist] = useState(false);
  const [activityRevision, setActivityRevision] = useState(0);
  const startFocus = useStartFocus();
  const toast = useToast();

  useEffect(() => {
    setSubtasks(task?.subtasks ?? []);
  }, [task, isOpen]);

  useEffect(() => {
    setNewSubtaskTitle('');
  }, [task?.id, isOpen]);

  if (!task) return null;

  const syncTask = (nextSubtasks: Subtask[]) => {
    setSubtasks(nextSubtasks);
    onTaskUpdated?.({ ...task, subtasks: nextSubtasks });
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newSubtaskTitle.trim();
    if (!title || isAdding || isUpdatingChecklist) return;

    try {
      setIsAdding(true);
      const created = await taskService.addSubtask(task.id, title);
      syncTask([...subtasks, created]);
      setNewSubtaskTitle('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggleSubtask = async (subtask: Subtask) => {
    if (isUpdatingChecklist || isAdding) return;
    setIsUpdatingChecklist(true);
    try {
      const updated = await taskService.updateSubtask(task.id, subtask.id, {
        isCompleted: !subtask.isCompleted,
      });
      syncTask(subtasks.map((item) => item.id === updated.id ? updated : item));
      setActivityRevision((value) => value + 1);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsUpdatingChecklist(false);
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    if (isUpdatingChecklist || isAdding) return;
    setIsUpdatingChecklist(true);
    try {
      await taskService.deleteSubtask(task.id, subtaskId);
      syncTask(subtasks.filter((item) => item.id !== subtaskId));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsUpdatingChecklist(false);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'No deadline set';
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const isOverdue =
    task.status !== 'DONE' &&
    task.dueDate &&
    new Date(task.dueDate) < new Date();

  const completedCount = subtasks.filter((s) => s.isCompleted).length;
  const progressPct =
    subtasks.length > 0
      ? Math.round((completedCount / subtasks.length) * 100)
      : 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Task Details" maxWidth="2xl">
      <div className="space-y-5">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <StatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
            {isOverdue && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/35">
                Overdue
              </span>
            )}
          </div>
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)] leading-snug">
            {task.title}
          </h2>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => { startFocus(task); onClose(); }}>
            <Timer className="w-4 h-4 mr-1.5" />
            Start Focus
          </Button>
          {task.recurrence && <p className="mt-2 text-xs text-[var(--ink-3)]">Repeats {task.recurrence.toLowerCase()}</p>}
          {task.projectId && <p className="mt-2 text-xs text-[var(--ink-3)]">Assignee · {task.assignee?.user.name ?? 'Unassigned'}</p>}
        </div>

        <div>
          <h4 className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)] mb-1.5">
            Description
          </h4>
          <p className="text-sm text-[var(--ink-2)] whitespace-pre-wrap bg-[var(--surface-2)] p-3.5 rounded-[10px] border border-[var(--edge)] leading-relaxed">
            {task.description || 'No description provided.'}
          </p>
        </div>

        {task.tags && task.tags.length > 0 && (
          <div>
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)] mb-1.5">
              Tags
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {task.tags.map((tag) => (
                <TagBadge key={tag.id} tag={tag} />
              ))}
            </div>
          </div>
        )}

        {/* Subtasks Checklist */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-3)]">
              Checklist ({completedCount}/{subtasks.length})
            </h4>
            {subtasks.length > 0 && (
              <span className="text-[11px] font-mono font-bold text-[var(--mint)]">
                {progressPct}%
              </span>
            )}
          </div>

          {subtasks.length > 0 && (
            <div className="w-full h-1.5 bg-[var(--surface-2)] rounded-full overflow-hidden border border-[var(--edge)]">
              <div
                className="h-full bg-[var(--mint)] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {subtasks.length > 0 && (
            <div className="space-y-1.5">
              {subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center gap-2.5 p-2 rounded-[9px] bg-[var(--surface-2)] border border-[var(--edge)] group"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSubtask(sub)}
                    disabled={isUpdatingChecklist || isAdding}
                    aria-pressed={sub.isCompleted}
                    aria-label={`Toggle ${sub.title}`}
                    className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                      sub.isCompleted
                        ? 'bg-[var(--mint)] border-[var(--mint)] text-[var(--on-cat)]'
                        : 'border-[var(--edge-strong)] bg-[var(--field)] hover:border-[var(--yellow)]'
                    }`}
                  >
                    {sub.isCompleted && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <span
                    onClick={() => handleToggleSubtask(sub)}
                    className={`flex-1 text-xs cursor-pointer select-none ${
                      sub.isCompleted
                        ? 'line-through text-[var(--ink-4)]'
                        : 'text-[var(--ink)] font-medium'
                    }`}
                  >
                    {sub.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteSubtask(sub.id)}
                    disabled={isUpdatingChecklist || isAdding}
                    title="Delete subtask"
                    className="p-1 text-[var(--ink-4)] hover:text-[var(--danger)] opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddSubtask} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              placeholder="Add a checklist step..."
              maxLength={255}
              className="flex-1 px-3 py-1.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-4)] bg-[var(--field)] border border-[var(--edge-strong)] rounded-[9px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={!newSubtaskTitle.trim() || isAdding || isUpdatingChecklist}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-[var(--yellow)] text-[var(--on-cat)] rounded-[9px] border border-[var(--edge-strong)] hover:brightness-95 disabled:opacity-50 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>
        </div>

        {isOpen && <TaskTimeline key={task.id} taskId={task.id} revision={activityRevision + remoteActivityRevision} projectTask={!!task.projectId} />}

        <div className="grid grid-cols-2 gap-4 text-xs font-mono text-[var(--ink-3)] pt-3 border-t border-[var(--edge)]">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 shrink-0" />
            <span>
              <strong className="text-[var(--ink)]">Due:</strong>{' '}
              {formatDate(task.dueDate)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              <strong className="text-[var(--ink)]">Created:</strong>{' '}
              {formatDate(task.createdAt)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-[var(--edge)]">
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              onClose();
              onDelete(task);
            }}
          >
            <Trash2 className="w-4 h-4 mr-1.5" />
            Delete
          </Button>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={() => {
                onClose();
                onEdit(task);
              }}
            >
              <Edit2 className="w-4 h-4 mr-1.5" />
              Edit Task
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
