'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { Input } from '../../../components/ui/input';
import { useToast } from '../../../components/ui/toast';
import { useAuth } from '../../../hooks/use-auth';
import { getErrorMessage } from '../../../lib/api-client';
import { tagService } from '../../../services/tag.service';
import { Tag } from '../../../types';

export default function SettingsPage() {
  const { user, updateName, changePassword } = useAuth();
  const [tags, setTags] = useState<Tag[] | null>(null);
  const [tagError, setTagError] = useState('');
  const [deleting, setDeleting] = useState<Tag | null>(null);
  const [busy, setBusy] = useState('');
  const toast = useToast();

  const loadTags = () => {
    setTagError('');
    tagService.getTags().then(setTags).catch((error) => setTagError(getErrorMessage(error)));
  };
  useEffect(() => { loadTags(); }, []);

  const run = async (key: string, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try {
      await action();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy('');
    }
  };

  const saveName = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('name')).trim();
    run('profile', async () => {
      await updateName(name);
      toast.success('Name updated');
    });
  };

  const savePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get('currentPassword'));
    const newPassword = String(form.get('newPassword'));
    if (newPassword !== form.get('confirmPassword')) {
      toast.error('New passwords do not match');
      return;
    }
    run('password', async () => {
      await changePassword(currentPassword, newPassword);
      toast.success('Password changed. Sign in with your new password.');
    });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Settings</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <form className="jk-card p-5 space-y-4" onSubmit={saveName}>
          <h2 className="text-lg font-bold">Profile</h2>
          <Input id="settings-email" label="Email" value={user?.email ?? ''} readOnly />
          <Input key={user?.name} label="Display name" name="name" defaultValue={user?.name} minLength={2} maxLength={80} autoComplete="name" required />
          <Button type="submit" variant="accent" isLoading={busy === 'profile'} disabled={!!busy}>Save name</Button>
        </form>
        <form className="jk-card p-5 space-y-4" onSubmit={savePassword}>
          <h2 className="text-lg font-bold">Change password</h2>
          <Input type="password" label="Current password" name="currentPassword" autoComplete="current-password" required />
          <Input type="password" label="New password" name="newPassword" autoComplete="new-password" minLength={6} required />
          <Input type="password" label="Confirm new password" name="confirmPassword" autoComplete="new-password" minLength={6} required />
          <Button type="submit" variant="accent" isLoading={busy === 'password'} disabled={!!busy}>Change password</Button>
        </form>
      </div>

      <section className="jk-card p-5 space-y-4">
        <h2 className="text-lg font-bold">Manage tags</h2>
        {tagError ? (
          <div className="flex items-center gap-3" role="alert">
            <span className="text-sm text-[var(--danger)]">{tagError}</span>
            <Button size="sm" variant="outline" onClick={loadTags}>Retry</Button>
          </div>
        ) : !tags ? (
          <p role="status" className="text-sm text-[var(--ink-3)]">Loading tags…</p>
        ) : tags.length === 0 ? (
          <p className="text-sm text-[var(--ink-3)]">Tags you create from a task will appear here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[420px] w-full text-left text-sm">
              <caption className="sr-only">Tags and task usage</caption>
              <thead className="bg-[var(--surface-2)] text-[var(--ink-2)]">
                <tr><th scope="col" className="p-3">Name</th><th scope="col" className="p-3">Color</th><th scope="col" className="p-3">Tasks</th><th scope="col" className="p-3">Actions</th></tr>
              </thead>
              <tbody>
                {tags.map((tag) => {
                  const formId = `tag-${tag.id}`;
                  return (
                    <tr key={tag.id} className="border-b border-[var(--edge)]">
                      <td className="p-3">
                        <input form={formId} name="name" aria-label={`Name for ${tag.name}`} defaultValue={tag.name} maxLength={50} required className="w-full rounded-lg border border-[var(--edge)] bg-[var(--field)] px-2 py-1" />
                      </td>
                      <td className="p-3">
                        <input form={formId} name="color" aria-label={`Color for ${tag.name}`} type="color" defaultValue={tag.color} className="h-8 w-9 rounded bg-[var(--field)]" />
                      </td>
                      <td className="p-3 font-mono">{tag._count?.tasks ?? 0}</td>
                      <td className="p-3">
                        <form
                          id={formId}
                          className="flex gap-2"
                          onSubmit={(event) => {
                            event.preventDefault();
                            const data = new FormData(event.currentTarget);
                            run(tag.id, async () => {
                              const updated = await tagService.updateTag(tag.id, {
                                name: String(data.get('name')).trim(),
                                color: String(data.get('color')),
                              });
                              setTags((current) => current?.map((item) => item.id === tag.id ? updated : item) ?? null);
                              toast.success('Tag updated');
                            });
                          }}
                        >
                          <Button type="submit" size="sm" variant="outline" isLoading={busy === tag.id} disabled={!!busy}>Save</Button>
                          <Button type="button" size="sm" variant="danger" disabled={!!busy} onClick={() => setDeleting(tag)}>Delete</Button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => { if (!busy) setDeleting(null); }}
        onConfirm={() => {
          if (!deleting) return;
          run('delete', async () => {
            await tagService.deleteTag(deleting.id);
            setTags((current) => current?.filter((tag) => tag.id !== deleting.id) ?? null);
            setDeleting(null);
            toast.success('Tag deleted');
          });
        }}
        title="Delete tag"
        message={`Delete “${deleting?.name}” and remove it from ${deleting?._count?.tasks ?? 0} tasks?`}
        isLoading={busy === 'delete'}
      />
    </div>
  );
}
