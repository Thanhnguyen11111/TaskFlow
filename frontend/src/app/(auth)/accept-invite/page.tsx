'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '../../../components/ui/button';
import { useAuth } from '../../../hooks/use-auth';
import { useWorkspaceInviteCode, workspaceInviteAuthPath } from '../../../hooks/use-workspace-invite-code';
import { getErrorMessage } from '../../../lib/api-client';
import { workspaceService } from '../../../services/workspace.service';

export default function AcceptInvitePage() {
  const router = useRouter();
  const code = useWorkspaceInviteCode();
  const { user, isLoading, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  const join = async () => {
    if (!code || !user || busy) return;
    setFailure('');
    setBusy(true);
    try {
      const { workspaceId } = await workspaceService.join(code);
      router.replace(`/workspaces/${workspaceId}`);
    } catch (error) {
      setFailure(getErrorMessage(error));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold tracking-tight">Workspace invitation</h1>
      {isLoading || code === undefined ? (
        <p className="text-sm text-[var(--ink-3)]" role="status">Checking your session…</p>
      ) : !code ? (
        <p className="text-sm text-[var(--ink-3)]" role="alert">This link is incomplete. Open the link from your invitation email or ask the workspace owner for a fresh invitation.</p>
      ) : !user ? (
        <>
          <p className="text-sm text-[var(--ink-3)]">Sign in or create an account with the email address that received the invitation.</p>
          <div className="flex flex-wrap gap-3">
            <Link href={workspaceInviteAuthPath('/login', code)} className="jk-tactile rounded-[10px] border border-[var(--edge-strong)] bg-[var(--yellow)] px-4 py-2 text-sm font-bold text-[var(--on-cat)]">Sign in</Link>
            <Link href={workspaceInviteAuthPath('/register', code)} className="rounded-[10px] border border-[var(--edge-strong)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-2)]">Create an account</Link>
          </div>
        </>
      ) : (
        <>
          <p className="break-words text-sm text-[var(--ink-3)]">Signed in as <strong className="text-[var(--ink)]">{user.email}</strong>. This must match the address that received the invitation.</p>
          {failure && <p className="text-sm text-[var(--danger)]" role="alert">{failure}</p>}
          <div className="flex flex-wrap gap-3">
            <Button variant="accent" isLoading={busy} onClick={join}>Join workspace</Button>
            <Button variant="outline" disabled={busy} onClick={() => logout(code)}>Use another account</Button>
          </div>
        </>
      )}
    </div>
  );
}
