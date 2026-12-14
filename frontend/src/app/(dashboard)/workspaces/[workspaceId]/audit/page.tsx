'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Button } from '../../../../../components/ui/button';
import { useWorkspaceRealtime } from '../../../../../hooks/use-workspace-realtime';
import { getErrorMessage } from '../../../../../lib/api-client';
import { workspaceAuditLabels, WorkspaceAuditEntry, workspaceService } from '../../../../../services/workspace.service';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function AuditDetails({ details }: { details: WorkspaceAuditEntry['details'] }) {
  if (!details) return null;
  return <div className="space-y-1 text-sm text-[var(--ink-2)]">
    {details.note && <p>{details.note}</p>}
    {details.step && <p className="break-words">
      {details.step}{details.completed !== undefined && (details.completed ? ' (complete)' : ' (incomplete)')}
    </p>}
    {details.changes?.map(({ field, from, to }) => <p key={field} className="break-words">
      <span className="font-semibold">{field}</span>{from !== undefined || to !== undefined
        ? <> <span>{from ?? 'None'}</span> → <span>{to ?? 'None'}</span></> : ' updated'}
    </p>)}
  </div>;
}

export default function WorkspaceAuditPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  return <AuditLog key={workspaceId} workspaceId={workspaceId} />;
}

function AuditLog({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [entries, setEntries] = useState<WorkspaceAuditEntry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newActivity, setNewActivity] = useState(false);
  const [canView, setCanView] = useState(false);
  const request = useRef(0);
  const readyOnce = useRef(false);

  const load = useCallback(async (page?: string) => {
    const current = ++request.current;
    setLoading(true);
    setError('');
    if (!page) setNewActivity(false);
    try {
      const result = await workspaceService.getAudit(workspaceId, page);
      if (request.current !== current) return;
      setCanView(true);
      setEntries((previous) => page ? [...previous, ...result.entries] : result.entries);
      setCursor(result.nextCursor);
    } catch (failure) {
      if (request.current === current) setError(getErrorMessage(failure));
    } finally {
      if (request.current === current) setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
    return () => { request.current++; };
  }, [load]);

  useWorkspaceRealtime(workspaceId, {
    onReady: () => {
      if (readyOnce.current) setNewActivity(true);
      else { readyOnce.current = true; void load(); }
    },
    onWorkspace: () => setNewActivity(true),
    onRevoked: () => router.replace('/workspaces'),
  }, canView);

  return <div className="mx-auto max-w-4xl space-y-5">
    <Link href={`/workspaces/${workspaceId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-3)] hover:text-[var(--ink)]">
      <ArrowLeft className="size-4" /> Workspace
    </Link>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-extrabold tracking-tight">Audit log</h1>
      {canView && <Button variant={newActivity ? 'accent' : 'outline'} size="sm" onClick={() => void load()} disabled={loading}>
        <RefreshCw className="mr-2 size-4" /> {newActivity ? 'Refresh activity' : 'Refresh'}
      </Button>}
    </div>
    {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
    {loading && !entries.length && <p role="status" className="text-sm text-[var(--ink-3)]">Loading activity…</p>}
    {!loading && !error && entries.length === 0 && <p className="jk-card p-5 text-sm text-[var(--ink-3)]">No activity recorded yet.</p>}
    {entries.length > 0 && <ol className="jk-card divide-y divide-[var(--edge)] px-4 sm:px-6">
      {entries.map((entry) => <li key={entry.id} className="space-y-1.5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="break-words text-sm font-semibold text-[var(--ink)]">{workspaceAuditLabels[entry.action]} · {entry.subject}</p>
          <time dateTime={entry.createdAt} className="shrink-0 text-xs text-[var(--ink-3)]">{dateFormat.format(new Date(entry.createdAt))}</time>
        </div>
        <p className="break-words text-xs text-[var(--ink-3)]">{entry.actor?.name ?? 'Deleted user'}</p>
        <AuditDetails details={entry.details} />
      </li>)}
    </ol>}
    {cursor && <Button variant="outline" onClick={() => void load(cursor)} isLoading={loading}>Load older activity</Button>}
  </div>;
}
