import { friendly } from '../../utils/errors';
import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { Trash2, RotateCcw, Download, Upload, ChevronDown, Server } from 'lucide-react';
import { db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { describe } from '../../services/db';
import { inp, btn, ghost, card, Head, Err, Empty } from './ui';

// What goes into a backup file, and which of those can be put back from a file (never overwriting)
const SETS = [
  ['students', 'Students'], ['teachers', 'Staff list'], ['fees', 'Fee vouchers'], ['timetable', 'Timetables'],
  ['attendance', 'Student attendance'], ['staffAttendance', 'Staff attendance'], ['reports', 'Exam results'],
  ['homework', 'Homework diary'], ['settings', 'Settings'], ['announcements', 'Announcements'], ['users', 'User roles'], ['auditLog', 'Activity log'],
];
const RESTORE_OK = ['students', 'teachers', 'fees', 'timetable', 'attendance', 'staffAttendance', 'reports', 'homework', 'settings', 'users'];
const nameOf = (c) => (SETS.find(([k]) => k === c) || [c, c])[1];

// Firestore timestamps become { __ts: "ISO date" } in the file, and back again on restore
const toJson = (v) => {
  if (v && typeof v.toDate === 'function') return { __ts: v.toDate().toISOString() };
  if (Array.isArray(v)) return v.map(toJson);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toJson(x)]));
  return v;
};
const fromJson = (v) => {
  if (Array.isArray(v)) return v.map(fromJson);
  if (v && typeof v === 'object') {
    if (typeof v.__ts === 'string' && Object.keys(v).length === 1) return Timestamp.fromDate(new Date(v.__ts));
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fromJson(x)]));
  }
  return v;
};
const when = (t) => (t?.toDate ? t.toDate().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'just now');

