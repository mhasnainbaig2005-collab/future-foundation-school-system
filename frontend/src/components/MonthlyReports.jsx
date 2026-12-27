import { schedulePrint } from '../utils/printWindow';
import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Printer } from 'lucide-react';
import { db } from '../services/firebase';
import { useCollection } from '../services/db';
import { GRADES, inp, btn, card, Head, Err, Empty } from './admin/ui';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ---- helpers ---- */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const monthLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
const letter = (p) => (p >= 90 ? 'A+' : p >= 80 ? 'A' : p >= 70 ? 'B' : p >= 60 ? 'C' : p >= 50 ? 'D' : 'F');
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''));
const CODE = { present: 'P', absent: 'A', late: 'L', leave: 'Lv' };

// The class roster, plus anyone who has records but is no longer on the roster
function rosterWithExtras(roster, docs) {
  const known = new Set(roster.map((s) => s.id));
  const extra = {};
  docs.forEach((d) => {
    if (!known.has(d.studentId) && !extra[d.studentId]) {
      extra[d.studentId] = { id: d.studentId, name: d.studentName || '(removed student)', rollNo: d.rollNo || '' };
    }
  });
  return [...roster, ...Object.values(extra)].sort(byName);
}

// Attendance % = (Present + Late) / number of days attendance was taken for the class that month
export function buildAttendance(roster, docs, ym) {
  const [y, m] = ym.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const taken = new Set();
  const marks = {};
  docs.forEach((d) => {
    const day = Number(String(d.date).slice(8, 10));
    if (!day) return;
    taken.add(day);
    if (!marks[d.studentId]) marks[d.studentId] = {};
    marks[d.studentId][day] = d.status;
  });
  const rows = rosterWithExtras(roster, docs).map((s) => {
    const mk = marks[s.id] || {};
    const c = { present: 0, absent: 0, late: 0, leave: 0 };
    Object.values(mk).forEach((st) => { if (c[st] !== undefined) c[st] += 1; });
    const pct = taken.size ? Math.round(((c.present + c.late) / taken.size) * 100) : 0;
    return { id: s.id, name: s.name, roll: s.rollNo || '', marks: mk, ...c, pct };
  });
  const avg = rows.length && taken.size ? Math.round(rows.reduce((a, r) => a + r.pct, 0) / rows.length) : 0;
  const sundays = new Set();
  for (let d = 1; d <= days; d += 1) if (new Date(y, m - 1, d).getDay() === 0) sundays.add(d);
  return { days, taken: taken.size, rows, avg, sundays, y, m };
}

// One column per exam + subject taken that month; totals only count papers the student actually sat
function buildGrades(roster, docs, examFilter) {
  const exams = docs.filter((d) => d.type === 'exam');
  const examNames = [...new Set(exams.map((d) => d.exam))].sort();
  const scoped = examFilter === 'all' ? exams : exams.filter((d) => d.exam === examFilter);
  const colMap = {};
  const marks = {};
  scoped.forEach((d) => {
    const k = `${d.exam}||${d.subject}`;
    if (!colMap[k]) colMap[k] = { key: k, exam: d.exam, subject: d.subject, total: Number(d.total) || 0 };
    if (!marks[d.studentId]) marks[d.studentId] = {};
    marks[d.studentId][k] = Number(d.marks);
  });
  const cols = Object.values(colMap).sort((a, b) => a.exam.localeCompare(b.exam) || a.subject.localeCompare(b.subject));
  const rows = rosterWithExtras(roster, scoped).map((s) => {
    const mk = marks[s.id] || {};
    let got = 0;
    let max = 0;
    cols.forEach((c) => { if (mk[c.key] !== undefined && !Number.isNaN(mk[c.key])) { got += mk[c.key]; max += c.total; } });
    const pct = max ? Math.round((got / max) * 1000) / 10 : null;
    return { id: s.id, name: s.name, roll: s.rollNo || '', marks: mk, got, max, pct, letter: pct === null ? '' : letter(pct) };
  });
  const withPct = rows.filter((r) => r.pct !== null);
  const avg = withPct.length ? Math.round((withPct.reduce((a, r) => a + r.pct, 0) / withPct.length) * 10) / 10 : 0;
  return { examNames, cols, rows, avg };
}

