// The rules behind monthly fee vouchers. Plain functions, no screens, so they are easy to test.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const pad2 = (n) => String(n).padStart(2, '0');

// The due date for a fee month, as "YYYY-MM-DD" (kept between the 1st and 28th so every month has it)
export const dueDateISO = (year, monthIdx, dueDay) => `${year}-${pad2(monthIdx + 1)}-${pad2(Math.min(Math.max(1, Number(dueDay) || 10), 28))}`;

// From the 25th onwards the natural month to bill is next month, otherwise this one
export function defaultTarget(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= 25 ? 1 : 0), 1);
  return { monthIdx: d.getMonth(), year: d.getFullYear() };
}

// A student's monthly fee: their own special fee if one is set, else their class fee. null = no fee known.
export function feeFor(student, byGrade) {
  const own = student.monthlyFee;
  if (own !== undefined && own !== null && own !== '' && Number.isFinite(Number(own)) && Number(own) >= 0) return Number(own);
  const c = Number(byGrade && byGrade[student.grade]);
  return Number.isFinite(c) && c > 0 ? c : null;
}

// The particulars on a voucher: the monthly fee plus any extra heads (Academy Fee, Paper Money, ...) set for the student's class.
// A student's special fee replaces the monthly fee only. Returns null when no monthly fee is known.
export function itemsFor(student, settings) {
  const cfg = settings && settings.byGrade ? settings : { byGrade: settings || {}, extras: [] };
  const monthly = feeFor(student, cfg.byGrade);
  if (monthly === null) return null;
  const items = [{ label: 'Monthly Fee', amount: monthly }];
  (cfg.extras || []).forEach((h) => {
    const a = Number(h.byGrade && h.byGrade[student.grade]);
    if (h.name && Number.isFinite(a) && a > 0) items.push({ label: h.name, amount: a });
  });
  return items;
}
export const totalOf = (items) => items.reduce((t, i) => t + Number(i.amount || 0), 0);

/*
  What generating a month would do:
    toCreate: [{ student, amount }]   students who get a new voucher
    already:  students who already have a voucher for that month (never billed twice)
    skipped:  students switched off from billing
    noFee:    students with no class, or no fee set for their class
*/
export function plan(students, fees, settings, monthIdx, year) {
  const monthName = MONTHS[monthIdx];
  const have = new Set(fees.filter((f) => f.month === monthName && Number(f.year) === Number(year)).map((f) => f.studentId));
  const toCreate = [];
  const already = [];
  const skipped = [];
  const noFee = [];
  students.forEach((s) => {
    if (s.feeSkip) { skipped.push(s); return; }
    if (have.has(s.id)) { already.push(s); return; }
    const items = itemsFor(s, settings);
    if (items === null) { noFee.push(s); return; }
    toCreate.push({ student: s, items, amount: totalOf(items) });
  });
  toCreate.sort((a, b) => String(a.student.grade).localeCompare(String(b.student.grade)) || String(a.student.name).localeCompare(String(b.student.name)));
  const byClass = {};
  toCreate.forEach(({ student, amount }) => {
    const g = student.grade || '';
    if (!byClass[g]) byClass[g] = { count: 0, total: 0 };
    byClass[g].count += 1;
    byClass[g].total += amount;
  });
  return { toCreate, already, skipped, noFee, byClass, total: toCreate.reduce((a, x) => a + x.amount, 0) };
}

// Sequential voucher numbers for one month (FV-2611-001, 002, ...), carrying on after any that already exist
export function voucherNumbers(existing, year, monthIdx, n) {
  const prefix = `FV-${String(year).slice(2)}${pad2(monthIdx + 1)}-`;
  const max = existing.filter((v) => typeof v === 'string' && v.startsWith(prefix)).reduce((m, v) => Math.max(m, parseInt(v.slice(prefix.length), 10) || 0), 0);
  return Array.from({ length: n }, (_, i) => `${prefix}${String(max + i + 1).padStart(3, '0')}`);
}

// One voucher per student per month: the same id every time, so a repeated click can never double-bill
export const voucherDocId = (studentId, year, monthIdx) => `${studentId}_${year}-${pad2(monthIdx + 1)}`;
