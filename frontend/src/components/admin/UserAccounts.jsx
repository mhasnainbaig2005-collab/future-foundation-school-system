import { useState } from 'react';
import { Ban, RotateCcw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCollection } from '../../services/db';
import { revokeAccess, restoreAccess } from '../../services/access';
import { friendly } from '../../utils/errors';
import { inp, btn, ghost, card, Head, Err, Empty } from './ui';

const lower = (s) => String(s || '').trim().toLowerCase();
const ROLE = {
  admin: ['Owner', 'bg-amber-50 text-amber-700'], principal: ['Principal', 'bg-blue-50 text-blue-700'], teacher: ['Teacher', 'bg-emerald-50 text-emerald-700'],
  parent: ['Parent', 'bg-violet-50 text-violet-700'], revoked: ['Access removed', 'bg-red-50 text-red-700'],
};

// Everyone who can sign in, and the way to take that away. Deleting someone from the Staff list does not do it by itself.
export default function UserAccounts() {
  const { user: me } = useAuth();
  const users = useCollection('users');
  const staff = useCollection('teachers');
  const kids = useCollection('students');
  const [role, setRole] = useState('all');
  const [q, setQ] = useState('');
  const [back, setBack] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const hasStaffEntry = (u) => staff.data.some((t) => t.uid === u.id || (t.email && u.email && lower(t.email) === lower(u.email)));
  const orphan = (u) => (u.role === 'teacher' || u.role === 'principal') && !hasStaffEntry(u);
  const childless = (u) => u.role === 'parent' && !kids.data.some((s) => (s.parentUids || []).includes(u.id));
  const name = (u) => u.displayName || u.email || u.id;

  const orphans = users.data.filter(orphan);
  const rows = users.data
    .filter((u) => (role === 'all' || u.role === role) && (!q || `${name(u)} ${u.email || ''}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => Number(orphan(b)) - Number(orphan(a)) || name(a).localeCompare(name(b)));

  const run = async (fn, text) => {
    setBusy(true);
    setMsg(null);
    try { const n = await fn(); setMsg({ ok: true, text: text(n) }); } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy(false);
  };
  const remove = (u) => window.confirm(`Remove ${name(u)}'s access?\n\nThey will be signed out and cannot use the portal. Their records stay. You can restore them later.`)
    && run(() => revokeAccess({ uid: u.id, email: u.email }), () => `${name(u)} can no longer sign in.`);
  const removeAll = () => window.confirm(`Remove access for these ${orphans.length} accounts?\n\n${orphans.map(name).join('\n')}\n\nThey are not in your Staff list any more.`)
    && run(async () => { let n = 0; for (const u of orphans) n += await revokeAccess({ uid: u.id, email: u.email }); return n; }, (n) => `Removed access for ${n} account${n === 1 ? '' : 's'}.`);
  const restore = (u) => run(() => restoreAccess({ uid: u.id, role: back[u.id] || u.previousRole || 'teacher' }), () => `${name(u)} has access again.`);

  return (
    <div>
      <Head title="Users & Access" sub="Everyone who can sign in to the portal. Removing someone from the Staff list does not stop them signing in; removing their access here does. Owner only.">
        <div className="flex flex-wrap gap-2">
          <select className={`${inp} !w-auto`} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="all">All roles</option>
            {Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
          </select>
          <input className={`${inp} !w-52`} placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </Head>
      <Err msg={users.err || staff.err} />
      {msg && <div className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}

      {orphans.length > 0 && (
        <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-red-700">{orphans.length} account{orphans.length === 1 ? '' : 's'} can still sign in but {orphans.length === 1 ? 'is' : 'are'} not in your Staff list</div>
            <div className="text-sm text-red-700">{orphans.map(name).join(' · ')}</div>
          </div>
          <button className={btn} disabled={busy} onClick={removeAll}><Ban size={16} /> Remove access for all {orphans.length}</button>
        </div>
      )}

      <div className={card}>
        {rows.length === 0 ? <Empty text="No accounts match." /> : (
          <ul className="divide-y divide-slate-100">
            {rows.map((u) => {
              const [label, tone] = ROLE[u.role] || [u.role || 'No role', 'bg-slate-100 text-slate-600'];
              const self = u.id === me.uid;
              return (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-800">{name(u)}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
                      {orphan(u) && <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">Not in Staff list</span>}
                      {childless(u) && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">No child linked</span>}
                    </div>
                    <div className="text-xs text-slate-400">{u.email}{u.phone ? ` · ${u.phone}` : ''}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {u.role === 'revoked' ? (
                      <>
                        <select className={`${inp} !w-auto`} value={back[u.id] || u.previousRole || 'teacher'} onChange={(e) => setBack({ ...back, [u.id]: e.target.value })} aria-label="Restore as">
                          {['teacher', 'principal', 'parent'].map((r) => <option key={r} value={r}>{ROLE[r][0]}</option>)}
                        </select>
                        <button className={ghost} disabled={busy} onClick={() => restore(u)}><RotateCcw size={14} /> Restore</button>
                      </>
                    ) : u.role !== 'admin' && !self && (
                      <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} disabled={busy} onClick={() => remove(u)}><Ban size={14} /> Remove access</button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