const PRINT_CSS = `
  @page { size: A4 landscape; margin: 8mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; font-size: 10px; }
  .hd { display: flex; align-items: center; gap: 10px; border: 2px solid #0b1f4d; border-radius: 6px; padding: 6px 12px; margin-bottom: 8px; }
  .hd img { width: 44px; height: 44px; border-radius: 50%; }
  .hd h1 { margin: 0; font-size: 15px; color: #0b1f4d; }
  .hd p { margin: 2px 0 0; color: #64748b; font-size: 10px; }
  .tag { margin-left: auto; text-align: right; font-weight: 700; color: #0b1f4d; font-size: 12px; line-height: 1.4; }
  table { width: 100%; border-collapse: collapse; }
  td, th { border: 1px solid #94a3b8; padding: 3px 4px; text-align: left; }
  th { background: #0b1f4d; color: #fff; font-size: 8.5px; text-transform: uppercase; }
  th.sunh { background: #64748b; }
  .wd { font-weight: 400; font-size: 7px; opacity: .8; }
  .c { text-align: center; }
  .nt { text-transform: none; }
  .sub { display: block; font-weight: 400; font-size: 7.5px; text-transform: none; opacity: .85; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  .sun { background: #e2e8f0; }
  .P { color: #15803d; font-weight: 700; } .A { color: #b91c1c; font-weight: 700; }
  .L { color: #b45309; font-weight: 700; } .Lv { color: #1d4ed8; font-weight: 700; }
  .note { margin-top: 6px; font-size: 8.5px; color: #64748b; }
  .sig { display: flex; gap: 30px; margin-top: 20px; }
  .sig div { flex: 1; border-top: 1px solid #0f172a; padding-top: 3px; text-align: center; font-size: 9px; color: #475569; }
`;

const headHtml = (title, grade, ym, logo) => `<div class="hd"><img src="${esc(logo)}" alt="">
  <div><h1>Future Foundation School System</h1><p>Dhamial Campus &mdash; ${esc(title)}</p></div>
  <div class="tag">${esc(grade)}<br>${esc(monthLabel(ym))}</div></div>`;
const signHtml = (names) => `<div class="sig">${names.map((n) => `<div>${esc(n)}</div>`).join('')}</div>`;
const sigHtml = signHtml(['Class teacher', 'Principal']);
const wrapHtml = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${body}</body></html>`;

export function attendanceHtml(m, grade, ym, logo, opts = {}) {
  const dayHead = Array.from({ length: m.days }, (_, i) => {
    const d = i + 1;
    const wd = 'SMTWTFS'[new Date(m.y, m.m - 1, d).getDay()];
    return `<th class="c ${m.sundays.has(d) ? 'sunh' : ''}">${d}<br><span class="wd">${wd}</span></th>`;
  }).join('');
  const body = m.rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.roll || '—')}</td><td><b>${esc(r.name)}</b></td>${
    Array.from({ length: m.days }, (_, k) => {
      const d = k + 1;
      const code = CODE[r.marks[d]] || '';
      return `<td class="c ${m.sundays.has(d) ? 'sun' : ''} ${code}">${code}</td>`;
    }).join('')
  }<td class="c">${r.present}</td><td class="c">${r.absent}</td><td class="c">${r.late}</td><td class="c">${r.leave}</td><td class="c"><b>${r.pct}%</b></td></tr>`).join('');
  return wrapHtml(`Attendance ${grade} ${monthLabel(ym)}`, `${headHtml(opts.title || 'Monthly Attendance Register', grade, ym, logo)}
    <table><thead><tr><th class="c">#</th><th>${esc(opts.idLabel || 'Roll no')}</th><th>${esc(opts.nameLabel || 'Student')}</th>${dayHead}<th class="c">P</th><th class="c">A</th><th class="c">L</th><th class="c nt">Lv</th><th class="c">%</th></tr></thead>
    <tbody>${body || `<tr><td colspan="${m.days + 8}">No students.</td></tr>`}</tbody></table>
    <p class="note">P = Present, A = Absent, L = Late, Lv = Leave. Attendance % = (Present + Late) ÷ ${m.taken} day${m.taken === 1 ? '' : 's'} attendance was taken. Shaded columns are Sundays. Class average: ${m.avg}%.</p>${opts.signers ? signHtml(opts.signers) : sigHtml}`);
}

