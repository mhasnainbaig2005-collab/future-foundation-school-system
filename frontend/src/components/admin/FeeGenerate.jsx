import { friendly } from '../../utils/errors';
import { useState } from 'react';
import { deleteField, doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { Zap, Printer, Undo2 } from 'lucide-react';
import { db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { deleteLogged } from '../../services/db';
import { useFeeSettings } from '../../services/feeSettings';
import { MONTHS, defaultTarget, dueDateISO, plan, voucherDocId, voucherNumbers } from '../../utils/feegen';
import { printVouchers } from './Fees';
import { GRADES, inp, btn, ghost, card, money, Head } from './ui';

// One click to create a month's vouchers for every student, from the fee structure
export default function FeeGenerate({ students, fees }) {
  const { user } = useAuth();
  const fs = useFeeSettings();
  const t0 = defaultTarget();
  const [monthIdx, setMonthIdx] = useState(t0.monthIdx);
  const [year, setYear] = useState(t0.year);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const monthName = MONTHS[monthIdx];
  const p = plan(students, fees, fs, monthIdx, year);
  const byId = Object.fromEntries(students.map((s) => [s.id, s]));
  const issued = fees.filter((f) => f.month === monthName && Number(f.year) === Number(year));
  const lb = fs.lastBatch && fs.lastBatch.month === monthName && Number(fs.lastBatch.year) === Number(year) ? fs.lastBatch : null;
  const undoable = lb ? fees.filter((f) => f.batch === lb.id && f.status !== 'paid') : [];
  const issuedBy = (g) => issued.filter((f) => (f.grade || '') === g);
  const classes = GRADES.filter((g) => p.byClass[g] || issuedBy(g).length).concat(p.byClass[''] || issuedBy('').length ? [''] : []);

  const generate = async () => {
    if (p.toCreate.length === 0) return;
    if (!window.confirm(`Generate ${p.toCreate.length} vouchers for ${monthName} ${year}?\n\nExpected total: ${money(p.total)}.\nStudents who already have a voucher for this month are not billed twice.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const batchId = `gen-${Date.now()}`;
      const nums = voucherNumbers(fees.map((f) => f.voucherNo), year, monthIdx, p.toCreate.length);
      const due = dueDateISO(year, monthIdx, fs.dueDay);
      for (let i = 0; i < p.toCreate.length; i += 400) {
        const b = writeBatch(db);
        p.toCreate.slice(i, i + 400).forEach(({ student: s, items, amount }, k) => {
          b.set(doc(db, 'fees', voucherDocId(s.id, year, monthIdx)), {
            studentId: s.id, studentName: s.name || '', grade: s.grade || '', rollNo: s.rollNo || '', guardian: s.guardian || '',
            parentUids: s.parentUids || [], month: monthName, year, items, amount, lateFee: fs.lateFee || 0, prevArrears: 0, status: 'pending',
            voucherNo: nums[i + k], dueDate: due, source: 'auto', batch: batchId, createdAt: serverTimestamp(),
          });
        });
        await b.commit();
      }
      await updateDoc(doc(db, 'settings', 'fees'), { lastBatch: { id: batchId, month: monthName, year, count: p.toCreate.length, at: Date.now(), by: user.uid } });
      setMsg({ ok: true, text: `Generated ${p.toCreate.length} vouchers for ${monthName} ${year}. Parents can see them in their portal now.` });
    } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy(false);
  };

  const undo = async () => {
    if (!window.confirm(`Delete the ${undoable.length} unpaid vouchers from the last generation (${monthName} ${year})?\n\nVouchers already marked paid are kept. You can bring these back from Data & Activity.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      // paid vouchers are never removed, judged from the database itself and not from what is on screen
      const removed = await deleteLogged('fees', undoable.map((f) => f.id), `${monthName} ${year} generation`, { only: (d) => d.status !== 'paid' });
      await updateDoc(doc(db, 'settings', 'fees'), { lastBatch: deleteField() });
      setMsg({ ok: true, text: `Removed ${removed} vouchers.` });
    } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy(false);
  };

  const years = [new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1];
  const stat = (label, value, tone) => (
    <div className={`${card} p-4`}><div className={`inline-block rounded-lg px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</div><div className="mt-2 text-2xl font-bold text-slate-900">{value}</div></div>
  );

  return (
    <div>
      <Head title="Generate monthly vouchers" sub="Creates a voucher for every student from the fee structure. Anyone who already has one for the month is left alone.">
        <div className="flex flex-wrap gap-2">
          <select className={`${inp} !w-auto`} value={monthIdx} onChange={(e) => setMonthIdx(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
          <select className={`${inp} !w-auto`} value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y}>{y}</option>)}</select>
        </div>
      </Head>

      {msg && <div className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
      {fs.loaded && !fs.hasStructure && (
        <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">Set the monthly fee for each class first, in the Fee structure tab.</div>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stat('To generate', p.toCreate.length, 'bg-blue-50 text-blue-700')}
        {stat('Expected', money(p.total), 'bg-emerald-50 text-emerald-700')}
        {stat('Already issued', p.already.length, 'bg-slate-100 text-slate-600')}
        {stat('Not billed', p.skipped.length, 'bg-slate-100 text-slate-600')}
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="text-sm font-semibold text-slate-700">{monthName} {year} · due on day {fs.dueDay}</div>
          <div className="flex flex-wrap gap-2">
            {undoable.length > 0 && <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} disabled={busy} onClick={undo}><Undo2 size={14} /> Undo last generation ({undoable.length})</button>}
            {issued.length > 0 && <button className={ghost} onClick={() => printVouchers(issued, fees, byId)}><Printer size={14} /> Print all ({issued.length})</button>}
            <button className={btn} disabled={busy || p.toCreate.length === 0 || !fs.hasStructure} onClick={generate}><Zap size={16} /> {busy ? 'Working…' : `Generate ${p.toCreate.length} vouchers`}</button>
          </div>
        </div>
        {classes.length === 0 ? <div className="py-10 text-center text-sm text-slate-400">Nothing to generate for {monthName} {year}.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3 font-semibold">Class</th><th className="px-5 py-3 font-semibold">New vouchers</th><th className="px-5 py-3 font-semibold">Amount</th><th className="px-5 py-3 font-semibold">Already issued</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classes.map((g) => (
                  <tr key={g || 'none'}>
                    <td className="px-5 py-3 font-medium text-slate-800">{g || 'No class'}</td>
                    <td className="px-5 py-3 text-slate-600">{(p.byClass[g] || {}).count || 0}</td>
                    <td className="px-5 py-3 font-semibold text-slate-800">{money((p.byClass[g] || {}).total || 0)}</td>
                    <td className="px-5 py-3 text-slate-600">{issuedBy(g).length}</td>
                    <td className="px-5 py-3 text-right">{issuedBy(g).length > 0 && <button className={ghost} onClick={() => printVouchers(issuedBy(g), fees, byId)}><Printer size={14} /> Print class</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {p.noFee.length > 0 && (
        <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-700">
          <div className="font-semibold">{p.noFee.length} student{p.noFee.length === 1 ? '' : 's'} can't be billed yet: no class, or no fee set for their class.</div>
          <div className="mt-1 text-xs">{p.noFee.slice(0, 12).map((s) => `${s.name}${s.grade ? ` (${s.grade})` : ' (no class)'}`).join(' · ')}{p.noFee.length > 12 ? ` · and ${p.noFee.length - 12} more` : ''}</div>
        </div>
      )}
    </div>
  );
}
