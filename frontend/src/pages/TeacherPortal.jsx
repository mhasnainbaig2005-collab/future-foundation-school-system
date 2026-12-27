import { friendly } from '../utils/errors';
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where, writeBatch, serverTimestamp } from 'firebase/firestore';
import { ClipboardCheck, BookOpen, CalendarDays, FileText, ClipboardList, Save, Trash2, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import AnnouncementBanner from '../components/AnnouncementBanner';
import HomeworkDiary from '../components/HomeworkDiary';
import MonthlyReports from '../components/MonthlyReports';
import { useCollection, deleteLogged } from '../services/db';
import { GRADES, inp, btn, ghost, card, Head, Err, Empty } from '../components/admin/ui';

const NAV = [
  { id: 'attendance', label: 'Daily Attendance', icon: ClipboardCheck },
  { id: 'grading', label: 'Exam Grading', icon: BookOpen },
  { id: 'diary', label: 'Homework Diary', icon: ClipboardList },
  { id: 'timetable', label: 'My Timetable', icon: CalendarDays },
  { id: 'reports', label: 'Monthly Reports', icon: FileText },
];

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
const byName = (a, b) => (a.name || '').localeCompare(b.name || '');
const slug = (s) => String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const letter = (p) => (p >= 90 ? 'A+' : p >= 80 ? 'A' : p >= 70 ? 'B' : p >= 60 ? 'C' : p >= 50 ? 'D' : 'F');

const STATUS = {
  present: { label: 'Present', on: 'bg-emerald-700 text-white', off: 'text-emerald-700 hover:bg-emerald-50' },
  absent: { label: 'Absent', on: 'bg-red-600 text-white', off: 'text-red-700 hover:bg-red-50' },
  late: { label: 'Late', on: 'bg-amber-700 text-white', off: 'text-amber-700 hover:bg-amber-50' },
  leave: { label: 'Leave', on: 'bg-sky-700 text-white', off: 'text-sky-700 hover:bg-sky-50' },
};

const ClassSelect = ({ value, onChange }) => (
  <select className={`${inp} !w-auto`} value={value} onChange={(e) => onChange(e.target.value)}>
    {GRADES.map((g) => <option key={g}>{g}</option>)}
  </select>
);

/* ---------------- Daily Attendance ---------------- */
function Attendance({ user, students }) {
  const [grade, setGrade] = useState(GRADES[2]);
  const [date, setDate] = useState(today());
  const [saved, setSaved] = useState({}); // studentId -> status already in the database
  const [marks, setMarks] = useState({}); // unsaved changes
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMarks({});
    setMsg('');
    return onSnapshot(
      query(collection(db, 'attendance'), where('date', '==', date), where('grade', '==', grade)),
      (s) => {
        const m = {};
        s.docs.forEach((d) => { m[d.data().studentId] = d.data().status; });
        setSaved(m);
        setErr(null);
      },
      (e) => setErr(e.message)
    );
  }, [date, grade]);

  const list = students.filter((s) => s.grade === grade).sort(byName);
  const dayTaken = list.some((s) => saved[s.id]);
  
  // AUTO-ABSENT FIX: Default to 'absent' if not manually marked
  const statusOf = (id) => marks[id] || saved[id] || 'absent';
  
  const counts = list.reduce((a, s) => { const k = statusOf(s.id); if (k) a[k] = (a[k] || 0) + 1; return a; }, {});

  // Check if there are unsaved changes
  const isDirty = Object.keys(marks).length > 0;

  const save = async () => {
    const toSave = list; // AUTO-ABSENT FIX: Save the entire list so nobody is "Not recorded"
    if (toSave.length === 0) return setErr('No students in this class.');
    setBusy(true);
    setMsg('');
    setErr(null);
    try {
      const b = writeBatch(db);
      toSave.forEach((s) => {
        b.set(doc(db, 'attendance', `${date}_${s.id}`), {
          studentId: s.id, studentName: s.name, grade: s.grade, rollNo: s.rollNo || '',
          parentUids: s.parentUids || [], date, month: date.slice(0, 7), status: statusOf(s.id),
          markedBy: user.uid, updatedAt: serverTimestamp(),
        }, { merge: true });
      });
      await b.commit();
      setMarks({});
      setMsg(`Saved attendance for all ${toSave.length} students on ${date}.`);
    } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  const removeOne = async (s) => {
    if (!window.confirm(`Delete ${s.name}'s attendance record for ${date}? This cannot be undone.`)) return;
    setErr(null);
    try {
      await deleteLogged('attendance', [`${date}_${s.id}`]);
      setMarks(({ [s.id]: _gone, ...rest }) => rest);
      // Force a state refresh to reflect default absent
      setSaved((prev) => {
        const next = { ...prev };
        delete next[s.id];
        return next;
      });
      setMsg(`Deleted ${s.name}'s record for ${date}.`);
    } catch (x) { setErr(friendly(x)); }
  };

  const removeDay = async () => {
    const rows = list.filter((s) => saved[s.id]);
    if (!window.confirm(`Delete ALL ${rows.length} attendance records for ${grade} on ${date}? This cannot be undone.`)) return;
    setBusy(true);
    setErr(null);
    try {
      await deleteLogged('attendance', rows.map((s) => `${date}_${s.id}`), `${grade} · ${date}`);
      setMarks({});
      setSaved({});
      setMsg(`Deleted the ${grade} attendance for ${date}.`);
    } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  return (
    <div>
      <Head title="Daily Attendance" sub="Click a student's status to edit it. Unmarked students default to Absent. You MUST click Save.">
        <div className="flex flex-wrap gap-2">
          <ClassSelect value={grade} onChange={setGrade} />
          <input type="date" className={`${inp} !w-auto`} value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </div>
      </Head>
      <Err msg={err} />

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            {Object.entries(STATUS).map(([k, v]) => (
              <span key={k} className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">{v.label}: {counts[k] || 0}</span>
            ))}
          </div>
          <div className="flex gap-2">
            {dayTaken && <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} disabled={busy} onClick={removeDay}><Trash2 size={14} /> Delete day</button>}
            <button className={ghost} onClick={() => setMarks(Object.fromEntries(list.map((s) => [s.id, 'absent'])))}>Mark all absent</button>
            <button className={ghost} onClick={() => setMarks(Object.fromEntries(list.map((s) => [s.id, 'present'])))}>Mark all present</button>
            
            {/* FIX: Make the Save button glow orange if there are unsaved changes */}
            <button 
              className={`${btn} ${isDirty ? '!bg-amber-600 !text-white ring-2 ring-amber-300 ring-offset-2 animate-pulse' : ''}`} 
              disabled={busy || list.length === 0} 
              onClick={save}
            >
              <Save size={16} /> {busy ? 'Saving…' : 'Save attendance'}
            </button>
          </div>
        </div>

        {/* FIX: Warning Banner for unsaved changes */}
        {isDirty && (
          <div className="bg-amber-50 border-b border-amber-100 px-5 py-2 text-sm font-medium text-amber-800">
            ⚠️ You have unsaved changes. Please click "Save attendance" to update the database.
          </div>
        )}
        {msg && <div className="bg-emerald-50 px-5 py-2 text-sm font-medium text-emerald-700">{msg}</div>}

        {list.length === 0 ? <Empty text={`No students found in ${grade}. Ask the admin to add them.`} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3 font-semibold">Roll no</th><th className="px-5 py-3 font-semibold">Student</th><th className="px-5 py-3 font-semibold">Status (Click to Edit)</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3 text-slate-500">{s.rollNo || '—'}</td>
                    <td className="px-5 py-3 font-medium text-slate-800">{s.name}</td>
                    <td className="px-5 py-3">
                      <div className="inline-flex gap-1 rounded-xl bg-slate-50 p-1">
                        {Object.entries(STATUS).map(([k, v]) => (
                          <button key={k} onClick={() => setMarks({ ...marks, [s.id]: k })}
                            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${statusOf(s.id) === k ? v.on : v.off}`}>{v.label}</button>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {saved[s.id] && (
                        <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} title="Delete this record" onClick={() => removeOne(s)}><Trash2 size={14} /></button>
                      )}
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

/* ---------------- Exam Grading ---------------- */
function Grading({ user, students }) {
  const [grade, setGrade] = useState(GRADES[2]);
  const [form, setForm] = useState({ exam: '', subject: '', total: '100' });
  const [examDate, setExamDate] = useState(today());
  const [sheet, setSheet] = useState(null); // the exam/subject currently open
  const [saved, setSaved] = useState({});   // studentId -> marks already in the database
  const [pub, setPub] = useState({});       // studentId -> is this result visible to the parent?
  const [marks, setMarks] = useState({});   // unsaved edits
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMarks({});
    setMsg('');
    setExamDate(today());
    if (!sheet) { setSaved({}); setPub({}); return undefined; }
    return onSnapshot(
      query(collection(db, 'reports'), where('exam', '==', sheet.exam), where('subject', '==', sheet.subject)),
      (s) => {
        const m = {};
        const p = {};
        let savedDate = null;
        s.docs.forEach((d) => { const x = d.data(); if (x.type === 'exam') { m[x.studentId] = x.marks; p[x.studentId] = x.published === true; if (x.examDate) savedDate = x.examDate; } });
        if (savedDate) setExamDate(savedDate);
        setSaved(m);
        setPub(p);
        setErr(null);
      },
      (e) => setErr(e.message)
    );
  }, [sheet]);

  const open = (e) => {
    e.preventDefault();
    const total = Number(form.total);
    if (!form.exam.trim() || !form.subject.trim() || !(total > 0)) return setErr('Enter an exam name, a subject and total marks above 0.');
    setErr(null);
    setSheet({ exam: form.exam.trim(), subject: form.subject.trim(), total });
  };

  const list = students.filter((s) => s.grade === grade).sort(byName);
  const val = (s) => marks[s.id] ?? (saved[s.id] !== undefined ? String(saved[s.id]) : '');
  const hasSaved = list.some((s) => saved[s.id] !== undefined);
  const docId = (s) => `exam_${slug(sheet.exam)}_${slug(sheet.subject)}_${s.id}`;

  const save = async () => {
    const rows = list.map((s) => [s, val(s)]).filter(([, v]) => v !== '');
    if (rows.length === 0) return setErr('Enter at least one mark.');
    const bad = rows.find(([, v]) => Number.isNaN(Number(v)) || Number(v) < 0 || Number(v) > sheet.total);
    if (bad) return setErr(`Marks for ${bad[0].name} must be between 0 and ${sheet.total}.`);
    setBusy(true);
    setErr(null);
    setMsg('');
    try {
      const b = writeBatch(db);
      rows.forEach(([s, v]) => {
        const m = Number(v);
        const pct = Math.round((m / sheet.total) * 1000) / 10;
        b.set(doc(db, 'reports', `exam_${slug(sheet.exam)}_${slug(sheet.subject)}_${s.id}`), {
          type: 'exam', studentId: s.id, studentName: s.name, grade: s.grade, rollNo: s.rollNo || '',
          exam: sheet.exam, subject: sheet.subject,
          examDate, month: examDate.slice(0, 7), marks: m, total: sheet.total, percentage: pct, letter: letter(pct),
          gradedBy: user.uid, updatedAt: serverTimestamp(),
        }, { merge: true });
      });
      await b.commit();
      setMarks({});
      setMsg(`Saved ${rows.length} result${rows.length > 1 ? 's' : ''} for ${sheet.exam} · ${sheet.subject}.`);
    } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  const removeOne = async (s) => {
    if (!window.confirm(`Delete ${s.name}'s saved marks for ${sheet.exam} · ${sheet.subject}? This cannot be undone.`)) return;
    setErr(null);
    try {
      await deleteLogged('reports', [docId(s)]);
      setMarks(({ [s.id]: _gone, ...rest }) => rest);
      setMsg(`Deleted ${s.name}'s marks.`);
    } catch (x) { setErr(friendly(x)); }
  };

  const removeSheet = async () => {
    const rows = list.filter((s) => saved[s.id] !== undefined);
    if (!window.confirm(`Delete ALL ${rows.length} saved marks for ${grade}, ${sheet.exam} · ${sheet.subject}? This cannot be undone.`)) return;
    setBusy(true);
    setErr(null);
    try {
      await deleteLogged('reports', rows.map((s) => docId(s)), `${grade} · ${sheet.exam} · ${sheet.subject}`);
      setMarks({});
      setMsg(`Deleted the ${grade} sheet for ${sheet.exam} · ${sheet.subject}.`);
    } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  const canPublish = user.role === 'admin' || user.role === 'principal';
  const savedRows = list.filter((s) => saved[s.id] !== undefined);
  const allPublished = savedRows.length > 0 && savedRows.every((s) => pub[s.id]);

  // Parents can only read a result once their UID is on it, so publishing adds it and hiding removes it
  const setPublished = async (on) => {
    const msgText = on
      ? `Publish ${savedRows.length} result${savedRows.length === 1 ? '' : 's'} to the parents of ${grade}? They will see them straight away.`
      : `Hide these ${savedRows.length} results from parents?`;
    if (!window.confirm(msgText)) return;
    setBusy(true);
    setErr(null);
    try {
      const b = writeBatch(db);
      savedRows.forEach((s) => b.update(doc(db, 'reports', docId(s)), { published: on, parentUids: on ? (s.parentUids || []) : [] }));
      await b.commit();
      setMsg(on ? `Published ${grade} · ${sheet.exam} · ${sheet.subject} to parents.` : 'Results hidden from parents.');
    } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  return (
    <div>
      <Head title="Exam Grading" sub="Open a sheet for an exam and subject, enter marks, and save. Re-opening the same exam and subject edits earlier marks." />
      <Err msg={err} />

      <form onSubmit={open} className={`${card} mb-6 grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-6`}>
        <input className={inp} placeholder="Exam (e.g. Mid-Term)" value={form.exam} onChange={(e) => setForm({ ...form, exam: e.target.value })} />
        <input className={inp} placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        <input className={inp} type="number" min="1" placeholder="Total marks" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
        <input className={inp} type="date" title="Exam date" value={examDate} max={today()} onChange={(e) => e.target.value && setExamDate(e.target.value)} />
        <ClassSelect value={grade} onChange={setGrade} />
        <button className={btn}>Open sheet</button>
      </form>

      {sheet && (
        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div className="text-sm font-semibold text-slate-800">{sheet.exam} · {sheet.subject} · out of {sheet.total} · {examDate}
              {hasSaved && <span className={`ml-3 rounded-full px-2.5 py-1 text-xs font-semibold ${allPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{allPublished ? 'Visible to parents' : 'Not visible to parents'}</span>}</div>
            <div className="flex gap-2">
              {canPublish && hasSaved && (allPublished
                ? <button className={ghost} disabled={busy} onClick={() => setPublished(false)}><EyeOff size={14} /> Hide from parents</button>
                : <button className={ghost} disabled={busy} onClick={() => setPublished(true)}><Eye size={14} /> Publish to parents</button>)}
              {hasSaved && <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} disabled={busy} onClick={removeSheet}><Trash2 size={14} /> Delete sheet</button>}
              <button className={btn} disabled={busy || list.length === 0} onClick={save}><Save size={16} /> {busy ? 'Saving…' : 'Save marks'}</button>
            </div>
          </div>
          {msg && <div className="bg-emerald-50 px-5 py-2 text-sm font-medium text-emerald-700">{msg}</div>}

          {list.length === 0 ? <Empty text={`No students found in ${grade}. Ask the admin to add them.`} /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr><th className="px-5 py-3 font-semibold">Roll no</th><th className="px-5 py-3 font-semibold">Student</th><th className="px-5 py-3 font-semibold">Marks</th><th className="px-5 py-3 font-semibold">Result</th><th /></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map((s) => {
                    const v = val(s);
                    const pct = v === '' || Number.isNaN(Number(v)) ? null : Math.round((Number(v) / sheet.total) * 1000) / 10;
                    return (
                      <tr key={s.id}>
                        <td className="px-5 py-3 text-slate-500">{s.rollNo || '—'}</td>
                        <td className="px-5 py-3 font-medium text-slate-800">{s.name}</td>
                        <td className="px-5 py-3">
                          <input className={`${inp} !w-28`} type="number" min="0" max={sheet.total} step="0.5" value={v}
                            onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })} />
                        </td>
                        <td className="px-5 py-3">
                          {pct !== null && (
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${pct >= 50 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                              {pct}% · {letter(pct)}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          {saved[s.id] !== undefined && (
                            <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} title="Delete saved marks" onClick={() => removeOne(s)}><Trash2 size={14} /></button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- My Timetable ---------------- */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];

function MyTimetable({ user }) {
  const tt = useCollection('timetable');
  const tc = useCollection('teachers');

  // Match this login to a staff-list entry (by uid, then email), then to the name used in the timetable
  const me = tc.data.find((t) => t.uid === user.uid)
    || tc.data.find((t) => t.email && t.email.toLowerCase() === (user.email || '').toLowerCase());
  const myName = me?.name || user.name;

  const mine = {};
  let total = 0;
  tt.data.forEach((t) => {
    Object.entries(t.cells || {}).forEach(([k, c]) => {
      if (c.teacher && c.teacher === myName) {
        (mine[k] = mine[k] || []).push({ subject: c.subject, cls: t.id });
        total += 1;
      }
    });
  });

  return (
    <div>
      <Head title="My Timetable" sub={`Periods assigned to ${myName || 'you'} across all classes.`}>
        <span className="rounded-xl bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800">{total} period{total === 1 ? '' : 's'} / week</span>
      </Head>
      <Err msg={tt.err || tc.err} />

      {total === 0 && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
          No periods are assigned to "{myName}" yet. The admin assigns them in the timetable, and the name must match the Staff list exactly.
        </p>
      )}

      <div className={`${card} overflow-x-auto`}>
        <table className="min-w-[860px] w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <th className="w-24 px-4 py-3 text-left font-semibold">Period</th>
              {DAYS.map((d) => <th key={d} className="px-3 py-3 text-left font-semibold">{d}</th>)}
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((p) => (
              <tr key={p} className="border-t border-slate-100">
                <td className="px-4 py-3 font-semibold text-[#0b1f4d]">P{p}</td>
                {DAYS.map((d) => (
                  <td key={d} className="p-2 align-top">
                    {(mine[`${d}-${p}`] || []).map((x, i) => (
                      <div key={i} className="rounded-xl border border-blue-100 bg-blue-50/60 p-2">
                        <div className="font-medium text-slate-800">{x.subject || 'Subject'}</div>
                        <div className="text-xs text-slate-500">{x.cls}</div>
                      </div>
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Portal shell ---------------- */
export default function TeacherPortal() {
  const { user } = useAuth();
  const students = useCollection('students');
  const [tab, setTab] = useState('attendance');
  const management = user?.role === 'admin' || user?.role === 'principal';

  const view = {
    attendance: <Attendance user={user} students={students.data} />,
    grading: <Grading user={user} students={students.data} />,
    diary: <HomeworkDiary />,
    timetable: <MyTimetable user={user} />,
    reports: <MonthlyReports />,
  }[tab];

  return (
    <AppShell
      eyebrow="Teacher Dashboard"
      nav={NAV}
      active={tab}
      onNavigate={setTab}
      footer={management ? [{ to: '/admin', label: 'Back to admin dashboard', icon: ArrowLeft }] : []}
    >
      {user?.role === 'teacher' && <AnnouncementBanner audience="teachers" />}
      <Err msg={students.err} />
      {view}
    </AppShell>
  );
}