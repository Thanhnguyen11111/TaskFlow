'use client';

import React from 'react';
import { Calendar, Edit2, Trash2, Eye, CheckSquare } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../../components/ui/badge';
import { TagBadge } from '../../components/ui/tag-badge';
import { Task, TaskStatus } from '../../types';

export interface TaskItemProps {
  task: Task;
  onView: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
}

export function TaskItem({
  task,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskItemProps) {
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

  const totalSubtasks = task.subtasks?.length ?? 0;
  const doneSubtasks =
    task.subtasks?.filter((s) => s.isCompleted).length ?? 0;

  return (
    <div className="jk-card jk-press p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 group">
      <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onView(task)}>
        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {isOverdue && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/35">
              Overdue
            </span>
          )}
        </div>
        <h4 className="text-base font-bold text-[var(--ink)] group-hover:text-[var(--yellow)] transition-colors duration-150 truncate">
          {task.title}
        </h4>
        {task.projectId && <p className="mt-1 truncate text-xs text-[var(--ink-3)]">Assignee · {task.assignee?.user.name ?? 'Unassigned'}</p>}
        {task.description && (
          <p className="text-xs text-[var(--ink-3)] mt-1 line-clamp-1">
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
        {totalSubtasks > 0 && (
          <div className="flex items-center gap-2 mt-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[var(--ink-2)]">
              <CheckSquare className="w-3.5 h-3.5 text-[var(--mint)]" />
              {doneSubtasks}/{totalSubtasks}
            </span>
            <div className="w-24 h-1.5 bg-[var(--surface-2)] rounded-full overflow-hidden border border-[var(--edge)]">
              <div
                className="h-full bg-[var(--mint)] transition-all duration-200"
                style={{
                  width: `${Math.round((doneSubtasks / totalSubtasks) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-3 md:pt-0 border-[var(--edge)]">
        {formattedDueDate ? (
          <div
            className={`flex items-center gap-1.5 text-xs font-mono font-medium ${
              isOverdue ? 'text-[var(--danger)]' : 'text-[var(--ink-3)]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{formattedDueDate}</span>
          </div>
        ) : (
          <div className="text-xs font-mono text-[var(--ink-4)]">No deadline</div>
        )}

        <select
          value={task.status}
          onChange={(e) => onStatusChange(task, e.target.value as TaskStatus)}
          className="text-xs font-semibold py-1.5 px-2.5 bg-[var(--field)] border border-[var(--edge-strong)] rounded-[8px] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        >
          <option value="TODO">To Do</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="DONE">Done</option>
        </select>

        <div className="flex items-center gap-1">
          <button
            onClick={() => onView(task)}
            title="View Details"
            className="p-1.5 text-[var(--ink-3)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => onEdit(task)}
            title="Edit Task"
            className="p-1.5 text-[var(--ink-3)] hover:text-[var(--yellow)] hover:bg-[var(--surface-2)] rounded-lg transition-colors"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDelete(task)}
            title="Delete Task"
            className="p-1.5 text-[var(--ink-3)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
