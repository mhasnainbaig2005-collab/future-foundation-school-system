import { collection, doc, getDocs, query, where, writeBatch, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from './firebase';

/*
  Everything a parent can read about a child (the student record, fee vouchers, attendance, published results)
  carries the parent's UID. So linking or unlinking a parent has to update all of it, not just the student record.
  Returns how many records were updated.
*/
async function touch(uid, studentId, link) {
  const mark = link ? arrayUnion(uid) : arrayRemove(uid);
  const refs = [doc(db, 'students', studentId)];
  for (const col of ['fees', 'attendance']) {
    const s = await getDocs(query(collection(db, col), where('studentId', '==', studentId)));
    s.forEach((d) => refs.push(d.ref));
  }
  // exam results only carry a parent once they are published, so linking adds the parent to published ones only
  const r = await getDocs(link
    ? query(collection(db, 'reports'), where('studentId', '==', studentId), where('published', '==', true))
    : query(collection(db, 'reports'), where('studentId', '==', studentId)));
  r.forEach((d) => refs.push(d.ref));
  for (let i = 0; i < refs.length; i += 400) {
    const b = writeBatch(db);
    refs.slice(i, i + 400).forEach((ref) => b.update(ref, { parentUids: mark }));
    await b.commit();
  }
  return refs.length - 1;
}

export const linkParentToStudent = (uid, studentId) => touch(uid, studentId, true);
export const unlinkParentFromStudent = (uid, studentId) => touch(uid, studentId, false);
