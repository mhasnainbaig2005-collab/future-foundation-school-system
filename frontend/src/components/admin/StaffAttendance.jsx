import { schedulePrint } from '../../utils/printWindow';
import { friendly } from '../../utils/errors';
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where, writeBatch, serverTimestamp } from 'firebase/firestore';
import { Save, Trash2, Printer } from 'lucide-react';
import { db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { useCollection, deleteLogged } from '../../services/db';
import { MONTHS, buildAttendance, attendanceHtml } from '../MonthlyReports';
import { inp, btn, ghost, card, Head, Err, Empty } from './ui';

const STATUS = {
  present: { label: 'Present', on: 'bg-emerald-700 text-white', off: 'text-emerald-700 hover:bg-emerald-50' },
  absent: { label: 'Absent', on: 'bg-red-600 text-white', off: 'text-red-700 hover:bg-red-50' },
  late: { label: 'Late', on: 'bg-amber-700 text-white', off: 'text-amber-700 hover:bg-amber-50' },
  leave: { label: 'Leave', on: 'bg-sky-700 text-white', off: 'text-sky-700 hover:bg-sky-50' },
};
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''));
const DEL = `${ghost} hover:!bg-red-50 hover:!text-red-600`;

/* ---------------- Mark today's staff attendance ---------------- */
function MarkStaff({ staff, user }) {
  const [date, setDate] = useState(today());
  const [saved, setSaved] = useState({}); // staffId -> status already in the database
  const [marks, setMarks] = useState({}); // unsaved changes
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const isOwner = user.role === 'admin';
  // A principal cannot mark their own attendance, the owner does that (rules enforce this too)
  const isMe = (t) => !isOwner && !!t.uid && t.uid === user.uid;

  useEffect(() => {
    setMarks({});
    setMsg('');
    return onSnapshot(
      query(collection(db, 'staffAttendance'), where('date', '==', date)),
      (s) => {
        const m = {};
        s.docs.forEach((d) => { m[d.data().staffId] = d.data().status; });
        setSaved(m);
        setErr(null);
      },
      (e) => setErr(e.message)
    );
  }, [date]);

  const list = [...staff].sort(byName);
  const dayTaken = list.some((t) => saved[t.id]);
  
  // AUTO-ABSENT FIX: Default to 'absent' if not manually marked, unless it's the principal viewing themselves
  const statusOf = (t) => marks[t.id] || saved[t.id] || (isMe(t) ? null : 'absent');
  
  const counts = list.reduce((a, t) => { const k = statusOf(t); if (k) a[k] = (a[k] || 0) + 1; return a; }, {});

  // Check if there are unsaved changes
  const isDirty = Object.keys(marks).length > 0;

  const save = async () => {
    const toSave = list.filter((t) => !isMe(t)); // AUTO-ABSENT FIX: Save everyone (except self)
    if (toSave.length === 0) return setErr('No staff to mark.');
    setBusy(true);
    setMsg('');
    setErr(null);
    try {
      const b = writeBatch(db);
      toSave.forEach((t) => {
        b.set(doc(db, 'staffAttendance', `${date}_${t.id}`), {
          staffId: t.id, staffName: t.name, subject: t.subject || '', staffUid: t.uid || '',
          date, month: date.slice(0, 7), status: statusOf(t),
          markedBy: user.uid, updatedAt: serverTimestamp(),
        }, { merge: true });
      });
      await b.commit();
      setMarks({});
      setMsg(`Saved attendance for all ${toSave.length} staff on ${date}.`);
    } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  const removeOne = async (t) => {
    if (!window.confirm(`Delete ${t.name}'s attendance record for ${date}? This cannot be undone.`)) return;
    setErr(null);
    try {
      await deleteLogged('staffAttendance', [`${date}_${t.id}`]);
      setMarks(({ [t.id]: _gone, ...rest }) => rest);
      setSaved((prev) => {
        const next = { ...prev };
        delete next[t.id];
        return next;
      });
      setMsg(`Deleted ${t.name}'s record for ${date}.`);
    } catch (x) { setErr(friendly(x)); }
  };

  const removeDay = async () => {
    const rows = list.filter((t) => saved[t.id] && !isMe(t));
    if (!window.confirm(`Delete ALL ${rows.length} staff attendance records for ${date}? This cannot be undone.`)) return;
    setBusy(true);
    setErr(null);
    try {
      await deleteLogged('staffAttendance', rows.map((t) => `${date}_${t.id}`), date);
      setMarks({});
      setSaved({});
      setMsg(`Deleted the staff attendance for ${date}.`);
    } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input type="date" className={`${inp} !w-auto`} value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          {Object.entries(STATUS).map(([k, v]) => <span key={k} className="rounded-full bg-white px-3 py-1 text-slate-600 ring-1 ring-slate-200">{v.label}: {counts[k] || 0}</span>)}
        </div>
      </div>
      <Err msg={err} />

      <div className={card}>
        <div className="flex flex-wrap items-center justify-end gap-2 border-b border-slate-100 p-4">
          {dayTaken && <button className={DEL} disabled={busy} onClick={removeDay}><Trash2 size={14} /> Delete day</button>}
          <button className={ghost} onClick={() => setMarks(Object.fromEntries(list.filter((t) => !isMe(t)).map((t) => [t.id, 'absent'])))}>Mark all absent</button>
          <button className={ghost} onClick={() => setMarks(Object.fromEntries(list.filter((t) => !isMe(t)).map((t) => [t.id, 'present'])))}>Mark all present</button>
          
          {/* FIX: Make the Save button glow orange if there are unsaved changes */}
          <button 
            className={`${btn} ${isDirty ? '!bg-amber-600 !text-white ring-2 ring-amber-300 ring-offset-2 animate-pulse' : ''}`} 
            disabled={busy || list.length === 0} 
            onClick={save}
          >
            <Save size={16} /> {busy ? 'Saving…' : 'Save attendance'}
          </button>
        </div>

        {/* FIX: Warning Banner for unsaved changes */}
        {isDirty && (
          <div className="bg-amber-50 border-b border-amber-100 px-5 py-2 text-sm font-medium text-amber-800">
            ⚠️ You have unsaved changes. Please click "Save attendance" to update the database.
          </div>
        )}
        {msg && <div className="bg-emerald-50 px-5 py-2 text-sm font-medium text-emerald-700">{msg}</div>}

        {list.length === 0 ? <Empty text="No staff yet. Add staff in Staff & Students, or approve staff requests." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3 font-semibold">Staff member</th><th className="px-5 py-3 font-semibold">Subject</th><th className="px-5 py-3 font-semibold">Status (Click to Edit)</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((t) => (
                  <tr key={t.id}>
                    <td className="px-5 py-3 font-medium text-slate-800">{t.name}</td>
                    <td className="px-5 py-3 text-slate-500">{t.subject || '—'}</td>
                    <td className="px-5 py-3">
                      {isMe(t) ? <span className="text-xs text-slate-400">Marked by the owner{saved[t.id] ? ` · ${STATUS[saved[t.id]]?.label || ''}` : ''}</span> : (
                        <div className="inline-flex gap-1 rounded-xl bg-slate-50 p-1">
                          {Object.entries(STATUS).map(([k, v]) => (
                            <button key={k} onClick={() => setMarks({ ...marks, [t.id]: k })}
                              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${statusOf(t) === k ? v.on : v.off}`}>{v.label}</button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {saved[t.id] && !isMe(t) && <button className={DEL} title="Delete this record" onClick={() => removeOne(t)}><Trash2 size={14} /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Monthly staff register ---------------- */
function Register({ staff }) {
  const now = new Date();
  const [monthIdx, setMonthIdx] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const [docs, setDocs] = useState(null);
  const [err, setErr] = useState(null);
  const ym = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;

  useEffect(() => {
    setDocs(null);
    setErr(null);
    return onSnapshot(
      query(collection(db, 'staffAttendance'), where('month', '==', ym)),
      (s) => setDocs(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => { setErr(e.message); setDocs([]); }
    );
  }, [ym]);

  // buildAttendance works on "students"; staff records are mapped onto the same shape
  const roster = staff.map((t) => ({ id: t.id, name: t.name, rollNo: t.subject || '' }));
  const norm = (docs || []).map((d) => ({ studentId: d.staffId, studentName: d.staffName, rollNo: d.subject || '', date: d.date, status: d.status }));
  const m = docs ? buildAttendance(roster, norm, ym) : null;
  const empty = !m || m.taken === 0;

  const print = () => {
    const w = window.open('', '_blank', 'width=1100,height=800');
    if (!w) return alert('Allow pop-ups to print the register.');
    w.document.write(attendanceHtml(m, 'Teaching Staff', ym, `${window.location.origin}/logo.png`, {
      title: 'Monthly Staff Attendance Register', idLabel: 'Subject', nameLabel: 'Staff member', signers: ['Principal', 'Owner'],
    }));
    w.document.close();
    schedulePrint(w);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select className={`${inp} !w-auto`} value={monthIdx} onChange={(e) => setMonthIdx(Number(e.target.value))}>{MONTHS.map((x, i) => <option key={x} value={i}>{x}</option>)}</select>
          <select className={`${inp} !w-auto`} value={year} onChange={(e) => setYear(Number(e.target.value))}>{[now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2].map((y) => <option key={y}>{y}</option>)}</select>
        </div>
        <button className={btn} onClick={print} disabled={empty}><Printer size={16} /> Print / PDF</button>
      </div>
      <Err msg={err} />

      <div className={card}>
        {!docs ? <Empty text="Loading…" /> : empty ? <Empty text={`No staff attendance saved for ${MONTHS[monthIdx]} ${year}.`} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Staff member</th><th className="px-5 py-3 font-semibold">Subject</th>
                  {['P', 'A', 'L', 'Lv', '%'].map((h) => <th key={h} className="px-3 py-3 text-center font-semibold normal-case">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {m.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-medium text-slate-800">{r.name}</td>
                    <td className="px-5 py-3 text-slate-500">{r.roll || '—'}</td>
                    <td className="px-3 py-3 text-center">{r.present}</td><td className="px-3 py-3 text-center">{r.absent}</td>
                    <td className="px-3 py-3 text-center">{r.late}</td><td className="px-3 py-3 text-center">{r.leave}</td>
                    <td className="px-3 py-3 text-center font-bold text-slate-900">{r.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-5 py-3 text-xs text-slate-400">{m.taken} day{m.taken === 1 ? '' : 's'} recorded. Attendance % = (Present + Late) ÷ days recorded. The printout shows every day of the month.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StaffAttendance() {
  const { user } = useAuth();
  const tc = useCollection('teachers');
  const [view, setView] = useState('mark');

  return (
    <div>
      <Head title="Staff Attendance" sub="Mark teachers present or absent each day, and print the monthly register. Only the owner and principal can do this.">
        <div className="inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
          {[['mark', 'Mark attendance'], ['register', 'Monthly register']].map(([k, l]) => (
            <button key={k} onClick={() => setView(k)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${view === k ? 'bg-[#0b1f4d] text-white' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
          ))}
        </div>
      </Head>
      <Err msg={tc.err} />
      {view === 'mark' ? <MarkStaff staff={tc.data} user={user} /> : <Register staff={tc.data} />}
    </div>
  );
}