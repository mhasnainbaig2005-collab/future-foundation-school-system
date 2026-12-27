import { schedulePrint } from '../../utils/printWindow';
import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { GRADES, inp, btn, ghost, card, money, Head, Empty } from './ui';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ---- helpers ---- */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtDate = (d) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const classRank = (g) => { const i = GRADES.indexOf(g); return i < 0 ? 99 : i; };
const LABEL = { paid: 'Paid', pending: 'Pending', none: 'No voucher' };

// One row per voucher issued for that month, plus one row for every student who has no voucher that month.
function buildRows(fees, students, month, year, grade) {
  const byId = Object.fromEntries(students.map((s) => [s.id, s]));
  const issued = fees.filter((v) => v.month === month && Number(v.year) === Number(year));
  const rows = issued.map((v) => {
    const st = byId[v.studentId] || {};
    return {
      key: v.id, cls: v.grade || st.grade || '', roll: st.rollNo || v.rollNo || '',
      name: st.name || v.studentName || '', guardian: st.guardian || v.guardian || '', phone: st.phone || '',
      voucherNo: v.voucherNo || '', amount: Number(v.amount || 0),
      status: v.status === 'paid' ? 'paid' : 'pending', paidAt: v.paidAt?.toDate?.() || null,
    };
  });
  const billed = new Set(issued.map((v) => v.studentId));
  students.filter((st) => !billed.has(st.id)).forEach((st) => rows.push({
    key: 'n-' + st.id, cls: st.grade || '', roll: st.rollNo || '', name: st.name || '',
    guardian: st.guardian || '', phone: st.phone || '', voucherNo: '', amount: 0, status: 'none', paidAt: null,
  }));
  return rows
    .filter((r) => grade === 'all' || r.cls === grade)
    .sort((a, b) => classRank(a.cls) - classRank(b.cls) || a.name.localeCompare(b.name));
}

function summarize(rows) {
  const of = (st) => rows.filter((r) => r.status === st);
  const amt = (a) => a.reduce((t, r) => t + r.amount, 0);
  const paid = of('paid');
  const pending = of('pending');
  const paidAmt = amt(paid);
  const pendingAmt = amt(pending);
  return {
    paid: paid.length, paidAmt, pending: pending.length, pendingAmt, none: of('none').length,
    rate: paidAmt + pendingAmt ? Math.round((paidAmt / (paidAmt + pendingAmt)) * 100) : 0,
  };
}

