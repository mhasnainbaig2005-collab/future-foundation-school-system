import { friendly } from '../../utils/errors';
import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useCollection } from '../../services/db';
import { linkParentToStudent, unlinkParentFromStudent } from '../../services/links';
import { inp, btn, ghost, card, Head, Err, Empty } from './ui';

const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const label = (s) => `${s.name}${s.grade ? ` (${s.grade})` : ''}${s.rollNo ? ` · #${s.rollNo}` : ''}`;

// Which children belong to which parent account. Use it to add a second child, fix a wrong link, or remove one.
export default function ParentLinks() {
  const users = useCollection('users');
  const st = useCollection('students');
  const [q, setQ] = useState('');
  const [pick, setPick] = useState({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);

  const parents = users.data.filter((u) => u.role === 'parent').sort((a, b) => String(a.displayName || a.email).localeCompare(String(b.displayName || b.email)));
  const kidsOf = (uid) => st.data.filter((s) => (s.parentUids || []).includes(uid));
  const free = (uid) => st.data.filter((s) => !(s.parentUids || []).includes(uid)).sort((a, b) => String(a.grade).localeCompare(String(b.grade)) || String(a.name).localeCompare(String(b.name)));

  // students who share a guardian name or phone with a child already linked to this parent
  const siblings = (uid) => {
    const mine = kidsOf(uid);
    const names = new Set(mine.map((k) => norm(k.guardian)).filter(Boolean));
    const phones = new Set(mine.map((k) => norm(k.phone)).filter(Boolean));
    return free(uid).filter((s) => (s.guardian && names.has(norm(s.guardian))) || (s.phone && phones.has(norm(s.phone))));
  };

  const run = async (key, fn, text) => {
    setBusy(key);
    setMsg(null);
    try { const n = await fn(); setMsg({ ok: true, text: text(n) }); } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy('');
  };
  const link = (u, s) => run(`${u.id}:${s.id}`, () => linkParentToStudent(u.id, s.id), (n) => `${s.name} is now linked. ${n} existing records were connected so the parent sees their history.`);
  const unlink = (u, s) => {
    if (!window.confirm(`Remove ${s.name} from ${u.displayName || u.email}'s account?\n\nThey will no longer see ${s.name}'s fees, attendance or results.`)) return;
    run(`${u.id}:${s.id}`, () => unlinkParentFromStudent(u.id, s.id), () => `${s.name} was removed from the account.`);
  };

  const shown = parents.filter((u) => {
    const hay = `${u.displayName || ''} ${u.email || ''} ${kidsOf(u.id).map((k) => k.name).join(' ')}`.toLowerCase();
    return !q || hay.includes(q.toLowerCase());
  });

  return (
    <div>
      <Head title="Parents & Children" sub="See which children each parent account can open, add a second child to a parent, or fix a wrong link.">
        <input className={`${inp} !w-56`} placeholder="Search parent or child…" value={q} onChange={(e) => setQ(e.target.value)} />
      </Head>
      <Err msg={users.err || st.err} />
      {msg && <div className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}

      {shown.length === 0 ? <div className={card}><Empty text={parents.length ? 'No parent matches your search.' : 'No parent accounts yet. Approve a parent in Access Requests first.'} /></div> : (
        <div className="space-y-4">
          {shown.map((u) => {
            const kids = kidsOf(u.id);
            const sib = siblings(u.id);
            return (
              <div key={u.id} className={`${card} p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">{u.displayName || u.email}</div>
                    <div className="text-sm text-slate-500">{u.email}{u.phone ? ` · ${u.phone}` : ''}</div>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${kids.length ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{kids.length} {kids.length === 1 ? 'child' : 'children'} linked</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {kids.length === 0 && <span className="text-sm text-amber-600">No child linked yet, so this parent sees nothing.</span>}
                  {kids.map((k) => (
                    <span key={k.id} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
                      {label(k)}
                      <button aria-label={`Remove ${k.name}`} disabled={busy === `${u.id}:${k.id}`} onClick={() => unlink(u, k)}><X size={12} /></button>
                    </span>
                  ))}
                </div>

                {sib.length > 0 && (
                  <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
                    <div className="font-semibold">Possible brothers or sisters (same guardian)</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {sib.map((s) => (
                        <button key={s.id} disabled={busy === `${u.id}:${s.id}`} onClick={() => link(u, s)} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-amber-200 transition hover:bg-amber-100">
                          <Plus size={12} /> {label(s)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <select className={`${inp} font-normal`} value={pick[u.id] || ''} onChange={(e) => setPick({ ...pick, [u.id]: e.target.value })}>
                    <option value="">Link another child…</option>
                    {free(u.id).map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
                  </select>
                  <button className={btn} disabled={!pick[u.id] || !!busy} onClick={() => { const s = st.data.find((x) => x.id === pick[u.id]); setPick({ ...pick, [u.id]: '' }); if (s) link(u, s); }}><Plus size={16} /> Link</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
