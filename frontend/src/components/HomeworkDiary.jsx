import { friendly } from '../utils/errors';
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { Save, Trash2, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import { useCollection, deleteLogged } from '../services/db';
import { GRADES, inp, btn, ghost, card, Head, Err, Empty } from './admin/ui';
import { isoDate, dayKey, isSunday, nextSchoolDay, prevSchoolDay, fmtDay } from '../utils/dates';
import { diaryRows, diaryId, slugSubject } from '../utils/diary';

const keyOf = (d) => d.subjectKey || slugSubject(d.subject);

/* ---------------- One class, one day: a card per subject ---------------- */
function ClassDiary({ user, management, grade, date }) {
  const tt = useCollection('timetable');
  const tc = useCollection('teachers');
  const me = tc.data.find((t) => t.uid === user.uid)
    || tc.data.find((t) => t.email && t.email.toLowerCase() === (user.email || '').toLowerCase());
  const myName = (me && me.name) || user.name;

  const [docs, setDocs] = useState({});    // subject key -> saved entry
  const [draft, setDraft] = useState({});  // subject key -> edits not saved yet
  const [extra, setExtra] = useState([]);  // subjects added by hand (not on the timetable)
  const [newSubject, setNewSubject] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    setDraft({});
    setExtra([]);
    setDocs({});
    setMsg(null);
    return onSnapshot(
      query(collection(db, 'homework'), where('grade', '==', grade), where('date', '==', date)),
      (s) => { const m = {}; s.docs.forEach((d) => { m[keyOf(d.data())] = { id: d.id, ...d.data() }; }); setDocs(m); },
      (e) => setMsg({ ok: false, text: e.message })
    );
  }, [grade, date]);

  // Rows come from the class's timetable for that weekday, plus anything added by hand or already saved
  const base = isSunday(date) ? [] : diaryRows(tt.data, grade, dayKey(date));
  const known = new Set(base.map((r) => r.key));
  const manual = [];
  [...Object.values(docs).map((d) => d.subject), ...extra].forEach((s) => {
    const k = slugSubject(s);
    if (k && !known.has(k)) { known.add(k); manual.push({ key: k, subject: s, periods: [], teachers: [], manual: true }); }
  });
  const rows = [...base, ...manual];

  const entry = (r) => docs[r.key];
  const val = (r) => {
    const e = entry(r);
    return { kind: e ? e.kind || 'homework' : 'homework', text: e ? e.text || '' : '', dueDate: e ? e.dueDate || '' : nextSchoolDay(date), none: e ? !!e.none : false, ...(draft[r.key] || {}) };
  };
  // Teachers can fill in their own subjects. Management can fill in any, and anyone can add a subject by hand.
  const canEdit = (r) => management || r.manual || r.teachers.includes(myName);
  const patch = (r, p) => setDraft({ ...draft, [r.key]: { ...(draft[r.key] || {}), ...p } });

  const posted = rows.filter((r) => entry(r)).length;
  const dirty = rows.filter((r) => draft[r.key] && canEdit(r));

  const save = async () => {
    const ready = dirty.filter((r) => { const v = val(r); return v.none || v.text.trim(); });
    const empty = dirty.length - ready.length;
    if (ready.length === 0) return setMsg({ ok: false, text: 'Write the homework, or tick "No homework today", before saving.' });
    setBusy(true);
    setMsg(null);
    try {
      const b = writeBatch(db);
      ready.forEach((r) => {
        const v = val(r);
        b.set(doc(db, 'homework', diaryId(grade, date, r.subject)), {
          grade, date, subject: r.subject, subjectKey: r.key,
          text: v.none ? '' : v.text.trim(),
          dueDate: v.none ? '' : v.dueDate,
          none: !!v.none,
          kind: v.kind || 'homework',
          teacherName: myName || '',
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
          ...(entry(r) ? {} : { createdBy: user.uid, createdAt: serverTimestamp() }),
        }, { merge: true });
      });
      await b.commit();
      setDraft({});
      setMsg({ ok: true, text: `Saved ${ready.length} ${ready.length === 1 ? 'subject' : 'subjects'}. Parents can see it now.${empty ? ` ${empty} left empty were skipped.` : ''}` });
    } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy(false);
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete the ${r.subject} homework for ${grade} on ${fmtDay(date)}?`)) return;
    try { await deleteLogged('homework', [entry(r).id]); setDraft(({ [r.key]: _gone, ...rest }) => rest); } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
  };

  const addSubject = () => { const s = newSubject.trim(); if (s) { setExtra([...extra, s]); setNewSubject(''); } };

  if (isSunday(date)) return <div className={card}><Empty text="School is closed on Sundays." /></div>;

  return (
    <div>
      <Err msg={tt.err || tc.err} />
      {msg && <div className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}

      {rows.length > 0 && (
        <div className="mb-4 flex items-center gap-3 text-sm text-slate-500">
          <span className="font-semibold text-slate-700">{posted} of {rows.length} subjects posted</span>
          <div className="h-2 flex-1 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${(posted / rows.length) * 100}%` }} /></div>
        </div>
      )}

      {rows.length === 0 && (
        <div className={`${card} mb-4 p-6 text-center text-sm text-slate-500`}>
          No timetable is set for {grade} on {dayKey(date)}. Add it under 7-Period Timetable, or add a subject by hand below.
        </div>
      )}

      <div className="space-y-3">
        {rows.map((r, i) => {
          const v = val(r);
          const e = entry(r);
          const editable = canEdit(r);
          const unsaved = !!draft[r.key];
          const chip = unsaved ? ['bg-amber-50 text-amber-700', 'Unsaved changes']
            : e ? (e.none ? ['bg-slate-100 text-slate-600', 'No homework'] : ['bg-emerald-50 text-emerald-700', 'Posted'])
              : ['bg-amber-50 text-amber-700', 'Not posted yet'];
          return (
            <div key={r.key} style={{ '--i': i }} className={`${card} anim-up p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">{r.subject}{val(r).kind === 'test' && <span className="ml-2 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-700">Test</span>}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    {r.periods.map((p) => <span key={p} className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">P{p}</span>)}
                    <span>{r.teachers.join(', ') || (r.manual ? 'Added by hand' : 'No teacher set')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${chip[0]}`}>{chip[1]}</span>
                  {e && (management || e.createdBy === user.uid) && (
                    <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} title="Delete this entry" onClick={() => remove(r)}><Trash2 size={14} /></button>
                  )}
                </div>
              </div>

              {editable ? (
                <div className="mt-3 space-y-3">
                  <div className="inline-flex rounded-xl bg-slate-100 p-1">
                    {[['homework', 'Homework'], ['test', 'Test']].map(([k, l]) => (
                      <button type="button" key={k} onClick={() => patch(r, { kind: k })} disabled={v.none}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${v.kind === k ? (k === 'test' ? 'bg-violet-600 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200') : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
                    ))}
                  </div>
                  <textarea
                    className={inp} rows={3} maxLength={2000} disabled={v.none}
                    placeholder={v.none ? 'No homework today' : v.kind === 'test' ? `What the ${r.subject} test covers…` : `Homework for ${r.subject}…`}
                    value={v.none ? '' : v.text} onChange={(ev) => patch(r, { text: ev.target.value })}
                  />
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                    <label className="inline-flex items-center gap-2">{v.kind === 'test' ? 'Test on' : 'Due'}
                      <input type="date" className={`${inp} !w-auto`} disabled={v.none} min={date} value={v.none ? '' : v.dueDate} onChange={(ev) => patch(r, { dueDate: ev.target.value })} />
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={v.none} onChange={(ev) => patch(r, { none: ev.target.checked })} /> No homework today
                    </label>
                  </div>
                </div>
              ) : (
                <div className="mt-3 text-sm text-slate-600">
                  {e ? (e.none ? 'No homework today.' : <><p className="whitespace-pre-wrap">{e.text}</p>{e.dueDate && <p className="mt-1 text-xs text-slate-400">Due {fmtDay(e.dueDate)}</p>}</>)
                    : <span className="text-slate-400">Waiting for the subject teacher.</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <input className={`${inp} !w-56`} placeholder="Add a subject by hand" value={newSubject} onChange={(ev) => setNewSubject(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && addSubject()} />
          <button className={ghost} onClick={addSubject}><Plus size={14} /> Add</button>
        </div>
        <button className={btn} disabled={busy || dirty.length === 0} onClick={save}><Save size={16} /> {busy ? 'Saving…' : `Save${dirty.length ? ` (${dirty.length})` : ''}`}</button>
      </div>
    </div>
  );
}

/* ---------------- Management: which classes still have homework to post ---------------- */
function Coverage({ date }) {
  const tt = useCollection('timetable');
  const [docs, setDocs] = useState([]);
  const [err, setErr] = useState(null);
  useEffect(() => onSnapshot(
    query(collection(db, 'homework'), where('date', '==', date)),
    (s) => setDocs(s.docs.map((d) => d.data())),
    (e) => setErr(e.message)
  ), [date]);

  const table = GRADES.map((g) => {
    const rows = isSunday(date) ? [] : diaryRows(tt.data, g, dayKey(date));
    const have = new Set(docs.filter((d) => d.grade === g).map(keyOf));
    const missing = rows.filter((r) => !have.has(r.key));
    return { g, expected: rows.length, posted: rows.length - missing.length, missing };
  }).filter((x) => x.expected > 0);

  const total = table.reduce((a, x) => a + x.expected, 0);
  const done = table.reduce((a, x) => a + x.posted, 0);

  return (
    <div>
      <Err msg={err || tt.err} />
      {isSunday(date) ? <div className={card}><Empty text="School is closed on Sundays." /></div>
        : table.length === 0 ? <div className={card}><Empty text={`No classes have a timetable for ${dayKey(date)} yet.`} /></div> : (
          <>
            <div className="mb-4 text-sm font-semibold text-slate-700">{done} of {total} subjects have homework posted across {table.length} classes</div>
            <div className={card}>
              <ul className="divide-y divide-slate-100">
                {table.map((x) => (
                  <li key={x.g} className="px-5 py-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium text-slate-800">{x.g}</span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${x.missing.length === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{x.posted} / {x.expected}</span>
                    </div>
                    {x.missing.length > 0 && (
                      <div className="mt-1 text-xs text-slate-500">Missing: {x.missing.map((r) => `${r.subject}${r.teachers.length ? ` (${r.teachers.join(', ')})` : ''}`).join(' · ')}</div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
    </div>
  );
}

export default function HomeworkDiary() {
  const { user } = useAuth();
  const management = user.role === 'admin' || user.role === 'principal';
  const today = isoDate();
  const [view, setView] = useState('class');
  const [grade, setGrade] = useState(GRADES[2]);
  const [date, setDate] = useState(isSunday(today) ? prevSchoolDay(today) : today);

  return (
    <div>
      <Head title="Homework Diary" sub="Each subject teacher writes the homework for their own subject. Parents see it on their portal as soon as it is saved.">
        <div className="flex flex-wrap items-center gap-2">
          {view === 'class' && (
            <select className={`${inp} !w-auto`} value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select>
          )}
          <button className={ghost} aria-label="Previous school day" onClick={() => setDate(prevSchoolDay(date))}><ChevronLeft size={16} /></button>
          <input type="date" className={`${inp} !w-auto`} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button className={ghost} aria-label="Next school day" onClick={() => setDate(nextSchoolDay(date))}><ChevronRight size={16} /></button>
        </div>
      </Head>

      {management && (
        <div className="mb-5 inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
          {[['class', 'Class diary'], ['coverage', 'Coverage today']].map(([k, l]) => (
            <button key={k} onClick={() => setView(k)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${view === k ? 'bg-[#0b1f4d] text-white' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
          ))}
        </div>
      )}

      {view === 'class' || !management
        ? <ClassDiary user={user} management={management} grade={grade} date={date} />
        : <Coverage date={date} />}
    </div>
  );
}
