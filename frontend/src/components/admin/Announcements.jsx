import { friendly } from '../../utils/errors';
import { useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Send, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCollection, add, del } from '../../services/db';
import { AnnouncementCard, AUDIENCE, isLive, postedAt } from '../AnnouncementBanner';
import { GRADES, inp, btn, ghost, card, Head, Err, Empty } from './ui';

const EMPTY = { title: '', body: '', audience: 'all', grade: '', priority: 'normal', expires: '' };
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

export default function Announcements() {
  const { user } = useAuth();
  const list = useCollection('announcements');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const rows = [...list.data].sort((a, b) => postedAt(b) - postedAt(a));
  const canPost = form.title.trim() && form.body.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!canPost) return;
    setBusy(true);
    setErr(null);
    setMsg('');
    try {
      await add('announcements', {
        title: form.title.trim(),
        body: form.body.trim(),
        audience: form.audience,
        ...(form.audience === 'parents' && form.grade ? { grade: form.grade } : {}),
        priority: form.priority,
        createdBy: user.uid,
        createdByName: user.name || '',
        // "until" means the whole of that day
        ...(form.expires ? { expiresAt: Timestamp.fromDate(new Date(`${form.expires}T23:59:59`)) } : {}),
      });
      setForm({ ...EMPTY, audience: form.audience });
      setMsg('Posted. It is on screen for the audience right now.');
    } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.title}"? It disappears for everyone straight away.`)) return;
    try { await del('announcements', a.id); } catch (x) { setErr(friendly(x)); }
  };

  // what the audience will see, drawn live while you type
  const preview = { ...form, createdByName: user?.name, createdAt: null, expiresAt: form.expires ? { toMillis: () => new Date(`${form.expires}T23:59:59`).getTime() } : null };

  return (
    <div>
      <Head title="Announcements" sub="Post a notice for teachers, parents or everyone. It appears on their portal immediately, and urgent ones can't be dismissed until they expire." />
      <Err msg={list.err || err} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form onSubmit={submit} className={`${card} space-y-3 p-5`}>
          <input className={inp} placeholder="Title (e.g. School closed tomorrow)" maxLength={120} value={form.title} onChange={set('title')} />
          <textarea className={inp} rows={5} placeholder="Message" maxLength={2000} value={form.body} onChange={set('body')} />

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-500">Who should see it
              <select className={`${inp} mt-1 font-normal`} value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value, grade: '' })}>
                {Object.entries(AUDIENCE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-500">Class (parents only)
              <select className={`${inp} mt-1 font-normal`} value={form.grade} disabled={form.audience !== 'parents'} onChange={set('grade')}>
                <option value="">All classes</option>
                {GRADES.map((g) => <option key={g}>{g}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-500">Hide after (optional)
              <input type="date" className={`${inp} mt-1 font-normal`} min={today()} value={form.expires} onChange={set('expires')} />
            </label>
            <div className="text-xs font-semibold text-slate-500">Priority
              <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                {[['normal', 'Normal'], ['urgent', 'Urgent']].map(([k, l]) => (
                  <button type="button" key={k} onClick={() => setForm({ ...form, priority: k })}
                    className={`rounded-lg py-1.5 text-sm font-semibold transition ${form.priority === k ? (k === 'urgent' ? 'bg-red-600 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200') : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
                ))}
              </div>
            </div>
          </div>

          {msg && <p className="text-sm text-emerald-600">{msg}</p>}
          <button className={`${btn} w-full`} disabled={busy || !canPost}><Send size={16} /> {busy ? 'Posting…' : 'Post announcement'}</button>
        </form>

        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Preview</div>
          {canPost
            ? <AnnouncementCard a={preview} />
            : <div className={`${card} p-6 text-center text-sm text-slate-400`}>Your notice appears here as you type.</div>}
        </div>
      </div>

      <div className={`${card} mt-8`}>
        <div className="border-b border-slate-100 p-4 text-sm font-semibold text-slate-700">Posted notices</div>
        {rows.length === 0 ? <Empty text="No announcements yet" /> : (
          <ul className="divide-y divide-slate-100">
            {rows.map((a) => {
              const live = isLive(a);
              return (
                <li key={a.id} className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-800">{a.title}</div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">{AUDIENCE[a.audience] || a.audience}{a.grade ? ` · ${a.grade}` : ''}</span>
                      {a.priority === 'urgent' && <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-red-700">Urgent</span>}
                      <span className={`rounded-full px-2.5 py-0.5 font-semibold ${live ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{live ? 'Live' : 'Expired'}</span>
                      {a.createdByName && <span className="text-slate-400">by {a.createdByName}</span>}
                    </div>
                  </div>
                  <button className={`${ghost} shrink-0 hover:!bg-red-50 hover:!text-red-600`} title="Delete" onClick={() => remove(a)}><Trash2 size={14} /></button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
