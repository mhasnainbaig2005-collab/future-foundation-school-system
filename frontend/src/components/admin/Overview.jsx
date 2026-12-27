import { useEffect, useRef, useState } from 'react';
import { GraduationCap, Users, Wallet, Clock, ArrowRight } from 'lucide-react';
import { useCollection } from '../../services/db';
import { card, money, Err, Empty } from './ui';
import VoucherReminder from './VoucherReminder';

// Counts up from the previous number to the new one (skipped for people who prefer reduced motion)
function useCountUp(target, ms = 800) {
  const [v, setV] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { shown.current = target; setV(target); return undefined; }
    const from = shown.current;
    const start = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / ms);
      const eased = 1 - (1 - p) ** 3;
      shown.current = Math.round(from + (target - from) * eased);
      setV(shown.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
const Num = ({ value, format = (n) => n }) => format(useCountUp(value));

export default function Overview({ go, user }) {
  const s = useCollection('students');
  const t = useCollection('teachers');
  const f = useCollection('fees');
  const err = s.err || t.err || f.err;

  const sum = (rows) => rows.reduce((a, x) => a + Number(x.amount || 0), 0);
  const paid = sum(f.data.filter((x) => x.status === 'paid'));
  const due = sum(f.data.filter((x) => x.status !== 'paid'));
  const rate = paid + due ? Math.round((paid / (paid + due)) * 100) : 0;

  const byGrade = Object.entries(
    s.data.reduce((a, x) => { const g = x.grade || 'Unassigned'; a[g] = (a[g] || 0) + 1; return a; }, {})
  );
  const max = Math.max(1, ...byGrade.map(([, n]) => n));
  const recent = [...f.data].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)).slice(0, 5);

  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const stats = [
    { label: 'Total students', value: s.data.length, icon: GraduationCap, tone: 'bg-blue-50 text-blue-700' },
    { label: 'Teaching staff', value: t.data.length, icon: Users, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Fees collected', value: paid, format: money, icon: Wallet, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Outstanding', value: due, format: money, icon: Clock, tone: 'bg-rose-50 text-rose-700' },
  ];
  const actions = [['Add student', 'people'], ['Create voucher', 'fees'], ['Edit timetable', 'timetable']];

  return (
    <div className="space-y-6">
      <Err msg={err} />
      <VoucherReminder students={s.data} fees={f.data} go={go} />

      <section className="anim-up relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1f4d] via-[#12306e] to-[#1d4ed8] p-8 text-white shadow-xl">
        <div className="anim-float absolute -right-10 -top-10 h-56 w-56 rounded-full bg-amber-400/20 blur-2xl" />
        <div className="anim-float absolute -bottom-16 right-32 h-48 w-48 rounded-full bg-sky-300/20 blur-2xl" style={{ animationDelay: '-4s' }} />
        <div className="relative">
          <p className="text-sm text-blue-100/80">{greet},</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{user?.name?.split(' ')[0] || 'Admin'}</h1>
          <p className="mt-2 max-w-xl text-sm text-blue-100/70">Here is how Future Foundation School System, Dhamial Campus is doing today.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {actions.map(([label, id]) => (
              <button key={id} onClick={() => go(id)} className="group inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-medium ring-1 ring-white/20 backdrop-blur transition hover:bg-white/20 active:scale-[0.98]">
                {label} <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, format, icon: Icon, tone }, i) => (
          <div key={label} style={{ '--i': i + 1 }} className={`${card} card-hover anim-up p-5`}>
            <div className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={20} /></div>
            <div className="mt-4 text-2xl font-bold tracking-tight text-slate-900"><Num value={value} format={format} /></div>
            <div className="text-sm text-slate-500">{label}</div>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div style={{ '--i': 5 }} className={`${card} anim-up p-6`}>
          <h3 className="font-semibold text-slate-900">Students by class</h3>
          {byGrade.length === 0 ? <Empty text="No students added yet" /> : (
            <div className="mt-4 space-y-3">
              {byGrade.map(([g, n], i) => (
                <div key={g}>
                  <div className="mb-1 flex justify-between text-xs text-slate-500"><span>{g}</span><span>{n}</span></div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="anim-bar h-2 rounded-full bg-gradient-to-r from-[#0b1f4d] to-sky-500" style={{ width: `${(n / max) * 100}%`, '--i': i }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ '--i': 6 }} className={`${card} anim-up p-6`}>
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">Recent vouchers</h3>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">{rate}% collected</span>
          </div>
          {recent.length === 0 ? <Empty text="No vouchers yet" /> : (
            <ul className="mt-4 divide-y divide-slate-100">
              {recent.map((x) => (
                <li key={x.id} className="-mx-2 flex items-center justify-between rounded-lg px-2 py-3 text-sm transition-colors hover:bg-slate-50">
                  <div><div className="font-medium text-slate-800">{x.studentName}</div><div className="text-xs text-slate-400">{x.month} · {x.voucherNo}</div></div>
                  <div className="text-right"><div className="font-semibold text-slate-800">{money(x.amount)}</div>
                    <div className={`text-xs font-medium ${x.status === 'paid' ? 'text-emerald-600' : 'text-amber-600'}`}>{x.status}</div></div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
