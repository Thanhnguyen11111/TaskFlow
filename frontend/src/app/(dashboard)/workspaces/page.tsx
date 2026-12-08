'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, FolderKanban, Users } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { getErrorMessage } from '../../../lib/api-client';
import { workspaceService } from '../../../services/workspace.service';
import { WorkspaceSummary } from '../../../types';

export default function WorkspacesPage() {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [action, setAction] = useState<'create' | 'join' | null>(null);
  const [formError, setFormError] = useState<{ action: 'create' | 'join'; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    workspaceService.list().then((items) => {
      if (active) setWorkspaces(items);
    }).catch((error) => {
      if (active) setLoadError(getErrorMessage(error));
    });
    return () => { active = false; };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>, mode: 'create' | 'join') => {
    event.preventDefault();
    if (action) return;
    const value = String(new FormData(event.currentTarget).get(mode === 'create' ? 'name' : 'code')).trim();
    setFormError(null);
    setAction(mode);
    try {
      const workspaceId = mode === 'create'
        ? (await workspaceService.create(value)).id
        : (await workspaceService.join(value)).workspaceId;
      router.push(`/workspaces/${workspaceId}`);
    } catch (error) {
      setFormError({ action: mode, message: getErrorMessage(error) });
    } finally {
      setAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Workspaces</h1>
        <Link href="/tasks" className="text-sm font-semibold underline underline-offset-4">Personal tasks</Link>
      </header>
      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={(event) => submit(event, 'create')} className="jk-card space-y-3 p-5">
          <h2 className="text-lg font-bold">Create a workspace</h2>
          <Input label="Workspace name" name="name" maxLength={100} required error={formError?.action === 'create' ? formError.message : undefined} />
          <Button type="submit" variant="accent" disabled={!!action} isLoading={action === 'create'}>Create workspace</Button>
        </form>
        <form onSubmit={(event) => submit(event, 'join')} className="jk-card space-y-3 p-5">
          <h2 className="text-lg font-bold">Join a workspace</h2>
          <Input label="Invite code" name="code" required autoComplete="off" spellCheck={false} helperText="Use the account with the email the owner invited." error={formError?.action === 'join' ? formError.message : undefined} />
          <Button type="submit" variant="outline" disabled={!!action} isLoading={action === 'join'}>Join workspace</Button>
        </form>
      </div>
      <section aria-labelledby="workspace-list-heading" className="space-y-3">
        <h2 id="workspace-list-heading" className="text-lg font-bold">Your workspaces</h2>
        {loadError && <p role="alert" className="text-sm text-[var(--danger)]">{loadError}</p>}
        {!loadError && !workspaces && <p role="status" className="text-sm text-[var(--ink-3)]">Loading workspaces…</p>}
        {workspaces?.length === 0 && <p className="text-sm text-[var(--ink-3)]">Create a workspace or enter an invite code to join one.</p>}
        {workspaces?.map((workspace) => (
          <Link key={workspace.id} href={`/workspaces/${workspace.id}`} className="jk-card flex items-center justify-between gap-3 p-4 hover:border-[var(--edge-strong)]">
            <div className="min-w-0">
              <p className="break-words font-bold">{workspace.name}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-3)]">
                <span className="inline-flex items-center gap-1"><FolderKanban className="h-3.5 w-3.5" />{workspace._count.projects} projects</span>
                <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{workspace._count.members} members</span>
                <span>{workspace.role === 'OWNER' ? 'Owner' : 'Member'}</span>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ink-3)]" />
          </Link>
        ))}
      </section>
    </div>
  );
}