// Guard against spreadsheet formulas (a cell starting with = or @ would run in Excel)
const csvCell = (v) => {
  let t = String(v ?? '');
  if (/^(=|@|[+-][A-Za-z(])/.test(t)) t = "'" + t;
  return `"${t.replace(/"/g, '""')}"`;
};

function toCsv(rows) {
  const head = ['Class', 'Roll No', 'Student', 'Guardian', 'Phone', 'Voucher No', 'Amount (Rs)', 'Status', 'Paid On'];
  const lines = rows.map((r) => [
    r.cls, r.roll, r.name, r.guardian, r.phone, r.voucherNo,
    r.status === 'none' ? '' : r.amount, LABEL[r.status], r.paidAt ? fmtDate(r.paidAt) : '',
  ]);
  return [head, ...lines].map((l) => l.map(csvCell).join(',')).join('\r\n');
}

function reportHtml(rows, sum, month, year, grade, filter, logo) {
  const now = new Date();
  const when = `${fmtDate(now)}, ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  const scope = `${grade === 'all' ? 'All classes' : grade}${filter === 'all' ? '' : ' · ' + LABEL[filter] + ' only'}`;
  const body = rows.map((r) => `<tr>
      <td>${esc(r.cls || '—')}</td><td>${esc(r.roll || '—')}</td><td><b>${esc(r.name)}</b></td>
      <td>${esc(r.guardian || '—')}${r.phone ? `<br><span class="mut">${esc(r.phone)}</span>` : ''}</td>
      <td>${esc(r.voucherNo || '—')}</td><td class="r">${r.status === 'none' ? '—' : esc(money(r.amount))}</td>
      <td class="st ${r.status}">${esc(LABEL[r.status])}</td><td>${r.paidAt ? esc(fmtDate(r.paidAt)) : '—'}</td></tr>`).join('');

  return `<!doctype html><html><head><meta charset="utf-8"><title>Fee Report ${esc(month)} ${esc(year)}</title><style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; font-size: 10.5px; }
    .hd { display: flex; align-items: center; gap: 10px; border: 2px solid #0b1f4d; border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; }
    .hd img { width: 48px; height: 48px; border-radius: 50%; }
    .hd h1 { margin: 0; font-size: 16px; color: #0b1f4d; }
    .hd p { margin: 2px 0 0; color: #64748b; font-size: 10px; }
    .tag { margin-left: auto; text-align: right; font-weight: 700; color: #0b1f4d; font-size: 12px; line-height: 1.4; }
    table { width: 100%; border-collapse: collapse; }
    td, th { border: 1px solid #94a3b8; padding: 4px 6px; text-align: left; vertical-align: top; }
    .sum { margin-bottom: 10px; }
    .sum td { text-align: center; width: 25%; background: #f8fafc; }
    .sum b { display: block; font-size: 14px; color: #0b1f4d; margin: 2px 0; }
    .rows th { background: #0b1f4d; color: #fff; font-size: 9.5px; text-transform: uppercase; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    .r { text-align: right; }
    .mut { color: #64748b; }
    .st { font-weight: 700; }
    .st.paid { color: #15803d; } .st.pending { color: #b45309; } .st.none { color: #64748b; }
    .foot { margin-top: 8px; font-size: 9px; color: #64748b; }
  </style></head><body>
    <div class="hd"><img src="${esc(logo)}" alt="">
      <div><h1>Future Foundation School System</h1><p>Dhamial Campus &mdash; Monthly Fee Report</p></div>
      <div class="tag">${esc(month)} ${esc(year)}<br>${esc(scope)}</div></div>
    <table class="sum"><tr>
      <td>Collected<b>${esc(money(sum.paidAmt))}</b>${sum.paid} voucher${sum.paid === 1 ? '' : 's'}</td>
      <td>Pending<b>${esc(money(sum.pendingAmt))}</b>${sum.pending} voucher${sum.pending === 1 ? '' : 's'}</td>
      <td>Collection rate<b>${sum.rate}%</b>by amount</td>
      <td>No voucher<b>${sum.none}</b>student${sum.none === 1 ? '' : 's'}</td></tr></table>
    <table class="rows"><thead><tr><th>Class</th><th>Roll no</th><th>Student</th><th>Guardian / phone</th><th>Voucher</th><th class="r">Amount</th><th>Status</th><th>Paid on</th></tr></thead>
      <tbody>${body || '<tr><td colspan="8" class="mut">No records.</td></tr>'}</tbody></table>
    <p class="foot">Generated ${esc(when)} from FFSS. ${rows.length} row${rows.length === 1 ? '' : 's'}.</p>
  </body></html>`;
}

const CHIP = { paid: 'bg-emerald-50 text-emerald-700', pending: 'bg-amber-50 text-amber-700', none: 'bg-slate-100 text-slate-600' };

export default function FeeReport({ fees, students }) {
  const now = new Date();
  const [month, setMonth] = useState(MONTHS[now.getMonth()]);
  const [year, setYear] = useState(now.getFullYear());
  const [grade, setGrade] = useState('all');
  const [filter, setFilter] = useState('all');

  const years = [...new Set([now.getFullYear(), ...fees.map((v) => Number(v.year)).filter(Boolean)])].sort((a, b) => b - a);
  const rows = useMemo(() => buildRows(fees, students, month, year, grade), [fees, students, month, year, grade]);
  const sum = summarize(rows);
  const shown = rows.filter((r) => filter === 'all' || r.status === filter);

  // Export and print use whatever is currently shown, so "Pending" gives a follow-up list
  const download = () => {
    const cls = grade === 'all' ? '' : '-' + grade.replace(/\s+/g, '');
    const flt = filter === 'all' ? '' : '-' + filter;
    const blob = new Blob(['\ufeff' + toCsv(shown)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FFSS-Fee-Report-${month}-${year}${cls}${flt}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const print = () => {
    const w = window.open('', '_blank', 'width=1000,height=800');
    if (!w) return alert('Allow pop-ups to print the report.');
    w.document.write(reportHtml(shown, sum, month, year, grade, filter, `${window.location.origin}/logo.png`));
    w.document.close();
    schedulePrint(w);
  };

  const cards = [
    { label: 'Collected', value: money(sum.paidAmt), sub: `${sum.paid} voucher${sum.paid === 1 ? '' : 's'}`, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Pending', value: money(sum.pendingAmt), sub: `${sum.pending} voucher${sum.pending === 1 ? '' : 's'}`, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Collection rate', value: `${sum.rate}%`, sub: 'by amount', tone: 'bg-blue-50 text-blue-700' },
    { label: 'No voucher yet', value: sum.none, sub: `student${sum.none === 1 ? '' : 's'}`, tone: 'bg-slate-100 text-slate-600' },
  ];

  return (
    <div>
      <Head title="Monthly Fee Report" sub="See who has paid and who is pending for any month. Download or print it as a backup.">
        <div className="flex flex-wrap gap-2">
          <select className={`${inp} !w-auto`} value={month} onChange={(e) => setMonth(e.target.value)}>{MONTHS.map((m) => <option key={m}>{m}</option>)}</select>
          <select className={`${inp} !w-auto`} value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y}>{y}</option>)}</select>
          <select className={`${inp} !w-auto`} value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="all">All classes</option>
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
      </Head>

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className={`${card} p-5`}>
            <div className={`inline-block rounded-lg px-2.5 py-1 text-xs font-semibold ${c.tone}`}>{c.label}</div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{c.value}</div>
            <div className="text-sm text-slate-500">{c.sub}</div>
          </div>
        ))}
      </section>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="flex gap-2">
            {[['all', 'All'], ['paid', 'Paid'], ['pending', 'Pending'], ['none', 'No voucher']].map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${filter === k ? 'bg-[#0b1f4d] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{l}</button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Showing {shown.length} of {rows.length}</span>
            <button className={ghost} onClick={download} disabled={shown.length === 0}><Download size={14} /> Download CSV</button>
            <button className={btn} onClick={print} disabled={shown.length === 0}><Printer size={16} /> Print / PDF</button>
          </div>
        </div>

        {shown.length === 0 ? <Empty text={`Nothing to show for ${month} ${year}`} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>{['Class', 'Roll no', 'Student', 'Guardian / phone', 'Voucher', 'Amount', 'Status', 'Paid on'].map((h) => <th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((r) => (
                  <tr key={r.key} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-slate-600">{r.cls || '—'}</td>
                    <td className="px-5 py-3 text-slate-500">{r.roll || '—'}</td>
                    <td className="px-5 py-3 font-medium text-slate-800">{r.name}</td>
                    <td className="px-5 py-3 text-slate-600">{r.guardian || '—'}{r.phone && <div className="text-xs text-slate-400">{r.phone}</div>}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{r.voucherNo || '—'}</td>
                    <td className="px-5 py-3 font-semibold text-slate-800">{r.status === 'none' ? '—' : money(r.amount)}</td>
                    <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${CHIP[r.status]}`}>{LABEL[r.status]}</span></td>
                    <td className="px-5 py-3 text-slate-500">{r.paidAt ? fmtDate(r.paidAt) : '—'}</td>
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
