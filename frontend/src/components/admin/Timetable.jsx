import { friendly } from '../../utils/errors';
import { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { db } from '../../services/firebase';
import { useCollection } from '../../services/db';
import { GRADES, inp, card, Head, Err } from './ui';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];
const SECTIONS = ['A', 'B', 'C'];

export default function Timetable() {
  const tt = useCollection('timetable');
  const tc = useCollection('teachers');
  const [grade, setGrade] = useState(GRADES[2]);
  const [sec, setSec] = useState('A');
  const id = `${grade}-${sec}`;
  const cells = tt.data.find((t) => t.id === id)?.cells || {};

  // A teacher is double-booked if another class has them in the same day/period
  const clash = (k, teacher) => !!teacher && tt.data.some((t) => t.id !== id && t.cells?.[k]?.teacher === teacher);
  const clashes = Object.keys(cells).filter((k) => clash(k, cells[k].teacher)).length;

  const save = (k, patch) =>
    setDoc(doc(db, 'timetable', id), { grade, section: sec, cells: { [k]: { ...cells[k], ...patch } } }, { merge: true })
      .catch((x) => alert(friendly(x)));

  return (
    <div>
      <Head title="7-Period Timetable" sub="Pick a class, assign subjects and teachers. Double-bookings across classes are flagged in red.">
        <div className="flex gap-2">
          <select className={`${inp} !w-auto`} value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select>
          <select className={`${inp} !w-auto`} value={sec} onChange={(e) => setSec(e.target.value)}>{SECTIONS.map((x) => <option key={x} value={x}>Section {x}</option>)}</select>
        </div>
      </Head>
      <Err msg={tt.err || tc.err} />

      <div className={`mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${clashes ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
        {clashes ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
        {clashes ? `${clashes} teacher conflict${clashes > 1 ? 's' : ''} in ${id}` : `No conflicts in ${id}`}
      </div>
      {tc.data.length === 0 && <p className="mb-4 text-sm text-amber-600">Add staff first (Staff & Students) to fill the teacher dropdowns.</p>}

      <div className={`${card} overflow-x-auto`}>
        <table className="min-w-[960px] w-full border-collapse text-sm">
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
                {DAYS.map((d) => {
                  const k = `${d}-${p}`;
                  const c = cells[k] || {};
                  const bad = clash(k, c.teacher);
                  return (
                    <td key={k} className="p-2 align-top">
                      <div className={`space-y-1.5 rounded-xl border p-2 ${bad ? 'border-red-300 bg-red-50' : 'border-slate-100 bg-slate-50/50'}`}>
                        <input
                          key={id + k + (c.subject || '')}
                          defaultValue={c.subject || ''}
                          placeholder="Subject"
                          onBlur={(e) => e.target.value.trim() !== (c.subject || '') && save(k, { subject: e.target.value.trim() })}
                          className="w-full rounded-md bg-transparent px-1 text-sm font-medium text-slate-800 outline-none placeholder:text-slate-300 focus:bg-white"
                        />
                        <select value={c.teacher || ''} onChange={(e) => save(k, { teacher: e.target.value })}
                          className={`w-full rounded-md bg-transparent px-0.5 text-xs outline-none ${bad ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
                          <option value="">Teacher</option>
                          {tc.data.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
                        </select>
                        {bad && <div className="text-[10px] font-semibold text-red-600">Already teaching another class</div>}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
