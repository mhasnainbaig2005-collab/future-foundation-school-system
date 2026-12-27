import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Wallet, CalendarCheck, Award, LayoutDashboard, BookOpen, ChevronLeft, ChevronRight, Printer, FileText } from 'lucide-react';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import ProfileMenu from '../components/ProfileMenu';
import AnnouncementBanner from '../components/AnnouncementBanner';
import NotificationBell from '../components/NotificationBell';
import { isoDate, nextSchoolDay, prevSchoolDay, isSunday, relDay, fmtDay } from '../utils/dates';
import { schedulePrint } from '../utils/printWindow';
import '../styles/motion.css';
import { printVoucher, arrearsFor } from '../components/admin/Fees';
import { card, money, Empty, Err } from '../components/admin/ui';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'datesheet', label: 'Date Sheet', icon: FileText }, // NEW TAB
  { id: 'homework', label: 'Homework', icon: BookOpen },
  { id: 'fees', label: 'Fees', icon: Wallet },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'results', label: 'Results', icon: Award },
];
const STATUS = {
  present: { label: 'Present', cell: 'bg-emerald-700 text-white', chip: 'bg-emerald-50 text-emerald-700' },
  absent: { label: 'Absent', cell: 'bg-red-600 text-white', chip: 'bg-red-50 text-red-700' },
  late: { label: 'Late', cell: 'bg-amber-700 text-white', chip: 'bg-amber-50 text-amber-700' },
  leave: { label: 'Leave', cell: 'bg-sky-700 text-white', chip: 'bg-sky-50 text-sky-700' },
};

const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''));
const periodOf = (v) => Number(v.year) * 12 + MONTHS.indexOf(v.month);
const fmtDate = (d) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const ymOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// Live list of the documents linked to this parent
function useMine(name, uid) {
  const [state, setState] = useState({ data: null, err: null });
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(
      query(collection(db, name), where('parentUids', 'array-contains', uid)),
      (s) => setState({ data: s.docs.map((d) => ({ id: d.id, ...d.data() })), err: null }),
      (e) => setState({ data: [], err: e.message })
    );
  }, [name, uid]);
  return state;
}

function groupExams(rows) {
  const g = {};
  rows.filter((r) => r.type === 'exam').forEach((r) => {
    const k = `${r.exam}||${r.examDate || ''}`;
    if (!g[k]) g[k] = { key: k, exam: r.exam, date: r.examDate || '', items: [] };
    g[k].items.push(r);
  });
  return Object.values(g)
    .sort((a, b) => b.date.localeCompare(a.date) || a.exam.localeCompare(b.exam))
    .map((x) => {
      const got = x.items.reduce((t, r) => t + Number(r.marks || 0), 0);
      const max = x.items.reduce((t, r) => t + Number(r.total || 0), 0);
      return { ...x, items: [...x.items].sort((a, b) => a.subject.localeCompare(b.subject)), got, max, pct: max ? Math.round((got / max) * 1000) / 10 : null };
    });
}

