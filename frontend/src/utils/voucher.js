import { MONTHS } from './feegen';
import { SCHOOL } from '../config/school';
import { schedulePrint } from './printWindow';

/*
  The printed fee voucher.
  Each voucher is a PORTRAIT slip (97 x 138 mm). An A4 portrait sheet holds four of them: a Student Copy and a
  School Copy side by side for one student, and a second student underneath. Cut along the borders.
*/

const DUE_DAY = 10; // used only for older vouchers that were saved without their own due date
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const periodOf = (v) => Number(v.year) * 12 + MONTHS.indexOf(v.month);
const fmtDate = (d) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const num = (x) => Number(x || 0).toLocaleString('en-PK');

export const ordinal = (n) => { const v = n % 100; return `${n}${['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'}`; };

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
const three = (n) => (n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${two(n % 100)}` : ''}` : two(n));

// 6050 -> "Rupees Six Thousand Fifty Only" (lakh and crore, as used in Pakistan)
export function rupeesInWords(value) {
  let n = Math.round(Number(value) || 0);
  if (n === 0) return 'Zero Rupees Only';
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${two(crore)} Crore`);
  if (lakh) parts.push(`${two(lakh)} Lakh`);
  if (thousand) parts.push(`${two(thousand)} Thousand`);
  if (n) parts.push(three(n));
  return `Rupees ${parts.join(' ')} Only`;
}

/* A student's earlier unpaid vouchers (and any "previous arrears" typed in) become the Arrears line. */
export function arrearsFor(f, all) {
  const paid = f.status === 'paid';
  const prev = all
    .filter((x) => x.studentId === f.studentId && x.id !== f.id && x.status !== 'paid' && periodOf(x) < periodOf(f))
    .sort((a, b) => periodOf(a) - periodOf(b));
  const forward = paid ? 0 : Number(f.prevArrears || 0);
  const arrears = forward + prev.reduce((a, x) => a + Number(x.amount || 0), 0);
  const current = Number(f.amount || 0);
  return { prev, forward, arrears, current, total: (paid ? 0 : current) + arrears };
}

export const VOUCHER_CSS = `
  @page { size: A4 portrait; margin: 6mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 9px; }
  .sheet { display: grid; grid-template-columns: 97mm 97mm; grid-template-rows: 138mm 138mm; gap: 4mm; justify-content: center; page-break-after: always; }
  .sheet:last-child { page-break-after: auto; }
  .slip { position: relative; border: 1.3px solid #2f3a8c; border-radius: 7px; overflow: hidden; display: flex; flex-direction: column; background: #fff; }
  .wm { position: absolute; left: 50%; top: 54%; width: 62mm; height: 62mm; margin: -31mm 0 0 -31mm; opacity: .07; }
  .top { display: flex; justify-content: space-between; align-items: center; background: #2f3a8c; color: #fff; padding: 1.6mm 3mm; font-size: 8px; letter-spacing: .1em; }
  .top .copy { font-weight: 800; text-transform: uppercase; }
  .top .sr { background: #c9a24d; color: #1b2255; font-weight: 800; padding: .6mm 2mm; border-radius: 3px; letter-spacing: 0; }
  .head { position: relative; display: flex; align-items: center; gap: 3mm; padding: 2.4mm 3mm 2mm; border-bottom: 1.2px solid #c9a24d; }
  .head img { width: 15mm; height: 15mm; flex: none; }
  .head h1 { margin: 0; font-size: 14.5px; color: #2f3a8c; line-height: 1.1; }
  .head p { margin: .6mm 0 0; font-size: 9px; color: #475569; }
  .info { position: relative; display: grid; grid-template-columns: 1fr 1fr; margin: 2mm 3mm 0; border: 1px solid #cbd5e1; border-radius: 4px; }
  .f { padding: 1.1mm 2mm; border-bottom: 1px solid #e2e8f0; min-height: 8mm; }
  .f:nth-child(odd) { border-right: 1px solid #e2e8f0; }
  .f:nth-last-child(-n+2) { border-bottom: 0; }
  .f span { display: block; font-size: 7px; text-transform: uppercase; letter-spacing: .06em; color: #64748b; }
  .f b { display: block; font-size: 10px; margin-top: .3mm; word-break: break-word; }
  .tb { position: relative; width: calc(100% - 6mm); margin: 2mm 3mm 0; border-collapse: collapse; }
  .tb th { background: #2f3a8c; color: #fff; font-size: 7.8px; text-transform: uppercase; letter-spacing: .05em; padding: 1.2mm 2mm; text-align: left; }
  .tb td { padding: 1.1mm 2mm; border-bottom: 1px solid #e2e8f0; font-size: 9.8px; }
  .tb tr:nth-child(even) td { background: #f5f7fd; }
  .tb .c { width: 6mm; text-align: center; color: #64748b; }
  .tb .r { text-align: right; font-weight: 600; }
  .tb th.r { text-align: right; }
  .tb .tot td { background: #2f3a8c !important; color: #fff; font-weight: 800; font-size: 11px; border-bottom: 0; }
  .tb .late td { background: #fff7e0 !important; border-top: 1.2px dashed #c9a24d; border-bottom: 1.2px dashed #c9a24d; font-weight: 800; color: #7a5b12; }
  .mut { color: #94a3b8; font-size: 7.6px; font-weight: 400; }
  .words { position: relative; margin: 1.8mm 3mm 0; font-size: 8.8px; font-style: italic; color: #334155; }
  .note { position: relative; margin: 1.8mm 3mm 0; font-size: 8px; line-height: 1.35; color: #475569; border-left: 2px solid #c9a24d; padding-left: 2mm; }
  .foot { position: relative; margin: auto 3mm 2.2mm; display: flex; gap: 3mm; align-items: flex-end; }
  .stamp { flex: 1; height: 18mm; border: 1.2px dashed #94a3b8; border-radius: 5px; display: flex; flex-direction: column; justify-content: space-between; align-items: center; padding: 1.2mm; color: #94a3b8; font-size: 7px; letter-spacing: .12em; font-weight: 700; }
  .stamp small { font-weight: 400; letter-spacing: .04em; }
  .sign { width: 24mm; border-top: 1px solid #0f172a; padding-top: .8mm; text-align: center; font-size: 7.8px; color: #475569; }
  .motto { text-align: center; background: #eef2ff; color: #2f3a8c; font-size: 6.8px; letter-spacing: .22em; text-transform: uppercase; padding: 1mm 0; font-weight: 700; }
  .paid { position: absolute; right: 6mm; top: 84mm; transform: rotate(-14deg); border: 2.5px solid #15803d; color: #15803d; font-size: 21px; font-weight: 900; padding: .5mm 3.5mm; border-radius: 6px; opacity: .78; letter-spacing: .08em; background: rgba(255,255,255,.55); }
`;

function slipHtml(f, copy, d, st, logo) {
  const name = (st && st.name) || f.studentName || '';
  const cls = (st && st.grade) || f.grade || '—';
  const roll = (st && st.rollNo) || f.rollNo || '—';
  const father = (st && st.guardian) || f.guardian || '—';
  const issued = f.createdAt && f.createdAt.toDate ? f.createdAt.toDate() : new Date();
  const dueDay = f.dueDate ? Number(String(f.dueDate).slice(8, 10)) || DUE_DAY : DUE_DAY;
  const paid = f.status === 'paid';
  const late = Number(f.lateFee || 0);

  // up to three lines of particulars; anything beyond is combined so the slip never overflows
  let items = Array.isArray(f.items) && f.items.length ? f.items : [{ label: 'Monthly Fee', amount: Number(f.amount || 0) }];
  if (items.length > 3) items = [...items.slice(0, 2), { label: 'Other charges', amount: items.slice(2).reduce((t, i) => t + Number(i.amount || 0), 0) }];

  const monthsNote = [d.forward > 0 ? 'b/f' : '', ...d.prev.slice(0, 2).map((x) => String(x.month).slice(0, 3))].filter(Boolean).join(', ');
  let k = 0;
  const rows = items.map((it) => `<tr><td class="c">${++k}</td><td>${esc(it.label)}</td><td class="r">${num(it.amount)}</td></tr>`);
  rows.push(`<tr><td class="c">${++k}</td><td>Arrears${monthsNote ? ` <span class="mut">(${esc(monthsNote)})</span>` : ''}</td><td class="r">${num(d.arrears)}</td></tr>`);
  rows.push(`<tr class="tot"><td class="c">${++k}</td><td>${paid ? 'Balance Still Due' : 'Total Amount'}</td><td class="r">${num(d.total)}</td></tr>`);
  if (!paid && late > 0 && d.total > 0) rows.push(`<tr class="late"><td class="c">${++k}</td><td>Payable after ${ordinal(dueDay)}</td><td class="r">${num(d.total + late)}</td></tr>`);

  const note = `Fee is payable at ${SCHOOL.name}, ${SCHOOL.campus}.${late > 0 ? ` A late fee of Rs ${num(late)} per student is charged from the ${ordinal(dueDay)} to the ${ordinal(SCHOOL.lateUntilDay)} of the month.` : ''}`;

  return `<div class="slip">
    <img class="wm" src="${esc(logo)}" alt="">
    ${paid ? '<div class="paid">PAID</div>' : ''}
    <div class="top"><span class="copy">${esc(copy)}</span><span class="sr">Sr. No. ${esc(f.voucherNo)}</span></div>
    <div class="head"><img src="${esc(logo)}" alt="">
      <div><h1>${esc(SCHOOL.name)}</h1><p>${esc(SCHOOL.campus)}${SCHOOL.city ? `, ${esc(SCHOOL.city)}` : ''}</p>${SCHOOL.phones ? `<p>${esc(SCHOOL.phones)}</p>` : ''}</div></div>
    <div class="info">
      <div class="f"><span>Student Name</span><b>${esc(name)}</b></div><div class="f"><span>Father / Guardian</span><b>${esc(father)}</b></div>
      <div class="f"><span>Roll No</span><b>${esc(roll)}</b></div><div class="f"><span>Class</span><b>${esc(cls)}</b></div>
      <div class="f"><span>Fee Month</span><b>${esc(f.month)} ${esc(f.year)}</b></div><div class="f"><span>Issue Date</span><b>${esc(fmtDate(issued))}</b></div>
    </div>
    <table class="tb"><tr><th class="c">Sr.</th><th>Particulars</th><th class="r">Amount (Rs)</th></tr>${rows.join('')}</table>
    ${d.total > 0 ? `<div class="words">${esc(rupeesInWords(d.total))}</div>` : ''}
    <div class="note">${esc(note)}</div>
    <div class="foot"><div class="stamp">PAYMENT RECEIVED<small>School Stamp</small></div><div class="sign">Cashier</div></div>
    <div class="motto">${esc(SCHOOL.motto)}</div>
  </div>`;
}

// The whole print document: two vouchers (four slips) per A4 page
export function voucherDocument(list, all, studentsById, logo) {
  const sorted = [...list].sort((a, b) => String(a.voucherNo).localeCompare(String(b.voucherNo)));
  const sheets = [];
  for (let i = 0; i < sorted.length; i += 2) {
    const cells = sorted.slice(i, i + 2).map((f) => {
      const d = arrearsFor(f, all);
      const st = studentsById ? studentsById[f.studentId] : undefined;
      return slipHtml(f, 'Student Copy', d, st, logo) + slipHtml(f, 'School Copy', d, st, logo);
    }).join('');
    sheets.push(`<div class="sheet">${cells}</div>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"><title>Fee vouchers</title><style>${VOUCHER_CSS}</style></head><body>${sheets.join('')}</body></html>`;
}

function openAndPrint(html) {
  const w = window.open('', '_blank', 'width=900,height=1000');
  if (!w) { alert('Allow pop-ups to print vouchers.'); return; }
  w.document.write(html);
  w.document.close();
  schedulePrint(w);
}

export function printVoucher(f, all, student) {
  openAndPrint(voucherDocument([f], all, { [f.studentId]: student }, `${window.location.origin}/logo.png`));
}

// Many vouchers at once (for example a whole class): two students per page
export function printVouchers(list, all, studentsById) {
  if (list.length === 0) { alert('There are no vouchers to print.'); return; }
  openAndPrint(voucherDocument(list, all, studentsById, `${window.location.origin}/logo.png`));
}
