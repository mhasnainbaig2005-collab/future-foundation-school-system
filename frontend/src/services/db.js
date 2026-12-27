import { useEffect, useState } from 'react';
import { collection, doc, addDoc, updateDoc, getDoc, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db, auth } from './firebase';

// Live-subscribe to a collection: { data: [{id, ...fields}], err }
export function useCollection(name) {
  const [data, setData] = useState([]);
  const [err, setErr] = useState(null);
  useEffect(
    () => onSnapshot(
      collection(db, name),
      (s) => { setData(s.docs.map((d) => ({ id: d.id, ...d.data() }))); setErr(null); },
      (e) => setErr(e.message)
    ),
    [name]
  );
  return { data, err };
}

export const add = (n, d) => addDoc(collection(db, n), { ...d, createdAt: serverTimestamp() });
export const upd = (n, id, d) => updateDoc(doc(db, n, id), d);

/* ---------- Deleting, with a safety net ----------
   Every delete in the app goes through deleteLogged. It copies the records into the Activity log
   (visible to the owner, who can restore them) and deletes them in one all-or-nothing step. */

const NOUN = {
  students: 'student', teachers: 'staff member', fees: 'fee voucher', attendance: 'attendance record',
  staffAttendance: 'staff attendance record', reports: 'exam result', announcements: 'announcement', timetable: 'timetable', homework: 'homework entry',
};
// Only these can be put back with one click (announcements are re-posted instead)
export const RESTORABLE = ['students', 'teachers', 'fees', 'attendance', 'staffAttendance', 'reports', 'timetable', 'homework'];

// A short human description of one record, for the Activity log
export function describe(col, d = {}) {
  switch (col) {
    case 'students': return `${d.name || 'Student'}${d.grade ? ` (${d.grade})` : ''}`;
    case 'teachers': return d.name || 'Staff member';
    case 'fees': return `${d.voucherNo || 'Voucher'}: ${d.studentName || ''}, ${d.month || ''} ${d.year || ''}`.trim();
    case 'attendance': return `${d.studentName || d.studentId || 'Student'}, ${d.date || ''}`.trim();
    case 'staffAttendance': return `${d.staffName || d.staffId || 'Staff'}, ${d.date || ''}`.trim();
    case 'reports': return `${d.studentName || d.studentId || 'Student'}, ${d.exam || ''} · ${d.subject || ''}`.trim();
    case 'announcements': return d.title || 'Announcement';
    case 'homework': return `${d.grade || ''} · ${d.subject || ''}, ${d.date || ''}`.trim();
    default: return '';
  }
}

// opts.only(data): re-checks each record at the moment of deleting, so a stale screen can never remove the wrong one
export async function deleteLogged(col, ids, context = '', opts = {}) {
  const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, col, id))));
  const items = snaps.filter((s) => s.exists() && (!opts.only || opts.only(s.data()))).map((s) => ({ id: s.id, data: s.data() }));
  const who = auth.currentUser;
  const noun = NOUN[col] || col;
  for (let i = 0; i < items.length; i += 200) {
    const part = items.slice(i, i + 200);
    const b = writeBatch(db);
    b.set(doc(collection(db, 'auditLog')), {
      action: 'delete',
      collection: col,
      count: part.length,
      summary: part.length === 1
        ? `Deleted ${noun}: ${describe(col, part[0].data)}`
        : `Deleted ${part.length} ${noun}s${context ? ` (${context})` : ''}`,
      items: part,
      restorable: RESTORABLE.includes(col),
      by: who ? who.uid : '',
      byName: who ? (who.displayName || who.email || '') : '',
      at: serverTimestamp(),
    });
    part.forEach((it) => b.delete(doc(db, col, it.id)));
    await b.commit();
  }
  return items.length;
}

export const del = (n, id) => deleteLogged(n, [id]);
