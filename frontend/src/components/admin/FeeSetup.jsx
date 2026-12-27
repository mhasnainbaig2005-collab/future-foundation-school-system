import { useEffect, useState } from 'react';
import { deleteField, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { Save, Plus, X } from 'lucide-react';
import { db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { useFeeSettings } from '../../services/feeSettings';
import { friendly } from '../../utils/errors';
import { itemsFor, totalOf } from '../../utils/feegen';
import { GRADES, inp, btn, ghost, card, money, Head, Err, Empty } from './ui';

const MAX_EXTRAS = 3; // a voucher has room for three lines of particulars

// Sets what each class pays every month: the monthly fee, any extra heads, the due day and the late fee,
// plus special fees and exemptions for individual students.
export default function FeeSetup({ students }) {
  const { user } = useAuth();
  const fs = useFeeSettings();
  const [fee, setFee] = useState({});          // grade -> monthly fee (text)
  const [extras, setExtras] = useState([]);    // [{ name, byGrade: { grade: text } }]
  const [due, setDue] = useState('10');
  const [late, setLate] = useState('');
  const [edits, setEdits] = useState({});      // student id -> { fee?, skip? } not saved yet
  const [grade, setGrade] = useState('all');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const key = JSON.stringify([fs.byGrade, fs.extras, fs.lateFee]);
  useEffect(() => {
    setFee(Object.fromEntries(GRADES.map((g) => [g, fs.byGrade[g] !== undefined ? String(fs.byGrade[g]) : ''])));
    setExtras(fs.extras.map((h) => ({ name: h.name, byGrade: Object.fromEntries(GRADES.map((g) => [g, h.byGrade && h.byGrade[g] ? String(h.byGrade[g]) : ''])) })));
    setLate(fs.lateFee ? String(fs.lateFee) : '');
    setDue(String(fs.dueDay));
  }, [key, fs.dueDay]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = students.reduce((a, s) => { a[s.grade] = (a[s.grade] || 0) + 1; return a; }, {});
  const positive = (m) => Object.fromEntries(GRADES.filter((g) => Number(m[g]) > 0).map((g) => [g, Number(m[g])]));
  // what the screen currently says, as the structure the rest of the app understands
  const draft = {
    byGrade: positive(fee),
    extras: extras.filter((h) => h.name.trim()).map((h) => ({ name: h.name.trim(), byGrade: positive(h.byGrade) })),
  };

  const setHead = (i, patch) => setExtras(extras.map((h, j) => (j === i ? { ...h, ...patch } : h)));

  const saveStructure = async () => {
    const day = Number(due);
    if (!(day >= 1 && day <= 28)) return setMsg({ ok: false, text: 'The due day must be between 1 and 28.' });
    setBusy(true);
    setMsg(null);
    try {
      await setDoc(doc(db, 'settings', 'fees'), {
        byGrade: draft.byGrade, extras: draft.extras, dueDay: day, lateFee: Number(late) > 0 ? Number(late) : 0,
        ...(fs.lastBatch ? { lastBatch: fs.lastBatch } : {}),
        updatedAt: serverTimestamp(), updatedBy: user.uid,
      });
      setMsg({ ok: true, text: 'Fee structure saved.' });
    } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy(false);
  };

  const list = students
    .filter((s) => (grade === 'all' || s.grade === grade) && (!q || String(s.name).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => String(a.grade).localeCompare(String(b.grade)) || String(a.name).localeCompare(String(b.name)));
  const val = (s) => ({ fee: s.monthlyFee === undefined || s.monthlyFee === null ? '' : String(s.monthlyFee), skip: !!s.feeSkip, ...(edits[s.id] || {}) });
  const edit = (s, p) => setEdits({ ...edits, [s.id]: { ...(edits[s.id] || {}), ...p } });
  const dirty = Object.keys(edits);

  const saveStudents = async () => {
    setBusy(true);
    setMsg(null);
    try {
      for (let i = 0; i < dirty.length; i += 400) {
        const b = writeBatch(db);
        dirty.slice(i, i + 400).forEach((id) => {
          const e = edits[id];
          const patch = {};
          if ('fee' in e) patch.monthlyFee = e.fee === '' || !Number.isFinite(Number(e.fee)) ? deleteField() : Number(e.fee);
          if ('skip' in e) patch.feeSkip = e.skip ? true : deleteField();
          b.update(doc(db, 'students', id), patch);
        });
        await b.commit();
      }
      setEdits({});
      setMsg({ ok: true, text: `Saved ${dirty.length} student${dirty.length === 1 ? '' : 's'}.` });
    } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy(false);
  };

  return (
    <div>
      <Head title="Fee structure" sub="Set what each class pays every month. Vouchers are then generated from this, so nobody types fees in one by one." />
      {msg && <div className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
      <Err msg={null} />

      <div className={`${card} mb-6 p-5`}>
        <h3 className="font-semibold text-slate-900">Monthly fee by class</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {GRADES.map((g) => (
            <label key={g} className="block text-xs font-semibold text-slate-500">
              {g} <span className="font-normal text-slate-400">({counts[g] || 0} students)</span>
              <input type="number" min="0" className={`${inp} mt-1 font-normal`} placeholder="Rs per month" value={fee[g] ?? ''} onChange={(e) => setFee({ ...fee, [g]: e.target.value })} />
            </label>
          ))}
        </div>
      </div>

      <div className={`${card} mb-6 p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold text-slate-900">Other charges</h3>
            <p className="text-xs text-slate-500">Extra lines on every voucher, such as Academy Fee or Paper Money. Leave a class empty if it does not pay that charge.</p>
          </div>
          {extras.length < MAX_EXTRAS && <button className={ghost} onClick={() => setExtras([...extras, { name: '', byGrade: Object.fromEntries(GRADES.map((g) => [g, ''])) }])}><Plus size={14} /> Add a charge</button>}
        </div>
        {extras.length === 0 && <p className="mt-3 text-sm text-slate-400">No other charges. Vouchers show the monthly fee only.</p>}
        {extras.map((h, i) => (
          <div key={i} className="mt-4 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <input className={`${inp} !w-64 font-semibold`} placeholder="Name, for example Academy Fee" value={h.name} maxLength={30} onChange={(e) => setHead(i, { name: e.target.value })} />
              <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} onClick={() => setExtras(extras.filter((_, j) => j !== i))} aria-label="Remove this charge"><X size={14} /> Remove</button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {GRADES.map((g) => (
                <label key={g} className="block text-[11px] font-semibold text-slate-500">{g}
                  <input type="number" min="0" className={`${inp} mt-1 font-normal`} placeholder="Rs" value={h.byGrade[g] ?? ''} onChange={(e) => setHead(i, { byGrade: { ...h.byGrade, [g]: e.target.value } })} />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className={`${card} mb-6 p-5`}>
        <h3 className="font-semibold text-slate-900">Due date and late fee</h3>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="block text-xs font-semibold text-slate-500">Fee due on day of the month
            <input type="number" min="1" max="28" className={`${inp} mt-1 !w-28 font-normal`} value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          <label className="block text-xs font-semibold text-slate-500">Late fee after the due day (Rs, optional)
            <input type="number" min="0" className={`${inp} mt-1 !w-40 font-normal`} placeholder="for example 150" value={late} onChange={(e) => setLate(e.target.value)} />
          </label>
          <button className={btn} disabled={busy} onClick={saveStructure}><Save size={16} /> Save fee structure</button>
        </div>
        <p className="mt-3 text-xs text-slate-400">With a late fee set, every voucher shows a "Payable after the {Number(due) || 10}th" line with the late fee added, and a note about it.</p>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div>
            <h3 className="font-semibold text-slate-900">Special fees and exemptions</h3>
            <p className="text-xs text-slate-500">A special fee replaces the monthly fee for that student (other charges still apply). Leave it empty to use the class fee. Tick "Skip billing" for students who have left or study free.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select className={`${inp} !w-auto`} value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="all">All classes</option>
              {GRADES.map((g) => <option key={g}>{g}</option>)}
            </select>
            <input className={`${inp} !w-44`} placeholder="Search name…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className={btn} disabled={busy || dirty.length === 0} onClick={saveStudents}><Save size={16} /> Save{dirty.length ? ` (${dirty.length})` : ''}</button>
          </div>
        </div>
        {list.length === 0 ? <Empty text="No students to show" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3 font-semibold">Student</th><th className="px-5 py-3 font-semibold">Class</th><th className="px-5 py-3 font-semibold">Pays</th><th className="px-5 py-3 font-semibold">Special fee</th><th className="px-5 py-3 font-semibold">Skip billing</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((s) => {
                  const v = val(s);
                  const items = itemsFor({ ...s, monthlyFee: v.fee === '' ? undefined : v.fee }, draft);
                  return (
                    <tr key={s.id}>
                      <td className="px-5 py-3 font-medium text-slate-800">{s.name}</td>
                      <td className="px-5 py-3 text-slate-600">{s.grade || '—'}</td>
                      <td className="px-5 py-3 text-slate-600">{v.skip ? 'Not billed' : items === null ? <span className="text-amber-600">No fee set</span> : money(totalOf(items))}</td>
                      <td className="px-5 py-3"><input type="number" min="0" className={`${inp} !w-32`} placeholder="Class fee" value={v.fee} onChange={(e) => edit(s, { fee: e.target.value })} /></td>
                      <td className="px-5 py-3"><input type="checkbox" checked={v.skip} onChange={(e) => edit(s, { skip: e.target.checked })} aria-label={`Skip billing for ${s.name}`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
