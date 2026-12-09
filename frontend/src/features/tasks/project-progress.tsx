'use client';

import { useEffect, useState } from 'react';
import { getErrorMessage } from '../../lib/api-client';
import { TASKS_CHANGED } from '../../services/task.service';
import { workspaceService } from '../../services/workspace.service';
import { ProgressCounts, ProjectProgressData } from '../../types';

function ProgressRow({ name, counts }: { name: string; counts: ProgressCounts }) {
  return (
    <tr className="border-t border-[var(--edge)]">
      <th scope="row" className="max-w-48 break-words px-3 py-2.5 text-left font-semibold">{name}</th>
      <td className="px-3 py-2.5 text-center">{counts.todo}</td>
      <td className="px-3 py-2.5 text-center">{counts.inProgress}</td>
      <td className="px-3 py-2.5 text-center">{counts.done}</td>
      <td className="px-3 py-2.5 text-center">{counts.total}</td>
      <td className="min-w-[130px] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <progress aria-label={`Completion for ${name}`} className="h-2 w-16 flex-1 accent-[var(--mint)]" value={counts.completionRate} max={100} />
          <span className="w-8 text-right font-mono">{counts.completionRate}%</span>
        </div>
      </td>
    </tr>
  );
}

export function ProjectProgress({ workspaceId, projectId, revision }: { workspaceId: string; projectId: string; revision: number }) {
  const [progress, setProgress] = useState<ProjectProgressData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let request = 0;
    const refresh = async () => {
      const current = ++request;
      try {
        const data = await workspaceService.getProjectProgress(workspaceId, projectId);
        if (current !== request) return;
        setProgress(data);
        setError('');
      } catch (failure) {
        if (current === request) setError(getErrorMessage(failure));
      }
    };
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener(TASKS_CHANGED, refresh);
    window.addEventListener('focus', refresh);
    return () => {
      request++;
      window.clearInterval(interval);
      window.removeEventListener(TASKS_CHANGED, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [workspaceId, projectId, revision]);

  return (
    <section className="jk-card min-w-0 p-4 sm:p-5" aria-labelledby="project-progress-title">
      <h2 id="project-progress-title" className="mb-3 text-lg font-extrabold">Member progress</h2>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      {!error && !progress && <p role="status" className="text-sm text-[var(--ink-3)]">Loading progress…</p>}
      {!error && progress && (
        <div className="max-h-72 overflow-auto">
          <table className="w-full min-w-[520px] text-xs text-[var(--ink-2)]">
            <caption className="sr-only">Assigned tasks by member and status</caption>
            <thead className="sticky top-0 bg-[var(--surface-2)] text-[var(--ink)]">
              <tr>
                <th scope="col" className="px-3 py-2 text-left">Member</th>
                <th scope="col" className="px-3 py-2">To Do</th>
                <th scope="col" className="px-3 py-2">In Progress</th>
                <th scope="col" className="px-3 py-2">Done</th>
                <th scope="col" className="px-3 py-2">Assigned</th>
                <th scope="col" className="px-3 py-2 text-left">Completion</th>
              </tr>
            </thead>
            <tbody>
              {progress.members.map((member) => <ProgressRow key={member.id} name={member.name} counts={member} />)}
              {progress.unassigned.total > 0 && <ProgressRow name="Unassigned" counts={progress.unassigned} />}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
