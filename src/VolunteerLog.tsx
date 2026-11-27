import { useState } from 'react';
import type { FormEvent } from 'react';
import { localDate, uid } from './data';
import type { VolunteerEntry } from './data';

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours && `${hours} h`, (remainder || !hours) && `${remainder} min`].filter(Boolean).join(' ');
}

export function VolunteerLog({entries, busy, save}: {
  entries: VolunteerEntry[];
  busy: boolean;
  save: (entries: VolunteerEntry[]) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(() => ({
    id: uid(), date: localDate(), hours: '', minutes: '', activity: '', notes: '',
  }));
  const [formError, setFormError] = useState('');
  const editing = entries.some(entry => entry.id === draft.id);

  function reset() {
    setDraft({id: uid(), date: localDate(), hours: '', minutes: '', activity: '', notes: ''});
    setFormError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const minutes = Number(draft.hours) * 60 + Number(draft.minutes);
    const activity = draft.activity.trim();
    if (!activity || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      setFormError('Enter an activity and a duration between 1 minute and 24 hours.');
      return;
    }
    setFormError('');
    const entry = {id: draft.id, date: draft.date, minutes, activity, notes: draft.notes.trim()};
    const next = editing ? entries.map(item => item.id === entry.id ? entry : item) : [...entries, entry];
    if (await save(next)) reset();
  }

  return <>
    <form className="panel" onSubmit={submit}>
      <h2>{editing ? 'Edit activity' : 'Log an activity'}</h2>
      <label className="field"><span>Activity</span><input required maxLength={120} placeholder="e.g. Helped at a horse show" value={draft.activity} onChange={e => setDraft({...draft, activity: e.target.value})}/></label>
      <label className="field"><span>Date</span><input required type="date" max={localDate()} value={draft.date} onChange={e => setDraft({...draft, date: e.target.value})}/></label>
      <div className="form-grid">
        <label className="field"><span>Hours</span><input type="number" min={0} max={24} placeholder="0" value={draft.hours} onChange={e => setDraft({...draft, hours: e.target.value})}/></label>
        <label className="field"><span>Minutes</span><input type="number" min={0} max={59} placeholder="0" value={draft.minutes} onChange={e => setDraft({...draft, minutes: e.target.value})}/></label>
      </div>
      <label className="field"><span>Notes (optional)</span><textarea maxLength={2000} value={draft.notes} onChange={e => setDraft({...draft, notes: e.target.value})}/></label>
      {formError && <p className="message error" role="alert">{formError}</p>}
      <div className="button-row">
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save activity'}</button>
        {editing && <button type="button" className="secondary" disabled={busy} onClick={reset}>Cancel edit</button>}
      </div>
    </form>
    <div className="section-heading">
      <h2>Activity history</h2>
      <span>{duration(entries.reduce((total, entry) => total + entry.minutes, 0))} total</span>
    </div>
    {!entries.length && <div className="empty"><p>No volunteer activities yet.</p></div>}
    <div className="ride-list">
      {[...entries].reverse().sort((a, b) => b.date.localeCompare(a.date)).map(entry => <article className="panel" key={entry.id}>
        <h3>{entry.activity}</h3>
        <p className="small muted">{new Date(entry.date + 'T12:00:00').toLocaleDateString()} · {duration(entry.minutes)}</p>
        {entry.notes && <p className="prewrap">{entry.notes}</p>}
        <div className="button-row">
          <button className="text-button" disabled={busy} aria-label={`Edit ${entry.activity}`} onClick={() => {
            setDraft({...entry, hours: String(Math.floor(entry.minutes / 60)), minutes: String(entry.minutes % 60)});
            setFormError('');
            window.scrollTo({top: 0});
          }}>Edit</button>
          <button className="text-button" disabled={busy} aria-label={`Remove ${entry.activity}`} onClick={async () => {
            if (confirm(`Remove “${entry.activity}” from your volunteer log?`) &&
                await save(entries.filter(item => item.id !== entry.id)) && draft.id === entry.id) reset();
          }}>Remove</button>
        </div>
      </article>)}
    </div>
  </>;
}
