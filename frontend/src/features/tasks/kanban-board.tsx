'use client';

import React, { useState } from 'react';
import {
  Calendar,
  CheckSquare,
  Edit2,
  Eye,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import { PriorityBadge } from '../../components/ui/badge';
import { TagBadge } from '../../components/ui/tag-badge';
import { Task, TaskPriority, TaskStatus } from '../../types';

export interface KanbanBoardProps {
  tasks: Task[];
  onView: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onStatusChange: (task: Task, newStatus: TaskStatus) => void;
  onQuickAdd: (status: TaskStatus) => void;
}

interface ColumnConfig {
  status: TaskStatus;
  title: string;
  badgeBg: string;
  badgeText: string;
  borderHover: string;
}

const COLUMNS: ColumnConfig[] = [
  {
    status: 'TODO',
    title: 'To Do',
    badgeBg: 'bg-[var(--surface-2)] text-[var(--ink)] border-[var(--edge-strong)]',
    badgeText: 'text-[var(--ink-2)]',
    borderHover: 'border-[var(--yellow)] bg-[var(--yellow)]/10',
  },
  {
    status: 'IN_PROGRESS',
    title: 'In Progress',
    badgeBg: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/40',
    badgeText: 'text-[var(--warning)]',
    borderHover: 'border-[var(--warning)] bg-[var(--warning-soft)]',
  },
  {
    status: 'DONE',
    title: 'Done',
    badgeBg: 'bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/40',
    badgeText: 'text-[var(--success)]',
    borderHover: 'border-[var(--success)] bg-[var(--success-soft)]',
  },
];

export function KanbanBoard({
  tasks,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
  onQuickAdd,
}: KanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [activeDropColumn, setActiveDropColumn] = useState<TaskStatus | null>(null);

  const tasksByStatus: Record<TaskStatus, Task[]> = {
    TODO: tasks.filter((t) => t.status === 'TODO'),
    IN_PROGRESS: tasks.filter((t) => t.status === 'IN_PROGRESS'),
    DONE: tasks.filter((t) => t.status === 'DONE'),
  };

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedTaskId(taskId);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setActiveDropColumn(null);
  };

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (activeDropColumn !== status) {
      setActiveDropColumn(status);
    }
  };

  const handleDragLeave = (e: React.DragEvent, status: TaskStatus) => {
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      if (activeDropColumn === status) {
        setActiveDropColumn(null);
      }
    }
  };

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    setActiveDropColumn(null);
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;

    if (!taskId) return;

    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== targetStatus) {
      onStatusChange(task, targetStatus);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
      {COLUMNS.map((col) => {
        const columnTasks = tasksByStatus[col.status];
        const isColumnActive = activeDropColumn === col.status;

        return (
          <div
            key={col.status}
            onDragOver={(e) => handleDragOver(e, col.status)}
            onDragLeave={(e) => handleDragLeave(e, col.status)}
            onDrop={(e) => handleDrop(e, col.status)}
            className={`flex flex-col rounded-[14px] border bg-[var(--paper-2)] transition-colors duration-150 min-h-[500px] ${
              isColumnActive
                ? `${col.borderHover} ring-2 ring-[var(--yellow)] ring-offset-2 ring-offset-[var(--paper)] border-dashed`
                : 'border-[var(--edge)]'
            }`}
          >
            <div className="p-4 flex items-center justify-between border-b border-[var(--edge)] bg-[var(--surface)] rounded-t-[14px]">
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-sm tracking-tight text-[var(--ink)]">{col.title}</h3>
                <span
                  className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${col.badgeBg}`}
                >
                  {columnTasks.length}
                </span>
              </div>
              <button
                onClick={() => onQuickAdd(col.status)}
                title={`Add task to ${col.title}`}
                className="p-1.5 rounded-lg text-[var(--ink-3)] hover:text-[var(--on-cat)] hover:bg-[var(--yellow)] transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-3 flex-1 overflow-y-auto max-h-[70vh]">
              {columnTasks.length === 0 ? (
                <div className="h-32 flex flex-col items-center justify-center border border-dashed border-[var(--edge-strong)] jk-stripes rounded-[10px] text-xs text-[var(--ink-3)] p-4 text-center">
                  <span>No tasks in this column</span>
                  <span className="text-[11px] text-[var(--ink-4)] mt-1">
                    Drag tasks here to update
                  </span>
                </div>
              ) : (
                columnTasks.map((task) => {
                  const isBeingDragged = draggedTaskId === task.id;
                  const isOverdue =
                    task.status !== 'DONE' &&
                    task.dueDate &&
                    new Date(task.dueDate) < new Date();

                  const formattedDueDate = task.dueDate
                    ? new Date(task.dueDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })
                    : null;

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={handleDragEnd}
                      className={`group bg-[var(--surface)] rounded-[12px] border p-3.5 jk-press cursor-grab active:cursor-grabbing select-none ${
                        isBeingDragged
                          ? 'opacity-40 scale-95 border-dashed border-[var(--yellow)]'
                          : 'opacity-100 border-[var(--edge)] hover:border-[var(--edge-strong)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <PriorityBadge priority={task.priority} />
                        <GripVertical className="w-3.5 h-3.5 text-[var(--ink-4)] group-hover:text-[var(--ink-2)] transition-colors shrink-0 mt-0.5" />
                      </div>

                      <h4
                        onClick={() => onView(task)}
                        className="text-sm font-bold text-[var(--ink)] leading-snug hover:text-[var(--yellow)] transition-colors duration-150 cursor-pointer line-clamp-2"
                      >
                        {task.title}
                      </h4>
                      {task.projectId && <p className="mt-1 truncate text-xs text-[var(--ink-3)]">Assignee · {task.assignee?.user.name ?? 'Unassigned'}</p>}

                      {task.description && (
                        <p className="text-xs text-[var(--ink-3)] mt-1.5 line-clamp-2 leading-relaxed">
                          {task.description}
                        </p>
                      )}

                      {task.tags && task.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {task.tags.map((tag) => (
                            <TagBadge key={tag.id} tag={tag} />
                          ))}
                        </div>
                      )}

                      {task.subtasks && task.subtasks.length > 0 && (() => {
                        const done = task.subtasks.filter((s) => s.isCompleted).length;
                        const total = task.subtasks.length;
                        return (
                          <div className="flex items-center gap-2 mt-2.5">
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[var(--ink-3)]">
                              <CheckSquare className="w-3 h-3 text-[var(--mint)]" />
                              {done}/{total}
                            </span>
                            <div className="flex-1 h-1.5 bg-[var(--surface-2)] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[var(--mint)] transition-all duration-200"
                                style={{ width: `${Math.round((done / total) * 100)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex items-center justify-between pt-3 mt-3 border-t border-[var(--edge)] text-xs">
                        {formattedDueDate ? (
                          <div
                            className={`flex items-center gap-1 font-mono font-medium ${
                              isOverdue ? 'text-[var(--danger)]' : 'text-[var(--ink-3)]'
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            <span>{formattedDueDate}</span>
                          </div>
                        ) : (
                          <span className="font-mono text-[var(--ink-4)]">No date</span>
                        )}

                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => onView(task)}
                            title="View"
                            className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] rounded hover:bg-[var(--surface-2)] transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onEdit(task)}
                            title="Edit"
                            className="p-1 text-[var(--ink-3)] hover:text-[var(--yellow)] rounded hover:bg-[var(--surface-2)] transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDelete(task)}
                            title="Delete"
                            className="p-1 text-[var(--ink-3)] hover:text-[var(--danger)] rounded hover:bg-[var(--danger-soft)] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
