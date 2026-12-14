'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { getErrorMessage } from '../../lib/api-client';
import { suggestTask, TaskSuggestion } from '../../services/task-assistant.service';

interface Props {
  title: string;
  description: string;
  dueDate: string;
  knownSubtasks: string[];
  remaining: number;
  onUseDate: (date: string) => void;
  onAddSubtasks: (titles: string[]) => void;
}

export function TaskAssistant({ title, description, dueDate, knownSubtasks, remaining, onUseDate, onAddSubtasks }: Props) {
  const panelId = useId();
  const request = useRef<AbortController | undefined>(undefined);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<TaskSuggestion>();
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    setSuggestions(undefined);
    setSelected([]);
    setError('');
    setLoading(false);
    return () => request.current?.abort();
  }, [title, description]);

  const generate = async () => {
    if (loading || !title.trim()) return;
    if (description.length > 6000) {
      setError('Enter up to 6,000 description characters to generate suggestions.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      const plan = await suggestTask(title.trim(), description, controller.signal);
      if (controller.signal.aborted) return;
      setSuggestions(plan);
      setSelected(plan.subtasks);
    } catch (failure) {
      if (!controller.signal.aborted) setError(getErrorMessage(failure));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const known = new Set(knownSubtasks.map((step) => step.trim().toLowerCase()));
  const candidates = selected.filter((step) => !known.has(step.toLowerCase()));

  return <section className="rounded-[10px] border border-[var(--edge)] bg-[var(--surface-2)]">
    <button type="button" className="flex w-full items-center gap-2 p-3 text-left text-sm font-bold"
      aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded(!expanded)}>
      <Sparkles className="size-4 text-[var(--accent)]" aria-hidden="true" /> AI Task Assistant
    </button>
    <div id={panelId} hidden={!expanded} className="space-y-3 px-3 pb-3">
      <p className="text-xs text-[var(--ink-3)]">Send the task title and description to OpenAI to suggest a checklist and deadline.</p>
      {!title.trim() && <p className="text-xs text-[var(--ink-3)]">Enter a task title first.</p>}
      <Button type="button" variant="outline" size="sm" disabled={!title.trim()} isLoading={loading} onClick={() => void generate()}>
        {suggestions ? 'Regenerate suggestions' : 'Generate suggestions'}
      </Button>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      {suggestions && <>
        <fieldset className="space-y-2" disabled={loading}>
          <legend className="mb-2 text-xs font-semibold">Suggested subtasks</legend>
          {suggestions.subtasks.map((step) => {
            const added = known.has(step.toLowerCase());
            return <label key={step} className="flex items-start gap-2 text-sm text-[var(--ink-2)]">
              <input type="checkbox" className="mt-1 accent-[var(--accent)]" checked={!added && selected.includes(step)}
                disabled={added} onChange={(event) => setSelected((current) => event.target.checked
                  ? [...current, step] : current.filter((item) => item !== step))} />
              <span className="min-w-0 break-words">{step}{added && <span className="text-xs text-[var(--ink-3)]"> (in checklist)</span>}</span>
            </label>;
          })}
          <Button type="button" variant="outline" size="sm" disabled={!candidates.length || candidates.length > remaining}
            onClick={() => onAddSubtasks(candidates)}>
            Add selected to draft
          </Button>
          {candidates.length > remaining && <p className="text-xs text-[var(--ink-3)]">Select up to {remaining} more subtasks.</p>}
        </fieldset>
        <div className="space-y-1.5 border-t border-[var(--edge)] pt-3">
          <p className="text-sm font-semibold">
            Suggested deadline · {new Date(suggestions.dueDate + 'T12:00:00').toLocaleDateString(undefined, { dateStyle: 'medium' })}
          </p>
          <p className="break-words text-xs text-[var(--ink-3)]">{suggestions.deadlineReason}</p>
          <Button type="button" variant="outline" size="sm" disabled={loading || dueDate === suggestions.dueDate}
            onClick={() => onUseDate(suggestions.dueDate)}>
            {dueDate === suggestions.dueDate ? 'Deadline selected' : 'Use suggested deadline'}
          </Button>
        </div>
      </>}
    </div>
  </section>;
}
