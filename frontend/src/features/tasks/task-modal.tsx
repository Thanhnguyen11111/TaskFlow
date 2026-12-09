'use client';

import React, { useEffect, useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Modal } from '../../components/ui/modal';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { CreateTaskInput, Tag, Task, TaskStatus, WorkspaceMember } from '../../types';
import { tagService } from '../../services/tag.service';
import { TagBadge } from '../../components/ui/tag-badge';
import { useToast } from '../../components/ui/toast';
import { getErrorMessage } from '../../lib/api-client';
import { localDateKey } from '../../lib/task-dates';
import { Plus, Tags, X } from 'lucide-react';
import { TaskAssistant } from './task-assistant';

const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required')
    .max(255, 'Title cannot exceed 255 characters'),
  description: z.string().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  dueDate: z.string(),
  recurrence: z.enum(['', 'DAILY', 'WEEKLY', 'MONTHLY']),
  assigneeId: z.union([z.string().uuid(), z.literal('')]).optional(),
});

type TaskFormData = z.infer<typeof taskSchema>;

export interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateTaskInput) => Promise<void>;
  task?: Task | null;
  initialStatus?: TaskStatus;
  initialDueDate?: string;
  members?: WorkspaceMember[];
  workspaceId?: string;
  onTagCreated?: (tag: Tag) => void;
  isLoading?: boolean;
}

const DEFAULT_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#eab308', '#22c55e', '#14b8a6',
  '#3b82f6', '#64748b',
];
const MAX_DRAFT_SUBTASKS = 20;

