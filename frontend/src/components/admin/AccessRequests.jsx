import { friendly } from '../../utils/errors';
import { useState } from 'react';
import { writeBatch, doc, deleteDoc, collection, getDocs, query, where, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { Check, X, Plus, Trash2 } from 'lucide-react';
import { db } from '../../services/firebase';
import { useCollection } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { linkParentToStudent } from '../../services/links';
import { inp, btn, ghost, card, Head, Err, Empty } from './ui';

const ROLE_NAME = { teacher: 'Staff (teacher)', principal: 'Principal', parent: 'Parent' };
const millis = (r, k) => r[k]?.toMillis?.() || 0;
const label = (s) => `${s.name}${s.grade ? ' · ' + s.grade : ''}${s.rollNo ? ' · #' + s.rollNo : ''}`;

function RequestCard({ r, students, isOwner, me }) {
  // Owner can grant any role; principal can only approve parents (rules enforce this too)
  const allowed = isOwner ? ['teacher', 'principal', 'parent'] : ['parent'];
  const [role, setRole] = useState(r.requestedRole);
  const [kids, setKids] = useState([]);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const canApprove = allowed.includes(role);

  // Suggest a student that matches what the parent typed (the approver still decides)
  const suggested = r.requestedRole === 'parent'
    ? students.find((s) => r.childRoll && s.rollNo === r.childRoll)
      || students.find((s) => r.childName && s.name?.trim().toLowerCase() === r.childName.trim().toLowerCase())
    : null;

  const addKid = (id) => id && !kids.includes(id) && setKids([...kids, id]);
  const kidName = (id) => { const s = students.find((x) => x.id === id); return s ? label(s) : id; };

  const approve = async () => {
    if (role === 'parent' && kids.length === 0) return alert('Link at least one student to this parent first.');
    setBusy(true);
    try {
      const b = writeBatch(db);
      b.set(doc(db, 'users', r.id), {
        role, email: r.email, displayName: r.name, phone: r.phone || '',
        approvedBy: me.uid, approvedAt: serverTimestamp(),
      });
      if (role === 'parent') {
        // the children are linked right after the account is created (see below)
      } else {
        // staff also appear in the Staff list (and the timetable teacher dropdown)
        b.set(doc(collection(db, 'teachers')), {
          name: r.name, phone: r.phone || '', email: r.email, subject: '', uid: r.id, createdAt: serverTimestamp(),
        });
      }
      b.update(doc(db, 'accessRequests', r.id), { status: 'approved', role, decidedBy: me.uid, decidedAt: serverTimestamp() });
      await b.commit();
      // link every chosen child, including their existing fees, attendance and published results
      if (role === 'parent') for (const sid of kids) await linkParentToStudent(r.id, sid);
    } catch (x) { alert(friendly(x)); }
    setBusy(false);
  };

  const reject = async () => {
    if (!window.confirm(`Reject ${r.name}?`)) return;
    setBusy(true);
    try {
      const b = writeBatch(db);
      b.update(doc(db, 'accessRequests', r.id), { status: 'rejected', decidedBy: me.uid, decidedAt: serverTimestamp() });
      await b.commit();
    } catch (x) { alert(friendly(x)); }
    setBusy(false);
  };

  return (
    <div className={`${card} p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-semibold text-slate-900">{r.name}</div>
          <div className="text-sm text-slate-500">{r.email}</div>
          <div className="text-sm text-slate-500">{r.phone}</div>
        </div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">Wants: {ROLE_NAME[r.requestedRole] || r.requestedRole}</span>
      </div>

      {r.requestedRole === 'parent' && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          Says they are the parent of <b>{r.childName}</b>{r.childRoll ? ` · roll ${r.childRoll}` : ''}{r.childClass ? ` · ${r.childClass}` : ''}.
          <div className="mt-1 text-xs text-slate-400">Verify this (for example by phone) before approving.</div>
        </div>
      )}
      {r.note && <p className="mt-2 text-sm italic text-slate-500">"{r.note}"</p>}

      <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr]">
        <select className={inp} value={role} onChange={(e) => setRole(e.target.value)}>
          {['teacher', 'principal', 'parent'].map((x) => <option key={x} value={x}>{ROLE_NAME[x]}</option>)}
        </select>

        {role === 'parent' ? (
          <div>
            <div className="flex gap-2">
              <select className={inp} value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Link a student…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
              </select>
              <button type="button" className={ghost} onClick={() => { addKid(pick); setPick(''); }}><Plus size={14} /> Add</button>
            </div>
            {suggested && !kids.includes(suggested.id) && (
              <button type="button" className="mt-1 text-xs font-medium text-blue-700 hover:underline" onClick={() => addKid(suggested.id)}>
                Suggested match: {label(suggested)} (click to link)
              </button>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {kids.map((id) => (
                <span key={id} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
                  {kidName(id)}
                  <button type="button" onClick={() => setKids(kids.filter((k) => k !== id))}><X size={12} /></button>
                </span>
              ))}
            </div>
            {students.length === 0 && <p className="mt-1 text-xs text-amber-600">Add the student first (Staff & Students), then approve.</p>}
          </div>
        ) : (
          <p className="self-center text-sm text-slate-500">
            {canApprove ? 'Will be added to the Staff list automatically.' : 'Only the owner can approve staff.'}
          </p>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <button className={btn} disabled={busy || !canApprove} onClick={approve}><Check size={16} /> Approve</button>
        <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} disabled={busy} onClick={reject}><X size={14} /> Reject</button>
      </div>
    </div>
  );
}

export default function AccessRequests() {
  const { user } = useAuth();
  const reqs = useCollection('accessRequests');
  const st = useCollection('students');
  const isOwner = user?.role === 'admin';

  const pending = reqs.data.filter((r) => r.status === 'pending').sort((a, b) => millis(b, 'createdAt') - millis(a, 'createdAt'));
  const decided = reqs.data.filter((r) => r.status !== 'pending').sort((a, b) => millis(b, 'decidedAt') - millis(a, 'decidedAt'));
  const students = [...st.data].sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  // History only: removing an entry never changes anyone's access (only the owner can do this)
  const removeEntry = async (r) => {
    const note = r.status === 'approved' ? 'They keep their access.' : 'They can send a new request if they sign in again.';
    if (!window.confirm(`Remove ${r.name} from this list?\n\nThis only clears the history entry. ${note}`)) return;
    try { await deleteDoc(doc(db, 'accessRequests', r.id)); } catch (x) { alert(friendly(x)); }
  };
  const clearHistory = async () => {
    if (!window.confirm(`Clear all ${decided.length} decided requests from this list?\n\nThis only clears the history. Approved people keep their access; rejected people can send a new request.`)) return;
    try {
      for (let i = 0; i < decided.length; i += 400) {
        const b = writeBatch(db);
        decided.slice(i, i + 400).forEach((r) => b.delete(doc(db, 'accessRequests', r.id)));
        await b.commit();
      }
    } catch (x) { alert(friendly(x)); }
  };

  return (
    <div>
      <Head title="Access Requests" sub="People who signed in and asked for access. Nobody gets in until you approve them." />
      <Err msg={reqs.err || st.err} />

      <div className="space-y-4">
        {pending.length === 0
          ? <div className={card}><Empty text="No pending requests" /></div>
          : pending.map((r) => <RequestCard key={r.id} r={r} students={students} isOwner={isOwner} me={user} />)}
      </div>

      {decided.length > 0 && (
        <div className={`${card} mt-8`}>
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <span className="text-sm font-semibold text-slate-700">Recently decided</span>
            {isOwner && <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} onClick={clearHistory}><Trash2 size={14} /> Clear history</button>}
          </div>
          <ul className="divide-y divide-slate-100">
            {decided.slice(0, 15).map((r) => (
              <li key={r.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <div><div className="font-medium text-slate-800">{r.name}</div><div className="text-xs text-slate-400">{r.email}</div></div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                    {r.status}{r.status === 'approved' && r.role ? ` · ${r.role}` : ''}
                  </span>
                  {isOwner && <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} title="Remove from list" onClick={() => removeEntry(r)}><Trash2 size={14} /></button>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
