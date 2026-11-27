import { useState } from 'react';
import type { FormEvent } from 'react';
import { cloud } from './cloud';

export function DeleteAccountForm({email, busy, cancel, run}: {
  email?: string;
  busy: boolean;
  cancel: () => void;
  run: (operation: () => Promise<void>) => Promise<void>;
}) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || confirmation !== 'DELETE' || !password) return;
    setError('');
    await run(async () => {
      try {
        const {data, error} = await cloud!.functions.invoke('delete-account', {
          body: {password, confirmation},
        });
        if (error) {
          const response = await error.context?.json().catch(() => null);
          throw new Error(response?.error || 'Could not confirm deletion. Check your connection and try again.');
        }
        if (data?.deleted !== true) throw new Error('Could not confirm deletion. Try again.');
        const {error: signOutError} = await cloud!.auth.signOut({scope: 'local'});
        if (signOutError) window.location.reload();
      } catch (error) {
        setError(error instanceof Error ? error.message : 'Could not confirm deletion. Try again.');
      } finally {
        setPassword('');
      }
    });
  }

  return <form onSubmit={submit}>
    <p>This permanently deletes your sign-in for <strong>{email}</strong>, riding records, saved versions, uploaded clips, community content, and access to purchased decorations.</p>
    <p>Existing backups and copies you shared may still contain your data. Purchase processors may retain transaction records.</p>
    <label className="field">
      <span>Current password</span>
      <input type="password" autoComplete="current-password" required disabled={busy}
        value={password} onChange={event => setPassword(event.target.value)}/>
    </label>
    <label className="field">
      <span>Type DELETE to confirm</span>
      <input autoComplete="off" autoCapitalize="characters" spellCheck={false} required disabled={busy}
        value={confirmation} onChange={event => setConfirmation(event.target.value)}/>
    </label>
    {error && <p className="message error" role="alert">{error}</p>}
    <div className="form-actions">
      <button type="button" className="secondary" disabled={busy} onClick={cancel}>Cancel</button>
      <button className="danger" disabled={busy || confirmation !== 'DELETE' || !password}>
        {busy ? 'Deleting account…' : 'Permanently delete account'}
      </button>
    </div>
  </form>;
}