/* ---------------- Activity log: every delete, with one-click restore ---------------- */
function ActivityLog({ user }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => onSnapshot(
    query(collection(db, 'auditLog'), orderBy('at', 'desc'), limit(100)),
    (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (e) => { setErr(e.message); setRows([]); }
  ), []);

  const restore = async (e) => {
    const items = e.items || [];
    if (!window.confirm(`Put back ${items.length} ${items.length === 1 ? 'record' : 'records'}?\n\nAnything that has been re-created since is left as it is.`)) return;
    setBusy(e.id);
    setErr(null);
    setMsg('');
    try {
      let back = 0;
      let kept = 0;
      for (let i = 0; i < items.length; i += 200) {
        const part = items.slice(i, i + 200);
        const there = await Promise.all(part.map((it) => getDoc(doc(db, e.collection, it.id))));
        const b = writeBatch(db);
        part.forEach((it, k) => { if (there[k].exists()) kept += 1; else { b.set(doc(db, e.collection, it.id), it.data); back += 1; } });
        await b.commit();
      }
      await updateDoc(doc(db, 'auditLog', e.id), { restoredAt: serverTimestamp(), restoredBy: user.uid });
      setMsg(`Restored ${back} ${back === 1 ? 'record' : 'records'}${kept ? `, ${kept} already existed` : ''}.`);
    } catch (x) { setErr(friendly(x)); }
    setBusy(null);
  };

  // Copies of deleted records hold personal details, so entries older than 90 days can be cleared for good
  const purge = async () => {
    setErr(null);
    setMsg('');
    try {
      const cutoff = Timestamp.fromDate(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000));
      const old = await getDocs(query(collection(db, 'auditLog'), where('at', '<', cutoff)));
      if (old.docs.length === 0) return setMsg('Nothing is older than 90 days.');
      if (!window.confirm(`Permanently delete ${old.docs.length} activity entries older than 90 days?\n\nThe records inside them can no longer be restored.`)) return;
      for (let i = 0; i < old.docs.length; i += 400) {
        const b = writeBatch(db);
        old.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
        await b.commit();
      }
      setMsg(`Cleared ${old.docs.length} old entries.`);
    } catch (x) { setErr(friendly(x)); }
  };

  return (
    <div>
      <Err msg={err} />
      {msg && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{msg}</div>}
      <div className="mb-3 flex justify-end"><button className={ghost} onClick={purge}><Trash2 size={14} /> Clear entries older than 90 days</button></div>
      <div className={card}>
        {!rows ? <Empty text="Loading…" /> : rows.length === 0 ? <Empty text="Nothing has been deleted yet." /> : (
          <ul className="divide-y divide-slate-100">
            {rows.map((e) => (
              <li key={e.id} className="px-5 py-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 gap-3">
                    <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600"><Trash2 size={15} /></div>
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800">{e.summary}</div>
                      <div className="mt-0.5 text-xs text-slate-400">{when(e.at)} · by {e.byName || 'unknown'} · {nameOf(e.collection)}</div>
                      {e.restoredAt && <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Restored {when(e.restoredAt)}</span>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {(e.count || 0) > 1 && (
                      <button className={ghost} onClick={() => setOpen(open === e.id ? null : e.id)} aria-label="Show records"><ChevronDown size={14} className={`transition ${open === e.id ? 'rotate-180' : ''}`} /></button>
                    )}
                    {e.restorable && !e.restoredAt && (
                      <button className={btn} disabled={busy === e.id} onClick={() => restore(e)}><RotateCcw size={14} /> {busy === e.id ? 'Restoring…' : 'Restore'}</button>
                    )}
                    {!e.restorable && <span className="text-xs text-slate-400">Cannot be restored here</span>}
                  </div>
                </div>
                {open === e.id && (
                  <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    {(e.items || []).slice(0, 100).map((it) => <li key={it.id}>{describe(e.collection, it.data)}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------------- Backup file: download everything, or put missing records back ---------------- */
function Backup({ user }) {
  const [picked, setPicked] = useState(SETS.map(([k]) => k).filter((k) => k !== 'auditLog'));
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(null);
  const [file, setFile] = useState(null);   // { name, data }
  const [plan, setPlan] = useState(null);   // { missing: { collection: [items] }, inFile, missingCount }

  const toggle = (k) => setPicked(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);

  const exportNow = async () => {
    setBusy(true);
    setErr(null);
    setMsg('');
    try {
      const out = { app: 'ffss-backup', version: 1, exportedAt: new Date().toISOString(), exportedBy: user.email || '', collections: {} };
      let total = 0;
      for (const name of picked) {
        setProgress(`Reading ${nameOf(name).toLowerCase()}…`);
        const snap = await getDocs(collection(db, name));
        out.collections[name] = snap.docs.map((d) => ({ id: d.id, data: toJson(d.data()) }));
        total += out.collections[name].length;
      }
      const stamp = new Date().toLocaleString('sv-SE').replace(' ', '-').replace(/:/g, '').slice(0, 15);
      const url = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `FFSS-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMsg(`Backup saved: ${total} records from ${picked.length} lists. Keep the file somewhere private, it contains personal details.`);
    } catch (x) { setErr(friendly(x)); }
    setProgress('');
    setBusy(false);
  };

  const onPick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = ''; // so choosing the same file again still counts as a change
    setPlan(null);
    setFile(null);
    setErr(null);
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'ffss-backup' || typeof data.collections !== 'object') throw new Error('This is not an FFSS backup file.');
      setFile({ name: f.name, data });
    } catch (x) { setErr(friendly(x)); }
  };

  const check = async () => {
    setBusy(true);
    setErr(null);
    setMsg('');
    try {
      const missing = {};
      let inFile = 0;
      let missingCount = 0;
      for (const col of RESTORE_OK) {
        const items = file.data.collections[col] || [];
        if (!items.length) continue;
        inFile += items.length;
        setProgress(`Comparing ${nameOf(col).toLowerCase()}…`);
        missing[col] = [];
        for (let i = 0; i < items.length; i += 50) {
          const part = items.slice(i, i + 50);
          const there = await Promise.all(part.map((it) => getDoc(doc(db, col, it.id))));
          part.forEach((it, k) => { if (!there[k].exists()) missing[col].push(it); });
        }
        missingCount += missing[col].length;
      }
      setPlan({ missing, inFile, missingCount });
    } catch (x) { setErr(friendly(x)); }
    setProgress('');
    setBusy(false);
  };

  const apply = async () => {
    if (!window.confirm(`Add ${plan.missingCount} missing records back to the database?\n\nExisting records are never changed or overwritten.`)) return;
    setBusy(true);
    setErr(null);
    try {
      for (const [col, items] of Object.entries(plan.missing)) {
        for (let i = 0; i < items.length; i += 200) {
          setProgress(`Restoring ${nameOf(col).toLowerCase()}…`);
          const b = writeBatch(db);
          items.slice(i, i + 200).forEach((it) => b.set(doc(db, col, it.id), fromJson(it.data)));
          await b.commit();
        }
      }
      setMsg(`Restored ${plan.missingCount} records.`);
      setPlan(null);
      setFile(null);
    } catch (x) { setErr(friendly(x)); }
    setProgress('');
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <Err msg={err} />
      {msg && <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{msg}</div>}
      {progress && <div className="rounded-xl bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700">{progress}</div>}

      <div className={`${card} p-5`}>
        <h3 className="font-semibold text-slate-900">Download a backup file</h3>
        <p className="mt-1 text-sm text-slate-500">Saves a copy of your data on this computer. It reads every record, so on the free plan avoid running it daily for large schools. The Google backup below is the better daily safety net.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SETS.map(([k, label]) => (
            <label key={k} className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700">
              <input type="checkbox" checked={picked.includes(k)} onChange={() => toggle(k)} /> {label}
            </label>
          ))}
        </div>
        <button className={`${btn} mt-4`} disabled={busy || picked.length === 0} onClick={exportNow}><Download size={16} /> Download backup</button>
      </div>

      <div className={`${card} p-5`}>
        <h3 className="font-semibold text-slate-900">Restore from a backup file</h3>
        <p className="mt-1 text-sm text-slate-500">Compares the file with the database and adds back only what is missing. Records that exist now are never changed, so this is safe to try.</p>
        <label className={`${inp} mt-4 flex cursor-pointer items-center gap-2 text-slate-600`}>
          <Upload size={16} /> {file ? file.name : 'Choose a backup file…'}
          <input type="file" accept=".json,application/json" className="hidden" onChange={onPick} />
        </label>
        {file && !plan && <button className={`${btn} mt-3`} disabled={busy} onClick={check}>Check what is missing</button>}
        {plan && (
          <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
            <div>The file has <b>{plan.inFile}</b> records. <b>{plan.missingCount}</b> are missing from the database.</div>
            {plan.missingCount > 0 && (
              <ul className="mt-2 text-xs text-slate-500">
                {Object.entries(plan.missing).filter(([, v]) => v.length).map(([k, v]) => <li key={k}>{nameOf(k)}: {v.length}</li>)}
              </ul>
            )}
            {plan.missingCount > 0
              ? <button className={`${btn} mt-3`} disabled={busy} onClick={apply}><RotateCcw size={14} /> Restore {plan.missingCount} missing records</button>
              : <div className="mt-2 font-medium text-emerald-600">Nothing is missing. The database already has everything in this file.</div>}
          </div>
        )}
      </div>

      <div className={`${card} p-5`}>
        <div className="flex items-center gap-2 font-semibold text-slate-900"><Server size={16} /> Daily backup by Google (recommended)</div>
        <p className="mt-1 text-sm text-slate-500">Google can back up the whole database every day and keep each copy for up to 14 weeks. It needs billing switched on for the project. In the Google Cloud console, open Firestore, then Databases, and use the Scheduled backups column for your database. Or run this in Cloud Shell:</p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=7d</pre>
        <p className="mt-2 text-xs text-slate-400">A Google backup is restored into a new database, so it protects against bigger accidents than the Activity log can undo.</p>
      </div>
    </div>
  );
}

export default function DataSafety() {
  const { user } = useAuth();
  const [view, setView] = useState('log');
  return (
    <div>
      <Head title="Data & Activity" sub="See everything that has been deleted and put it back, and keep safe copies of your school's data. Owner only.">
        <div className="inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
          {[['log', 'Activity log'], ['backup', 'Backup & restore']].map(([k, l]) => (
            <button key={k} onClick={() => setView(k)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${view === k ? 'bg-[#0b1f4d] text-white' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
          ))}
        </div>
      </Head>
      {view === 'log' ? <ActivityLog user={user} /> : <Backup user={user} />}
    </div>
  );
}