const Stat = ({ icon: Icon, label, value, sub, tone, onClick }) => (
  <button onClick={onClick} className={`${card} card-hover p-5 text-left`}>
    <div className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={20} /></div>
    <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{value}</div>
    <div className="text-sm font-medium text-slate-600">{label}</div>
    {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
  </button>
);

function Overview({ fees, att, reps, hw, go }) {
  const pending = fees.filter((f) => f.status !== 'paid').sort((a, b) => periodOf(b) - periodOf(a));
  const due = pending.length ? arrearsFor(pending[0], fees).total : 0;

  const thisMonth = att.filter((r) => String(r.date).startsWith(ymOf(new Date())));
  const good = thisMonth.filter((r) => r.status === 'present' || r.status === 'late').length;
  const pct = thisMonth.length ? Math.round((good / thisMonth.length) * 100) : null;

  const exam = groupExams(reps)[0];
  const recent = [...att].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 7);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={BookOpen} label="Homework due" value={hw.today.length + hw.next.length} tone={hw.today.length + hw.next.length > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}
          sub={hw.today.length + hw.next.length > 0 ? [...hw.today.map((d) => `${d.subject} (today)`), ...hw.next.map((d) => `${d.subject} (${relDay(hw.nextDate, hw.today0)})`)].join(', ') : 'Nothing due soon'} onClick={() => go('homework')} />
        <Stat icon={Wallet} label="Fees due now" value={money(due)} tone={due > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}
          sub={due > 0 ? `${pending.length} unpaid voucher${pending.length === 1 ? '' : 's'}` : 'All paid up'} onClick={() => go('fees')} />
        <Stat icon={CalendarCheck} label="Attendance this month" value={pct === null ? '—' : `${pct}%`} tone="bg-blue-50 text-blue-700"
          sub={pct === null ? 'Nothing recorded yet' : `${thisMonth.length} day${thisMonth.length === 1 ? '' : 's'} recorded`} onClick={() => go('attendance')} />
        <Stat icon={Award} label="Latest result" value={exam && exam.pct !== null ? `${exam.pct}%` : '—'} tone="bg-violet-50 text-violet-700"
          sub={exam ? exam.exam : 'No results published yet'} onClick={() => go('results')} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className={`${card} p-5`}>
          <h3 className="font-semibold text-slate-900">Recent attendance</h3>
          {recent.length === 0 ? <Empty text="No attendance recorded yet" /> : (
            <ul className="mt-3 divide-y divide-slate-100">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-600">{fmtDate(new Date(`${r.date}T00:00:00`))}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${(STATUS[r.status] || STATUS.present).chip}`}>{(STATUS[r.status] || STATUS.present).label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={`${card} p-5`}>
          <h3 className="font-semibold text-slate-900">Unpaid vouchers</h3>
          {pending.length === 0 ? <Empty text="Nothing due. Thank you!" /> : (
            <ul className="mt-3 divide-y divide-slate-100">
              {pending.slice(0, 4).map((f) => (
                <li key={f.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-700">{f.month} {f.year}</span>
                  <span className="font-semibold text-slate-900">{money(f.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function FeesView({ kid, fees }) {
  const pending = fees.filter((f) => f.status !== 'paid').sort((a, b) => periodOf(b) - periodOf(a));
  const due = pending.length ? arrearsFor(pending[0], fees).total : 0;
  const year = new Date().getFullYear();
  const paidThisYear = fees.filter((f) => f.status === 'paid' && Number(f.year) === year).reduce((t, f) => t + Number(f.amount || 0), 0);
  const rows = [...fees].sort((a, b) => periodOf(b) - periodOf(a));

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={`${card} p-5`}>
          <div className="text-sm text-slate-500">Total due now</div>
          <div className={`mt-1 text-3xl font-bold ${due > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>{money(due)}</div>
          <div className="mt-1 text-xs text-slate-400">{due > 0 ? 'Includes any earlier unpaid months' : 'No fees outstanding'}</div>
        </div>
        <div className={`${card} p-5`}>
          <div className="text-sm text-slate-500">Paid in {year}</div>
          <div className="mt-1 text-3xl font-bold text-slate-900">{money(paidThisYear)}</div>
        </div>
      </div>

      <div className={card}>
        {rows.length === 0 ? <Empty text="No fee vouchers yet" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>{['Month', 'Voucher', 'Amount', 'Status', 'Paid on', ''].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3 font-medium text-slate-800">{f.month} {f.year}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{f.voucherNo}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{money(f.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${f.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{f.status === 'paid' ? 'Paid' : 'Pending'}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{f.paidAt?.toDate ? fmtDate(f.paidAt.toDate()) : '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => printVoucher(f, fees, kid)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100">
                        <Printer size={14} /> Print
                      </button>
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

function AttendanceView({ rows }) {
  const now = new Date();
  const [y, setY] = useState(now.getFullYear());
  const [m, setM] = useState(now.getMonth());
  const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
  const byDay = {};
  rows.filter((r) => String(r.date).startsWith(ym)).forEach((r) => { byDay[Number(String(r.date).slice(8, 10))] = r.status; });
  const count = (k) => Object.values(byDay).filter((s) => s === k).length;
  const recorded = Object.keys(byDay).length;
  const pct = recorded ? Math.round(((count('present') + count('late')) / recorded) * 100) : null;

  const offset = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
  const days = new Date(y, m + 1, 0).getDate();
  const atCurrent = y === now.getFullYear() && m === now.getMonth();
  const step = (d) => { const t = new Date(y, m + d, 1); setY(t.getFullYear()); setM(t.getMonth()); };

  return (
    <div className="space-y-5">
      <div className={`${card} p-5`}>
        <div className="flex items-center justify-between">
          <button onClick={() => step(-1)} aria-label="Previous month" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><ChevronLeft size={18} /></button>
          <div className="font-semibold text-slate-900">{MONTHS[m]} {y}</div>
          <button onClick={() => step(1)} disabled={atCurrent} aria-label="Next month" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><ChevronRight size={18} /></button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-xs">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="py-1 font-semibold text-slate-400">{d}</div>)}
          {Array.from({ length: offset }, (_, i) => <div key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = i + 1;
            const st = STATUS[byDay[d]];
            const sunday = new Date(y, m, d).getDay() === 0;
            return (
              <div key={d} title={st ? st.label : ''}
                className={`grid aspect-square place-items-center rounded-lg text-sm font-medium ${st ? st.cell : sunday ? 'bg-slate-100 text-slate-400' : 'bg-slate-50 text-slate-600'}`}>{d}</div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          {Object.entries(STATUS).map(([k, v]) => <span key={k} className={`rounded-full px-3 py-1 ${v.chip}`}>{v.label}: {count(k)}</span>)}
          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">Attendance: {pct === null ? '—' : `${pct}%`}</span>
        </div>
        <p className="mt-2 text-xs text-slate-400">Attendance % = (Present + Late) ÷ days recorded. Grey days have no record.</p>
      </div>
    </div>
  );
}

function ResultsView({ rows }) {
  const groups = groupExams(rows);
  if (groups.length === 0) return <div className={card}><Empty text="No results have been published yet." /></div>;
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g.key} className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
            <div>
              <div className="font-semibold text-slate-900">{g.exam}</div>
              {g.date && <div className="text-xs text-slate-400">{fmtDate(new Date(`${g.date}T00:00:00`))}</div>}
            </div>
            {g.pct !== null && <span className={`rounded-full px-3 py-1 text-sm font-semibold ${g.pct >= 50 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{g.got} / {g.max} · {g.pct}%</span>}
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3 font-semibold">Subject</th><th className="px-4 py-3 font-semibold">Marks</th><th className="px-4 py-3 font-semibold">%</th><th className="px-4 py-3 font-semibold">Grade</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {g.items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium text-slate-800">{r.subject}</td>
                  <td className="px-4 py-3 text-slate-700">{r.marks} / {r.total}</td>
                  <td className="px-4 py-3 text-slate-600">{r.percentage}%</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{r.letter}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

// NEW COMPONENT: Date Sheet View
function DateSheetView({ grade }) {
  const [schedules, setSchedules] = useState(null);

  useEffect(() => {
    if (!grade) return;
    const q = query(collection(db, 'examSchedules'), where('grade', '==', grade));
    return onSnapshot(q, (s) => {
      setSchedules(s.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }, [grade]);

  const print = (schedule) => {
    const html = `
      <html><head><title>Date Sheet</title>
      <style>
        body { font-family: Arial; padding: 40px; }
        h1 { text-align: center; color: #0b1f4d; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ccc; padding: 10px; text-align: left; }
        th { background: #0b1f4d; color: white; }
      </style></head><body>
      <h1>${schedule.examName} - ${schedule.grade}</h1>
      <table>
        <tr><th>Date</th><th>Subject</th><th>Time</th></tr>
        ${schedule.schedule.map(s => `<tr><td>${new Date(s.date).toLocaleDateString('en-GB')}</td><td>${s.subject}</td><td>${s.time}</td></tr>`).join('')}
      </table>
      </body></html>
    `;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
    schedulePrint(w);
  };

  if (!schedules) return <div className={card}><Empty text="Loading..." /></div>;
  if (schedules.length === 0) return <div className={card}><Empty text={`No date sheets published for ${grade} yet.`} /></div>;

  return (
    <div className="space-y-5">
      {schedules.map((schedule) => (
        <div key={schedule.id} className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4 bg-slate-50/50">
            <div>
              <div className="font-semibold text-slate-900">{schedule.examName}</div>
              <div className="text-xs text-slate-500">{schedule.grade}</div>
            </div>
            <button onClick={() => print(schedule)} className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50">
              <Printer size={16} /> Print
            </button>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-white text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3 font-semibold">Subject</th><th className="px-4 py-3 font-semibold">Time</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schedule.schedule.map((row, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{new Date(row.date).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</td>
                  <td className="px-4 py-3 font-semibold text-slate-700">{row.subject}</td>
                  <td className="px-4 py-3 text-slate-600">{row.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

// Homework due today and on the next school day, for one class
function useHomeworkDue(grade) {
  const today0 = isoDate();
  const nextDate = nextSchoolDay(today0);
  const [s, setS] = useState({ today: [], next: [] });
  useEffect(() => {
    setS({ today: [], next: [] });
    if (!grade) return undefined;
    const watch = (value, key) => onSnapshot(
      query(collection(db, 'homework'), where('grade', '==', grade), where('dueDate', '==', value)),
      (snap) => setS((x) => ({ ...x, [key]: snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => !d.none && d.text) })),
      () => {}
    );
    const a = watch(today0, 'today');
    const b = watch(nextDate, 'next');
    return () => { a(); b(); };
  }, [grade, today0, nextDate]);
  return { ...s, nextDate, today0 };
}

function HomeworkView({ grade }) {
  const today = isoDate();
  const [date, setDate] = useState(isSunday(today) ? prevSchoolDay(today) : today);
  const [rows, setRows] = useState(null);
  useEffect(() => {
    setRows(null);
    if (!grade) { setRows([]); return undefined; }
    return onSnapshot(
      query(collection(db, 'homework'), where('grade', '==', grade), where('date', '==', date)),
      (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.subject).localeCompare(String(b.subject)))),
      () => setRows([])
    );
  }, [grade, date]);

  return (
    <div className="space-y-4">
      <div className={`${card} flex items-center justify-between p-3`}>
        <button onClick={() => setDate(prevSchoolDay(date))} aria-label="Previous school day" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><ChevronLeft size={18} /></button>
        <div className="text-center">
          <div className="font-semibold text-slate-900">{fmtDay(date)}</div>
          <div className="text-xs text-slate-400">{date === today ? 'Today' : relDay(date, today)}</div>
        </div>
        <button onClick={() => setDate(nextSchoolDay(date))} aria-label="Next school day" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><ChevronRight size={18} /></button>
      </div>

      {rows === null ? <div className={card}><Empty text="Loading…" /></div>
        : rows.length === 0 ? <div className={card}><Empty text="No homework has been posted for this day yet." /></div>
        : rows.map((r, i) => (
          <div key={r.id} style={{ '--i': i }} className={`${card} anim-up p-4`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900">{r.subject}{r.kind === 'test' && <span className="ml-2 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-700">Test</span>}</div>
                {r.teacherName && <div className="text-xs text-slate-400">{r.teacherName}</div>}
              </div>
              {r.none
                ? <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">No homework</span>
                : r.dueDate && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.dueDate === today || r.dueDate === nextSchoolDay(today) ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'}`}>{r.kind === 'test' ? 'Test' : 'Due'} {relDay(r.dueDate, today)}</span>}
            </div>
            {!r.none && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{r.text}</p>}
          </div>
        ))}
    </div>
  );
}

export default function ParentPortal() {
  const { user } = useAuth();
  const kids = useMine('students', user.uid);
  const fees = useMine('fees', user.uid);
  const att = useMine('attendance', user.uid);
  const reps = useMine('reports', user.uid);
  const [tab, setTab] = useState('overview');
  const [kidId, setKidIdRaw] = useState(() => { try { return localStorage.getItem('ffss_kid'); } catch { return null; } });
  const setKidId = (id) => { setKidIdRaw(id); try { localStorage.setItem('ffss_kid', id); } catch { /* not remembered */ } };

  const kidList = [...(kids.data || [])].sort(byName);
  const kid = kidList.find((k) => k.id === kidId) || kidList[0];
  const mine = (rows) => (rows.data || []).filter((r) => kid && r.studentId === kid.id);
  const err = kids.err || fees.err || att.err || reps.err;
  const first = (user.name || '').split(' ')[0];
  const hwDue = useHomeworkDue(kid ? kid.grade : null);

  return (
    <div className="min-h-screen bg-[#f4f6fb]">
      <header className="bg-gradient-to-r from-[#0b1f4d] to-[#12306e] text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
          <img src="/logo.png" alt="Future Foundation School" className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white/20" />
          <div className="leading-tight">
            <div className="font-bold tracking-tight">Future Foundation</div>
            <div className="text-xs text-blue-200/70">Parent Portal · Dhamial</div>
          </div>
          <div className="ml-auto flex items-center gap-2"><div className="rounded-xl bg-white"><NotificationBell onNavigate={setTab} /></div><ProfileMenu /></div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl p-4 sm:p-6">
        <Err msg={err} />
        <AnnouncementBanner audience="parents" grades={kidList.map((k) => k.grade)} />

        {kids.data === null ? <div className={card}><Empty text="Loading…" /></div>
          : kidList.length === 0 ? (
            <div className={`${card} p-8 text-center`}>
              <div className="text-lg font-semibold text-slate-900">Welcome, {first}</div>
              <p className="mt-2 text-sm text-slate-500">No children are linked to your account yet. Please contact the school office and they will link your child's record.</p>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <div className="text-sm text-slate-500">Welcome, {first}</div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">{kid.name}</h1>
                <div className="text-sm text-slate-500">{kid.grade || 'No class'}{kid.rollNo ? ` · Roll no ${kid.rollNo}` : ''}</div>
                {kidList.length > 1 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {kidList.map((k) => (
                      <button key={k.id} onClick={() => setKidId(k.id)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${k.id === kid.id ? 'bg-[#0b1f4d] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{k.name}{k.grade ? <span className="ml-2 text-xs font-normal opacity-70">{k.grade}</span> : null}</button>
                    ))}
                  </div>
                )}
                {kidList.length === 1 && <p className="mt-2 text-xs text-slate-400">Another child at the school? Ask the school office to link them to your account and they will appear here.</p>}
              </div>

              <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
                {TABS.map(({ id, label, icon: Icon }) => (
                  <button key={id} onClick={() => setTab(id)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === id ? 'bg-[#0b1f4d] text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
                    <Icon size={16} /> {label}
                  </button>
                ))}
              </div>

              <div key={`${tab}-${kid.id}`} className="anim-page">
                {tab === 'overview' && <Overview fees={mine(fees)} att={mine(att)} reps={mine(reps)} hw={hwDue} go={setTab} />}
                {tab === 'datesheet' && <DateSheetView grade={kid.grade} />}
                {tab === 'homework' && <HomeworkView grade={kid.grade} />}
                {tab === 'fees' && <FeesView kid={kid} fees={mine(fees)} />}
                {tab === 'attendance' && <AttendanceView rows={mine(att)} />}
                {tab === 'results' && <ResultsView rows={mine(reps)} />}
              </div>
            </>
          )}
      </main>
    </div>
  );
}