export function TaskModal({
  isOpen,
  onClose,
  onSubmit,
  task,
  initialStatus = 'TODO',
  initialDueDate = '',
  members,
  workspaceId,
  onTagCreated,
  isLoading = false,
}: TaskModalProps) {
  const isEditing = !!task;
  const assigneeInputId = useId();
  const tagsPanelId = useId();
  const toast = useToast();

  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#6366f1');
  const [isCreatingTag, setIsCreatingTag] = useState(false);
  const [isLoadingTags, setIsLoadingTags] = useState(false);
  const [isTagsExpanded, setIsTagsExpanded] = useState(false);
  const [draftSubtasks, setDraftSubtasks] = useState<{ id: number; title: string }[]>([]);
  const [draftSequence, setDraftSequence] = useState(0);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: '',
      description: '',
      status: initialStatus,
      priority: 'MEDIUM',
      dueDate: initialDueDate,
      recurrence: '',
      assigneeId: '',
    },
  });
  const [title, description, dueDate] = useWatch({ control, name: ['title', 'description', 'dueDate'] });

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoadingTags(true);
    tagService.getTags(workspaceId)
      .then((tags) => { if (active) setAllTags(tags); })
      .catch((error) => { if (active) toast.error(getErrorMessage(error)); })
      .finally(() => { if (active) setIsLoadingTags(false); });
    return () => { active = false; };
  }, [isOpen, workspaceId, toast]);

  useEffect(() => {
    if (task) {
      reset({
        title: task.title,
        description: task.description || '',
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate ? localDateKey(new Date(task.dueDate)) : '',
        recurrence: task.recurrence ?? '',
        assigneeId: task.assigneeId ?? '',
      });
      setSelectedTagIds(task.tags?.map((t) => t.id) ?? []);
    } else {
      reset({
        title: '',
        description: '',
        status: initialStatus,
        priority: 'MEDIUM',
        dueDate: initialDueDate,
        recurrence: '',
        assigneeId: '',
      });
      setSelectedTagIds([]);
    }
    setNewTagName('');
    setIsTagsExpanded(!!workspaceId);
    setDraftSubtasks([]);
    setDraftSequence(0);
  }, [task, initialStatus, initialDueDate, reset, isOpen, workspaceId]);

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
  };

  const handleAddTag = async () => {
    if (!newTagName.trim() || isCreatingTag || isLoadingTags) return;
    setIsCreatingTag(true);
    try {
      const created = await tagService.createTag({
        name: newTagName.trim(),
        color: newTagColor,
      }, workspaceId);
      setAllTags((prev) => [...prev, created]);
      setSelectedTagIds((prev) => [...prev, created.id]);
      onTagCreated?.(created);
      setNewTagName('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsCreatingTag(false);
    }
  };

  const handleFormSubmit = async (data: TaskFormData) => {
    const existingDate = task?.dueDate ? localDateKey(new Date(task.dueDate)) : '';
    const dueDate = data.dueDate === existingDate
      ? task?.dueDate ?? null
      : data.dueDate ? new Date(data.dueDate + 'T23:59:59.999').toISOString() : null;
    await onSubmit({
      ...data,
      dueDate,
      recurrence: data.recurrence || null,
      recurrenceTimeZone: !task || dueDate !== task.dueDate || (data.recurrence && !task.recurrence)
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : undefined,
      tagIds: selectedTagIds,
      assigneeId: members ? data.assigneeId || null : undefined,
      subtaskTitles: draftSubtasks.length ? draftSubtasks.map((step) => step.title.trim()).filter(Boolean) : undefined,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'Create New Task'}
      description={
        isEditing
          ? 'Update the details for this task.'
          : members ? 'Add a new task to this project.' : 'Add a new task to your personal list.'
      }
      maxWidth="md"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        <Input
          label="Task Title *"
          placeholder="e.g. Finish quarterly project documentation"
          error={errors.title?.message}
          {...register('title')}
        />

        <div>
          <label className="block text-xs font-semibold text-[var(--ink-2)] mb-1.5">
            Description
          </label>
          <textarea
            rows={3}
            placeholder="Add relevant notes, checklist, or instructions..."
            className="block w-full px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-4)] bg-[var(--field)] border border-[var(--edge-strong)] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none"
            {...register('description')}
          />
        </div>

        {isOpen && <TaskAssistant key={task?.id ?? 'new'} title={title ?? ''} description={description ?? ''} dueDate={dueDate ?? ''}
          knownSubtasks={[...(task?.subtasks ?? []).map((step) => step.title), ...draftSubtasks.map((step) => step.title)]}
          remaining={MAX_DRAFT_SUBTASKS - draftSubtasks.length}
          onAddSubtasks={(titles) => {
            const additions = titles.slice(0, MAX_DRAFT_SUBTASKS - draftSubtasks.length);
            setDraftSubtasks([...draftSubtasks, ...additions.map((title, index) => ({ title, id: draftSequence + index }))]);
            setDraftSequence(draftSequence + additions.length);
          }}
          onUseDate={(date) => setValue('dueDate', date, { shouldDirty: true, shouldValidate: true })} />}

        {draftSubtasks.length > 0 && <fieldset className="space-y-2 rounded-[10px] border border-[var(--edge)] p-3">
          <legend className="px-1 text-xs font-semibold">New checklist steps</legend>
          {draftSubtasks.map((step, index) => <div key={step.id} className="flex items-center gap-2">
            <input aria-label={`New subtask ${index + 1}`} value={step.title} maxLength={255}
              className="min-w-0 flex-1 rounded-[8px] border border-[var(--edge-strong)] bg-[var(--field)] px-2 py-1.5 text-sm"
              onChange={(event) => setDraftSubtasks((current) => current.map((item) => item.id === step.id
                ? { ...item, title: event.target.value } : item))} />
            <button type="button" className="rounded p-1 text-[var(--ink-3)] hover:text-[var(--danger)]"
              aria-label={`Remove new subtask ${index + 1}`} onClick={() => setDraftSubtasks((current) => current.filter((item) => item.id !== step.id))}>
              <X className="size-4" />
            </button>
          </div>)}
        </fieldset>}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-2)] mb-1.5">
              Status
            </label>
            <select
              className="block w-full px-3 py-2 text-sm text-[var(--ink)] bg-[var(--field)] border border-[var(--edge-strong)] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              {...register('status')}
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DONE">Done</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-2)] mb-1.5">
              Priority
            </label>
            <select
              className="block w-full px-3 py-2 text-sm text-[var(--ink)] bg-[var(--field)] border border-[var(--edge-strong)] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              {...register('priority')}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Due Date"
            type="date"
            error={errors.dueDate?.message}
            {...register('dueDate')}
          />
          <label className="block text-xs font-semibold text-[var(--ink-2)]">
            Repeat
            <select className="mt-1.5 block w-full rounded-[10px] border border-[var(--edge-strong)] bg-[var(--field)] px-3 py-2 text-sm" {...register('recurrence')}>
              <option value="">Does not repeat</option>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </label>
        </div>

        {members && (
          <div>
            <label htmlFor={assigneeInputId} className="block text-xs font-semibold text-[var(--ink-2)]">Assignee</label>
            <select id={assigneeInputId} className="mt-1.5 block w-full rounded-[10px] border border-[var(--edge-strong)] bg-[var(--field)] px-3 py-2 text-sm" {...register('assigneeId')}>
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.user.name} ({member.user.email})</option>
              ))}
            </select>
          </div>
        )}

        <div>
          <button
            type="button"
            aria-expanded={isTagsExpanded}
            aria-controls={isTagsExpanded ? tagsPanelId : undefined}
            onClick={() => setIsTagsExpanded((v) => !v)}
            className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-2)] hover:text-[var(--yellow)] transition-colors mb-2"
          >
            <Tags className="w-4 h-4" />
            Tags
            {selectedTagIds.length > 0 && (
              <span className="ml-1 text-[11px] font-mono font-bold bg-[var(--yellow)] text-[var(--on-cat)] px-1.5 py-0.5 rounded-full">
                {selectedTagIds.length}
              </span>
            )}
            <span className="text-xs text-[var(--ink-3)] ml-auto">
              {isTagsExpanded ? '▲' : '▼'}
            </span>
          </button>

          {selectedTagIds.length > 0 && !isTagsExpanded && (
            <div className="flex flex-wrap gap-1 mb-2">
              {allTags
                .filter((t) => selectedTagIds.includes(t.id))
                .map((tag) => (
                  <TagBadge
                    key={tag.id}
                    tag={tag}
                    onRemove={(id) =>
                      setSelectedTagIds((prev) => prev.filter((x) => x !== id))
                    }
                  />
                ))}
            </div>
          )}

          {isTagsExpanded && (
            <div id={tagsPanelId} className="border border-[var(--edge)] rounded-[10px] p-3 space-y-3 bg-[var(--surface-2)]">
              {isLoadingTags ? (
                <p role="status" className="text-xs text-[var(--ink-3)]">Loading tags…</p>
              ) : allTags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((tag) => {
                    const isSelected = selectedTagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => toggleTag(tag.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border transition-all ${
                          isSelected
                            ? 'ring-2 ring-offset-1 ring-offset-[var(--surface-2)] opacity-100'
                            : 'opacity-65 hover:opacity-100'
                        }`}
                        style={{
                          backgroundColor: `${tag.color}18`,
                          borderColor: isSelected ? tag.color : `${tag.color}50`,
                          color: tag.color,
                        }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: tag.color }}
                        />
                        {tag.name}
                        {isSelected && (
                          <span className="ml-0.5 font-bold">✓</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-3)]">
                  No tags yet. Create one below.
                </p>
              )}

              <div className="border-t border-[var(--edge)] pt-2">
                <p className="text-xs text-[var(--ink-3)] font-medium mb-2">
                  Create new tag
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Tag name..."
                    aria-label="New tag name"
                    maxLength={50}
                    className="min-w-0 flex-[1_1_7rem] px-2.5 py-1.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-4)] border border-[var(--edge-strong)] rounded-[8px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] bg-[var(--field)]"
                  />
                  <div className="flex items-center gap-1">
                    {DEFAULT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Tag color ${c}`}
                        aria-pressed={newTagColor === c}
                        onClick={() => setNewTagColor(c)}
                        className={`w-4 h-4 rounded-full border-2 transition-transform hover:scale-110 ${
                          newTagColor === c
                            ? 'border-[var(--ink)] scale-110'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddTag}
                    aria-label="Create tag"
                    disabled={!newTagName.trim() || isCreatingTag || isLoadingTags}
                    className="p-1.5 bg-[var(--yellow)] text-[var(--on-cat)] rounded-[8px] border border-[var(--edge-strong)] hover:brightness-95 disabled:opacity-50 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--edge)]">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button type="submit" variant="accent" disabled={isCreatingTag} isLoading={isLoading}>
            {isEditing ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
