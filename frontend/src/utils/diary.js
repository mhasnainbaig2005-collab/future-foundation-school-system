// The logic behind the homework diary and the teacher reminders. Plain functions, no screens, so it is easy to test.
import { toMin } from './dates';

export const slugSubject = (s) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// One diary entry per class, subject and day, so saving again edits it instead of duplicating it
export const diaryId = (grade, date, subject) => `${grade}__${date}__${slugSubject(subject)}`;

// The rows of a class's diary for one weekday, built from the timetable: [{ key, subject, periods, teachers, sections }]
export function diaryRows(timetable, grade, day) {
  const by = {};
  timetable.filter((t) => t.grade === grade).forEach((t) => {
    for (let p = 1; p <= 7; p += 1) {
      const c = t.cells && t.cells[`${day}-${p}`];
      const subject = ((c && c.subject) || '').trim();
      if (!subject) continue;
      const key = slugSubject(subject);
      if (!by[key]) by[key] = { key, subject, periods: new Set(), teachers: new Set(), sections: new Set() };
      by[key].periods.add(p);
      if (c.teacher) by[key].teachers.add(c.teacher);
      if (t.section) by[key].sections.add(t.section);
    }
  });
  return Object.values(by)
    .map((r) => ({ ...r, periods: [...r.periods].sort((a, b) => a - b), teachers: [...r.teachers], sections: [...r.sections] }))
    .sort((a, b) => a.periods[0] - b.periods[0] || a.subject.localeCompare(b.subject));
}

// Every period a teacher takes on one weekday: [{ p, grade, section, subject, key }]
export function teacherDay(timetable, myName, day) {
  const out = [];
  if (!myName) return out;
  timetable.forEach((t) => {
    for (let p = 1; p <= 7; p += 1) {
      const c = t.cells && t.cells[`${day}-${p}`];
      if (c && c.teacher === myName && (c.subject || '').trim()) {
        out.push({ p, grade: t.grade, section: t.section, subject: c.subject.trim(), key: slugSubject(c.subject) });
      }
    }
  });
  return out.sort((a, b) => a.p - b.p);
}

// Where a teacher is in their day: { current, next, minsToNext, finished }
export function periodStatus(list, periods, nowMin) {
  const times = (item) => { const t = periods.find((x) => x.n === item.p); return t ? { start: toMin(t.start), end: toMin(t.end), t } : null; };
  const withTimes = list.map((item) => ({ ...item, ...times(item) })).filter((x) => x.t);
  const current = withTimes.find((x) => x.start <= nowMin && nowMin < x.end) || null;
  const next = withTimes.find((x) => x.start > nowMin) || null;
  return {
    current,
    next,
    minsToNext: next ? next.start - nowMin : null,
    finished: withTimes.filter((x) => x.end <= nowMin),
  };
}

// Periods that have ended but whose homework hasn't been posted (or marked "no homework") yet: unique class + subject
export function unposted(finished, postedKeys) {
  const seen = new Set();
  return finished.filter((x) => {
    const k = `${x.grade}|${x.key}`;
    if (postedKeys.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
