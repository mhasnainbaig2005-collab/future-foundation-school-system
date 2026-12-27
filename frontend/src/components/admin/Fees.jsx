import { voucherNumbers } from '../../utils/feegen';
import { friendly } from '../../utils/errors';
import { useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import { Plus, Printer, Trash2, Check, Undo2 } from 'lucide-react';
import { useCollection, add, upd, del } from '../../services/db';
import { GRADES, inp, btn, ghost, card, money, Head, Err, Empty } from './ui';
import FeeReport from './FeeReport';
import { arrearsFor, printVoucher, printVouchers } from '../../utils/voucher';
import { useFeeSettings } from '../../services/feeSettings';
import { dueDateISO } from '../../utils/feegen';
import FeeSetup from './FeeSetup';
import FeeGenerate from './FeeGenerate';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// The printed voucher lives in utils/voucher.js. These re-exports keep older imports working.
export { arrearsFor, printVoucher, printVouchers };

function VouchersView({ s, f }) {
  const [form, setForm] = useState({ grade: '', studentId: '', month: MONTHS[new Date().getMonth()], amount: '', arrears: '' });
  const [filter, setFilter] = useState('all');
  const fs = useFeeSettings();
  const err = s.err || f.err;
  const unassigned = s.data.filter((x) => !x.grade).length;
  const classStudents = s.data
    .filter((x) => (form.grade === '__none' ? !x.grade : x.grade === form.grade))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const sum = (st) => f.data.filter((x) => (st === 'paid') === (x.status === 'paid')).reduce((a, x) => a + Number(x.amount || 0), 0);
  const rows = [...f.data]
    .filter((x) => filter === 'all' || (filter === 'paid') === (x.status === 'paid'))
    .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));

  const submit = async (e) => {
    e.preventDefault();
    const st = s.data.find((x) => x.id === form.studentId);
    if (!st || !form.amount) return;
    try {
      await add('fees', {
        studentId: st.id, studentName: st.name, grade: st.grade || '', rollNo: st.rollNo || '', guardian: st.guardian || '',
        parentUids: st.parentUids || [],
        month: form.month, year: new Date().getFullYear(), amount: Number(form.amount),
        items: [{ label: 'Monthly Fee', amount: Number(form.amount) }], lateFee: fs.lateFee || 0,
        dueDate: dueDateISO(new Date().getFullYear(), MONTHS.indexOf(form.month), fs.dueDay),
        prevArrears: Number(form.arrears) || 0,
        status: 'pending', voucherNo: voucherNumbers(f.data.map((v) => v.voucherNo), new Date().getFullYear(), MONTHS.indexOf(form.month), 1)[0],
      });
      setForm({ ...form, studentId: '', amount: '', arrears: '' });
    } catch (x) { alert(friendly(x)); }
  };
  const fail = (x) => alert(friendly(x));

  return (
    <div>
      <Head title="Fee Vouchers" sub="Generate vouchers, track payments and print copies for parents.">
        <div className="flex gap-3 text-sm">
          <span className="rounded-xl bg-emerald-50 px-4 py-2 font-semibold text-emerald-700">Collected {money(sum('paid'))}</span>
          <span className="rounded-xl bg-amber-50 px-4 py-2 font-semibold text-amber-700">Pending {money(sum('pending'))}</span>
        </div>
      </Head>
      <Err msg={err} />

      <form onSubmit={submit} className={`${card} mb-6 grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3`}>
        <select className={inp} value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value, studentId: '' })}>
          <option value="">1. Select class</option>
          {GRADES.map((g) => <option key={g} value={g}>{g} ({s.data.filter((x) => x.grade === g).length})</option>)}
          {unassigned > 0 && <option value="__none">No class assigned ({unassigned})</option>}
        </select>
        <select className={inp} value={form.studentId} disabled={!form.grade} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
          <option value="">{!form.grade ? '2. Select class first' : classStudents.length === 0 ? 'No students in this class' : '2. Select student'}</option>
          {classStudents.map((x) => <option key={x.id} value={x.id}>{x.name}{x.rollNo ? ` · #${x.rollNo}` : ''}</option>)}
        </select>
        <select className={inp} value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })}>
          {MONTHS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <input className={inp} type="number" min="0" placeholder="Monthly fee (Rs)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        <input className={inp} type="number" min="0" placeholder="Previous arrears (Rs, optional)" value={form.arrears} onChange={(e) => setForm({ ...form, arrears: e.target.value })} />
        <button className={btn}><Plus size={16} /> Create voucher</button>
        {s.data.length === 0 && <p className="text-xs text-amber-600 sm:col-span-2 lg:col-span-3">Add students first (Staff & Students) so you can pick them here.</p>}
      </form>

      <div className={card}>
        <div className="flex gap-2 border-b border-slate-100 p-4">
          {['all', 'pending', 'paid'].map((k) => (
            <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${filter === k ? 'bg-[#0b1f4d] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{k}</button>
          ))}
        </div>
        {rows.length === 0 ? <Empty text="No vouchers yet" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>{['Voucher', 'Student', 'Class', 'Month', 'Amount', 'Status', ''].map((h) => <th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((x) => (
                  <tr key={x.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{x.voucherNo}</td>
                    <td className="px-5 py-3 font-medium text-slate-800">{x.studentName}</td>
                    <td className="px-5 py-3 text-slate-600">{x.grade || '—'}</td>
                    <td className="px-5 py-3 text-slate-600">{x.month} {x.year}</td>
                    <td className="px-5 py-3 font-semibold text-slate-800">{money(x.amount)}</td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${x.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{x.status}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <button className={ghost} title={x.status === 'paid' ? 'Mark pending' : 'Mark paid'} onClick={() => upd('fees', x.id, x.status === 'paid' ? { status: 'pending', paidAt: null } : { status: 'paid', paidAt: serverTimestamp() }).catch(fail)}>
                        {x.status === 'paid' ? <Undo2 size={14} /> : <Check size={14} />}
                      </button>
                      <button className={ghost} title="Print" onClick={() => printVoucher(x, f.data, s.data.find((st) => st.id === x.studentId))}><Printer size={14} /></button>
                      <button className={`${ghost} hover:!bg-red-50 hover:!text-red-600`} title="Delete" onClick={() => window.confirm('Delete this voucher?') && del('fees', x.id).catch(fail)}><Trash2 size={14} /></button>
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

export default function Fees() {
  const s = useCollection('students');
  const f = useCollection('fees');
  const [view, setView] = useState(() => {
    try { const v = sessionStorage.getItem('ffss_fees_view'); if (v) { sessionStorage.removeItem('ffss_fees_view'); return v; } } catch { /* start on the list */ }
    return 'vouchers';
  });

  return (
    <div>
      <div className="mb-5 inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
        {[['vouchers', 'Vouchers'], ['generate', 'Generate'], ['structure', 'Fee structure'], ['report', 'Monthly Report']].map(([k, l]) => (
          <button key={k} onClick={() => setView(k)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${view === k ? 'bg-[#0b1f4d] text-white' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
        ))}
      </div>
      {view === 'report' ? <><Err msg={s.err || f.err} /><FeeReport fees={f.data} students={s.data} /></>
        : view === 'generate' ? <><Err msg={s.err || f.err} /><FeeGenerate students={s.data} fees={f.data} /></>
        : view === 'structure' ? <><Err msg={s.err} /><FeeSetup students={s.data} /></>
        : <VouchersView s={s} f={f} />}
    </div>
  );
}
