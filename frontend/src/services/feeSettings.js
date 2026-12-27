import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

// The school's fee structure: { byGrade: { 'Class 5': 3000, ... }, extras: [{ name, byGrade }], lateFee, dueDay, lastBatch, hasStructure, loaded }
export function useFeeSettings() {
  const [s, setS] = useState({ byGrade: {}, extras: [], lateFee: 0, dueDay: 10, lastBatch: null, hasStructure: false, loaded: false });
  useEffect(() => onSnapshot(
    doc(db, 'settings', 'fees'),
    (snap) => {
      const d = snap.exists() ? snap.data() : {};
      const byGrade = d.byGrade && typeof d.byGrade === 'object' ? d.byGrade : {};
      const extras = Array.isArray(d.extras) ? d.extras.filter((h) => h && h.name) : [];
      setS({ byGrade, extras, lateFee: Number(d.lateFee) || 0, dueDay: Number(d.dueDay) || 10, lastBatch: d.lastBatch || null, hasStructure: Object.values(byGrade).some((v) => Number(v) > 0), loaded: true });
    },
    (e) => { console.error('Fee settings unavailable:', e.message); setS((x) => ({ ...x, loaded: true })); }
  ), []);
  return s;
}
