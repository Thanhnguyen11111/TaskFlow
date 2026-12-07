'use client';

import React from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { QueryTaskParams, Tag, TaskPriority, TaskStatus } from '../../types';

export interface TaskFilterBarProps {
  filters: QueryTaskParams;
  onFilterChange: (newFilters: Partial<QueryTaskParams>) => void;
  onReset: () => void;
  tags?: Tag[];
}

export function TaskFilterBar({
  filters,
  onFilterChange,
  onReset,
  tags = [],
}: TaskFilterBarProps) {
  const selectClass =
    'w-full px-3 py-2 text-sm text-[var(--ink)] bg-[var(--field)] border border-[var(--edge-strong)] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-colors';

  return (
    <div className="jk-card p-4 space-y-3">
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--ink-3)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search tasks by title..."
            value={filters.search || ''}
            onChange={(e) => onFilterChange({ search: e.target.value, page: 1 })}
            className="w-full pl-10 pr-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-4)] bg-[var(--field)] border border-[var(--edge-strong)] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-colors"
          />
        </div>

        <div className="w-full md:w-44">
          <select
            value={filters.status || ''}
            onChange={(e) =>
              onFilterChange({
                status: e.target.value as TaskStatus | '',
                page: 1,
              })
            }
            className={selectClass}
          >
            <option value="">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="DONE">Done</option>
          </select>
        </div>

        <div className="w-full md:w-44">
          <select
            value={filters.priority || ''}
            onChange={(e) =>
              onFilterChange({
                priority: e.target.value as TaskPriority | '',
                page: 1,
              })
            }
            className={selectClass}
          >
            <option value="">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
        </div>

        {tags.length > 0 && (
          <div className="w-full md:w-44">
            <select
              value={filters.tagId || ''}
              onChange={(e) =>
                onFilterChange({ tagId: e.target.value || undefined, page: 1 })
              }
              className={selectClass}
            >
              <option value="">All Tags</option>
              {tags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  • {tag.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="w-full md:w-48">
          <select
            value={`${filters.sortBy || 'createdAt'}_${filters.sortOrder || 'desc'}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split('_');
              onFilterChange({
                sortBy: sortBy as QueryTaskParams['sortBy'],
                sortOrder: sortOrder as 'asc' | 'desc',
                page: 1,
              });
            }}
            className={selectClass}
          >
            <option value="createdAt_desc">Newest Created</option>
            <option value="createdAt_asc">Oldest Created</option>
            <option value="dueDate_asc">Due Date (Earliest)</option>
            <option value="dueDate_desc">Due Date (Latest)</option>
            <option value="title_asc">Title (A - Z)</option>
            <option value="title_desc">Title (Z - A)</option>
          </select>
        </div>

        <button
          onClick={onReset}
          title="Reset filters"
          className="p-2 text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] rounded-[10px] border border-[var(--edge-strong)] transition-colors shrink-0 flex items-center justify-center"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
