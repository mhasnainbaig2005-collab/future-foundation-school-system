// Small date and time helpers shared by the homework diary, the period times and the notification bell.
// Dates are plain "YYYY-MM-DD" text in local time; times of day are "HH:MM" (24-hour).

const pad = (n) => String(n).padStart(2, '0');

export const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return isoDate(d); };

export const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; // the timetable uses Mon..Sat
export const dayKey = (s) => DAY_KEYS[parseISO(s).getDay()];
export const isSunday = (s) => parseISO(s).getDay() === 0;

// School runs Monday to Saturday, so "the next day" and "the day before" skip Sundays
export const nextSchoolDay = (s) => { const n = addDays(s, 1); return isSunday(n) ? addDays(n, 1) : n; };
export const prevSchoolDay = (s) => { const p = addDays(s, -1); return isSunday(p) ? addDays(p, -1) : p; };

export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const fmtTime = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? 'pm' : 'am'}`; };
export const nowMinutes = (d = new Date()) => d.getHours() * 60 + d.getMinutes();

export const fmtDay = (s) => parseISO(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export function relDay(s, today = isoDate()) {
  if (s === today) return 'today';
  if (s === addDays(today, 1)) return 'tomorrow';
  if (s === addDays(today, -1)) return 'yesterday';
  return fmtDay(s);
}