function gradesHtml(m, grade, ym, examFilter, logo) {
  const colHead = m.cols.map((c) => `<th class="c">${esc(c.subject)}<span class="sub">${esc(c.exam)} · /${c.total}</span></th>`).join('');
  const body = m.rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.roll || '—')}</td><td><b>${esc(r.name)}</b></td>${
    m.cols.map((c) => `<td class="c">${r.marks[c.key] !== undefined && !Number.isNaN(r.marks[c.key]) ? r.marks[c.key] : '—'}</td>`).join('')
  }<td class="c"><b>${r.max ? `${r.got} / ${r.max}` : '—'}</b></td><td class="c">${r.pct === null ? '—' : `${r.pct}%`}</td><td class="c"><b>${esc(r.letter || '—')}</b></td></tr>`).join('');
  const title = `Monthly Grade Sheet${examFilter === 'all' ? '' : ' — ' + examFilter}`;
  return wrapHtml(`Grade sheet ${grade} ${monthLabel(ym)}`, `${headHtml(title, grade, ym, logo)}
    <table><thead><tr><th class="c">#</th><th>Roll no</th><th>Student</th>${colHead}<th class="c">Total</th><th class="c">%</th><th class="c">Grade</th></tr></thead>
    <tbody>${body || `<tr><td colspan="${m.cols.length + 6}">No results recorded.</td></tr>`}</tbody></table>
    <p class="note">Totals count only the papers a student sat. Grades: A+ 90%+, A 80%+, B 70%+, C 60%+, D 50%+, F below 50%. Class average: ${m.avg}%.</p>${sigHtml}`);
}

const TEXT = { P: 'text-emerald-600 font-semibold', A: 'text-red-600 font-bold', L: 'text-amber-600 font-semibold', Lv: 'text-blue-600 font-semibold' };

export default function MonthlyReports() {
  const now = new Date();
  const students = useCollection('students');
  const [kind, setKind] = useState('attendance');
  const [grade, setGrade] = useState(GRADES[2]);
  const [monthIdx, setMonthIdx] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const [examFilter, setExamFilter] = useState('all');
  const [docs, setDocs] = useState(null);
  const [err, setErr] = useState(null);

  const ym = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const roster = students.data.filter((s) => s.grade === grade);

  useEffect(() => {
    setDocs(null);
    setErr(null);
    setExamFilter('all');
    return onSnapshot(
      query(collection(db, kind === 'attendance' ? 'attendance' : 'reports'), where('grade', '==', grade), where('month', '==', ym)),
      (s) => setDocs(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => { setErr(e.message); setDocs([]); }
    );
  }, [kind, grade, ym]);

  const att = docs && kind === 'attendance' ? buildAttendance(roster, docs, ym) : null;
  const gr = docs && kind === 'grades' ? buildGrades(roster, docs, examFilter) : null;
  const model = att || gr;
  const empty = !model || (att ? att.taken === 0 : gr.cols.length === 0);

  const print = () => {
    const w = window.open('', '_blank', 'width=1100,height=800');
    if (!w) return alert('Allow pop-ups to print the report.');
    const logo = `${window.location.origin}/logo.png`;
    w.document.write(att ? attendanceHtml(att, grade, ym, logo) : gradesHtml(gr, grade, ym, examFilter, logo));
    w.document.close();
    schedulePrint(w);
  };

  const stats = !model ? [] : att
    ? [['Students', att.rows.length], ['Days recorded', att.taken], ['Class average', `${att.avg}%`]]
    : [['Students', gr.rows.length], ['Papers', gr.cols.length], ['Class average', `${gr.avg}%`]];
  const years = [now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2];

  return (
    <div>
      <Head title="Monthly Reports" sub="Print the class attendance register or the grade sheet for any month. Choose Save as PDF in the print window to keep a copy.">
        <div className="flex flex-wrap gap-2">
          <select className={`${inp} !w-auto`} value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select>
          <select className={`${inp} !w-auto`} value={monthIdx} onChange={(e) => setMonthIdx(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
          <select className={`${inp} !w-auto`} value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y}>{y}</option>)}</select>
        </div>
      </Head>
      <Err msg={err || students.err} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
          {[['attendance', 'Attendance register'], ['grades', 'Grade sheet']].map(([k, l]) => (
            <button key={k} onClick={() => setKind(k)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${kind === k ? 'bg-[#0b1f4d] text-white' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {gr && gr.examNames.length > 0 && (
            <select className={`${inp} !w-auto`} value={examFilter} onChange={(e) => setExamFilter(e.target.value)}>
              <option value="all">All exams this month</option>
              {gr.examNames.map((x) => <option key={x}>{x}</option>)}
            </select>
          )}
          <button className={btn} onClick={print} disabled={empty}><Printer size={16} /> Print / PDF</button>
        </div>
      </div>

      {model && !empty && (
        <div className="mb-4 flex flex-wrap gap-3">
          {stats.map(([l, v]) => <span key={l} className="rounded-xl bg-white px-4 py-2 text-sm shadow-sm ring-1 ring-slate-200"><span className="text-slate-500">{l}: </span><b className="text-slate-900">{v}</b></span>)}
        </div>
      )}

      <div className={card}>
        {!docs ? <Empty text="Loading…" /> : empty ? (
          <Empty text={kind === 'attendance'
            ? `No attendance saved for ${grade} in ${monthLabel(ym)}.`
            : `No exam results saved for ${grade} in ${monthLabel(ym)}.`} />
        ) : att ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left">Roll</th><th className="px-3 py-2 text-left">Student</th>
                  {Array.from({ length: att.days }, (_, i) => <th key={i} className={`px-1 py-2 text-center ${att.sundays.has(i + 1) ? 'bg-slate-200' : ''}`}>{i + 1}</th>)}
                  {['P', 'A', 'L', 'Lv', '%'].map((h) => <th key={h} className="px-2 py-2 text-center normal-case">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {att.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 text-slate-500">{r.roll || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">{r.name}</td>
                    {Array.from({ length: att.days }, (_, i) => {
                      const code = CODE[r.marks[i + 1]] || '';
                      return <td key={i} className={`px-1 py-2 text-center ${att.sundays.has(i + 1) ? 'bg-slate-100' : ''} ${TEXT[code] || ''}`}>{code}</td>;
                    })}
                    <td className="px-2 py-2 text-center">{r.present}</td><td className="px-2 py-2 text-center">{r.absent}</td>
                    <td className="px-2 py-2 text-center">{r.late}</td><td className="px-2 py-2 text-center">{r.leave}</td>
                    <td className="px-2 py-2 text-center font-bold text-slate-900">{r.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Roll</th><th className="px-4 py-3 text-left">Student</th>
                  {gr.cols.map((c) => <th key={c.key} className="px-3 py-3 text-center">{c.subject}<div className="text-[10px] font-normal normal-case text-slate-400">{c.exam} · /{c.total}</div></th>)}
                  <th className="px-4 py-3 text-center">Total</th><th className="px-4 py-3 text-center">%</th><th className="px-4 py-3 text-center">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gr.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 text-slate-500">{r.roll || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">{r.name}</td>
                    {gr.cols.map((c) => <td key={c.key} className="px-3 py-3 text-center text-slate-700">{r.marks[c.key] !== undefined && !Number.isNaN(r.marks[c.key]) ? r.marks[c.key] : '—'}</td>)}
                    <td className="px-4 py-3 text-center font-semibold text-slate-800">{r.max ? `${r.got} / ${r.max}` : '—'}</td>
                    <td className="px-4 py-3 text-center">{r.pct === null ? '—' : `${r.pct}%`}</td>
                    <td className="px-4 py-3 text-center"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.pct !== null && r.pct >= 50 ? 'bg-emerald-50 text-emerald-700' : r.pct === null ? 'text-slate-400' : 'bg-red-50 text-red-700'}`}>{r.letter || '—'}</span></td>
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
