'use client';

import { FormEvent, use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Copy, FolderKanban, History } from 'lucide-react';
import { Button } from '../../../../components/ui/button';
import { ConfirmDialog } from '../../../../components/ui/confirm-dialog';
import { Input } from '../../../../components/ui/input';
import { useToast } from '../../../../components/ui/toast';
import { getErrorMessage } from '../../../../lib/api-client';
import { WorkspaceInvitation, workspaceService } from '../../../../services/workspace.service';
import { WorkspaceDetail, WorkspaceMember } from '../../../../types';

export default function WorkspacePage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  return <WorkspacePanel key={workspaceId} workspaceId={workspaceId} />;
}

function WorkspacePanel({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [workspace, setWorkspace] = useState<WorkspaceDetail | null>(null);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState<'project' | 'invite' | 'remove' | null>(null);
  const [invitation, setInvitation] = useState<WorkspaceInvitation | null>(null);
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);

  useEffect(() => {
    let active = true;
    workspaceService.get(workspaceId).then((detail) => {
      if (active) setWorkspace(detail);
    }).catch((error) => {
      if (active) setLoadError(getErrorMessage(error));
    });
    return () => { active = false; };
  }, [workspaceId]);

  const run = async (key: typeof busy, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try {
      await action();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const createProject = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run('project', async () => {
      const project = await workspaceService.createProject(workspaceId, String(form.get('name')).trim(), String(form.get('description')).trim());
      router.push(`/workspaces/${workspaceId}/projects/${project.id}`);
    });
  };

  const inviteMember = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get('email')).trim();
    run('invite', async () => {
      setInvitation(await workspaceService.invite(workspaceId, email));
      form.reset();
    });
  };

  const removeMember = () => {
    if (!removing) return;
    run('remove', async () => {
      await workspaceService.removeMember(workspaceId, removing.id);
      setWorkspace((current) => current && {
        ...current, members: current.members.filter((member) => member.id !== removing.id),
      });
      if (invitation?.email === removing.user.email) setInvitation(null);
      setRemoving(null);
      toast.success('Member removed');
    });
  };

  return (
    <div className="space-y-6">
      <Link href="/workspaces" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-3)] hover:text-[var(--ink)]">
        <ArrowLeft className="h-4 w-4" /> Workspaces
      </Link>
      {loadError && <p role="alert" className="text-sm text-[var(--danger)]">{loadError}</p>}
      {!workspace && !loadError && <p role="status" className="text-sm text-[var(--ink-3)]">Loading workspace…</p>}
      {workspace && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="min-w-0 break-words text-3xl font-extrabold tracking-tight">{workspace.name}</h1>
            {workspace.role === 'OWNER' && <Link href={`/workspaces/${workspaceId}/audit`}
              className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--edge-strong)] px-3 py-2 text-sm font-semibold hover:bg-[var(--surface-2)]">
              <History className="size-4" /> Audit log
            </Link>}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="space-y-3 min-w-0" aria-labelledby="projects-heading">
              <h2 id="projects-heading" className="text-lg font-bold">Projects</h2>
              {!workspace.projects.length && <p className="text-sm text-[var(--ink-3)]">This workspace has no projects yet.</p>}
              {workspace.projects.map((project) => (
                <Link key={project.id} href={`/workspaces/${workspaceId}/projects/${project.id}`} className="jk-card flex items-center gap-3 p-4 hover:border-[var(--edge-strong)]">
                  <FolderKanban className="h-5 w-5 shrink-0 text-[var(--ink-3)]" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold">{project.name}</p>
                    {project.description && <p className="break-words text-sm text-[var(--ink-3)]">{project.description}</p>}
                    <p className="mt-1 text-xs text-[var(--ink-3)]">{project._count.tasks} tasks</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              ))}
              {workspace.role === 'OWNER' && (
                <form onSubmit={createProject} className="jk-card space-y-3 p-4">
                  <h3 className="font-bold">Create a project</h3>
                  <Input label="Project name" name="name" maxLength={100} required />
                  <Input label="Description (optional)" name="description" maxLength={500} />
                  <Button type="submit" variant="accent" disabled={!!busy} isLoading={busy === 'project'}>Create project</Button>
                </form>
              )}
            </section>
            <section className="space-y-3 min-w-0" aria-labelledby="members-heading">
              <h2 id="members-heading" className="text-lg font-bold">Members</h2>
              <ul className="jk-card divide-y divide-[var(--edge)] px-4">
                {workspace.members.map((member) => (
                  <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">{member.user.name}</p>
                      <p className="break-all text-xs text-[var(--ink-3)]">{member.user.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--ink-3)]">{member.role === 'OWNER' ? 'Owner' : 'Member'}</span>
                      {workspace.role === 'OWNER' && member.role === 'MEMBER' && (
                        <Button type="button" size="sm" variant="outline" aria-label={`Remove ${member.user.name}`} disabled={!!busy} onClick={() => setRemoving(member)}>Remove</Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {workspace.role === 'OWNER' && (
                <form onSubmit={inviteMember} className="jk-card space-y-3 p-4">
                  <h3 className="font-bold">Invite a member</h3>
                  <Input label="Email to invite" name="email" type="email" maxLength={254} required />
                  <Button type="submit" variant="outline" disabled={!!busy} isLoading={busy === 'invite'}>Send invitation</Button>
                  {invitation && (
                    <div className="space-y-2 rounded-lg border border-[var(--edge)] bg-[var(--surface-2)] p-3">
                      <p role="status" className="break-words text-xs text-[var(--ink-2)]">
                        {invitation.delivery === 'sent'
                          ? `Invitation sent to ${invitation.email}.`
                          : invitation.delivery === 'not-configured'
                            ? 'Email delivery needs SMTP configuration. You can copy the link to share it privately.'
                            : 'The invite email could not be sent. You can copy the link to share it privately or send a new invitation.'}
                      </p>
                      <p className="text-xs text-[var(--ink-3)]">Link expires {new Date(invitation.expiresAt).toLocaleDateString()}.</p>
                      <div className="flex items-end gap-2">
                        <Input id="generated-invite-link" label="Invite link" value={invitation.link} readOnly onFocus={(event) => event.currentTarget.select()} />
                        <Button
                          type="button"
                          aria-label="Copy invite link"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(invitation.link);
                              toast.success('Invite link copied');
                            } catch {
                              toast.error('Select the invite link to copy it manually');
                            }
                          }}
                        ><Copy className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  )}
                </form>
              )}
            </section>
          </div>
        </>
      )}
      <ConfirmDialog
        isOpen={!!removing}
        onClose={() => { if (!busy) setRemoving(null); }}
        onConfirm={removeMember}
        title="Remove member"
        message={`${removing?.user.name} will lose access to this workspace. Their assigned tasks will become unassigned.`}
        confirmText="Remove member"
        isLoading={busy === 'remove'}
      />
    </div>
  );
}
