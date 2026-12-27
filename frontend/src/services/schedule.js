import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

// Suggested times (8:00 to 1:30, with a short break after period 3). The owner confirms or changes them in the Timetable tab.
export const DEFAULT_PERIODS = [
  { n: 1, start: '08:00', end: '08:45' },
  { n: 2, start: '08:45', end: '09:30' },
  { n: 3, start: '09:30', end: '10:15' },
  { n: 4, start: '10:30', end: '11:15' },
  { n: 5, start: '11:15', end: '12:00' },
  { n: 6, start: '12:00', end: '12:45' },
  { n: 7, start: '12:45', end: '13:30' },
];

// { periods, saved } where saved is false until the owner has saved their own times
export function useSchedule() {
  const [state, setState] = useState({ periods: DEFAULT_PERIODS, saved: false });
  useEffect(() => onSnapshot(
    doc(db, 'settings', 'schedule'),
    (s) => {
      const p = s.exists() && Array.isArray(s.data().periods) && s.data().periods.length === 7 ? s.data().periods : null;
      setState({ periods: p || DEFAULT_PERIODS, saved: !!p });
    },
    (e) => console.error('Period times unavailable:', e.message)
  ), []);
  return state;
}
