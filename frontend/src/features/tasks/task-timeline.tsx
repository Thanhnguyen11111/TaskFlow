'use client';

import { FormEvent, useEffect, useState } from 'react';
import { CheckSquare, Flag, MessageSquare, MoveRight } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { useToast } from '../../components/ui/toast';
import { getErrorMessage } from '../../lib/api-client';
import { taskService } from '../../services/task.service';
import { TaskActivity } from '../../types';

const activityIcons = { NOTE: MessageSquare, PRIORITY: Flag, STATUS: MoveRight, SUBTASK: CheckSquare };

export function TaskTimeline({ taskId, revision, projectTask }: { taskId: string; revision: number; projectTask: boolean }) {
  const [activity, setActivity] = useState<TaskActivity[] | null>(null);
  const [loadingError, setLoadingError] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let active = true;
    setLoadingError('');
    taskService.getActivity(taskId).then((data) => {
      if (active) setActivity((previous) => {
        const deduped = new Map([...data, ...(previous ?? [])].map((item) => [item.id, item]));
        return Array.from(deduped.values()).sort((first, second) => second.createdAt.localeCompare(first.createdAt));
      });
    }).catch((error) => {
      if (active) setLoadingError(getErrorMessage(error));
    });
    return () => { active = false; };
  }, [taskId, revision]);

  const saveNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!note.trim() || saving) return;
    setSaving(true);
    try {
      const created = await taskService.addNote(taskId, note.trim());
      setActivity((previous) => [created, ...(previous ?? []).filter((item) => item.id !== created.id)]);
      setNote('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-3 pt-3 border-t border-[var(--edge)]">
      <h3 className="text-sm font-bold">{projectTask ? 'Activity & comments' : 'Activity & notes'}</h3>
      <form onSubmit={saveNote} className="flex flex-col items-end gap-2">
        <textarea
          aria-label={projectTask ? 'Comment' : 'Progress note'}
          placeholder={projectTask ? 'Write a comment…' : 'Write a progress note…'}
          value={note}
          rows={2}
          maxLength={2000}
          onChange={(event) => setNote(event.target.value)}
          className="w-full rounded-lg border border-[var(--edge)] bg-[var(--field)] p-2 text-sm"
        />
        <Button type="submit" size="sm" variant="accent" disabled={!note.trim()} isLoading={saving}>{projectTask ? 'Add comment' : 'Add note'}</Button>
      </form>
      {loadingError ? <p role="alert" className="text-xs text-[var(--danger)]">{loadingError}</p>
        : !activity ? <p role="status" className="text-xs">Loading activity…</p>
        : activity.length === 0 ? <p className="text-xs text-[var(--ink-3)]">No activity yet.</p> : null}
      <ol className="divide-y divide-[var(--edge)]">
        {activity?.map((item) => {
          const Icon = activityIcons[item.kind];
          return (
            <li key={item.id} className="flex items-start gap-2 py-2">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-3)]" />
              <div className="min-w-0">
                {projectTask && item.kind === 'NOTE' && item.author && <p className="text-xs font-semibold">{item.author.name}</p>}
                <p className="whitespace-pre-wrap break-words text-sm">{item.message}</p>
                <time dateTime={item.createdAt} className="text-xs text-[var(--ink-3)]">
                  {new Date(item.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
