import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, deleteDoc, addDoc, where } from 'firebase/firestore';
import { db, auth } from './firebase';
import { unlinkParentFromStudent } from './links';

const lower = (s) => String(s || '').trim().toLowerCase();
const me = () => (auth.currentUser ? auth.currentUser.uid : '');

// Every account record that belongs to this person: by account id, and by email as a fallback for staff added by hand
async function findAccounts({ uid, email }) {
  const found = new Map();
  if (uid) { const s = await getDoc(doc(db, 'users', uid)); if (s.exists()) found.set(uid, s.data()); }
  for (const e of new Set([String(email || '').trim(), lower(email)])) {
    if (!e) continue;
    const s = await getDocs(query(collection(db, 'users'), where('email', '==', e)));
    s.forEach((d) => found.set(d.id, d.data()));
  }
  return [...found.entries()].map(([id, data]) => ({ id, ...data }));
}

/*
  Takes away a person's access. Their role becomes "revoked" (so the rules refuse everything and they cannot
  simply register again), their pending request and registered phones are removed, and a parent is unlinked
  from their children. The owner account is never touched. Returns how many accounts were revoked.
*/
export async function revokeAccess({ uid, email }) {
  const accounts = await findAccounts({ uid, email });
  let revoked = 0;
  for (const a of accounts) {
    if (a.role === 'admin') continue;
    if (a.role !== 'revoked') {
      await setDoc(doc(db, 'users', a.id), {
        role: 'revoked', previousRole: a.role || '', email: a.email || '', displayName: a.displayName || '',
        revokedAt: serverTimestamp(), revokedBy: me(),
      });
      revoked += 1;
    }
    if (a.role === 'parent') {
      const kids = await getDocs(query(collection(db, 'students'), where('parentUids', 'array-contains', a.id)));
      for (const k of kids.docs) await unlinkParentFromStudent(a.id, k.id);
    }
    try { await deleteDoc(doc(db, 'accessRequests', a.id)); } catch { /* there was none */ }
    const tokens = await getDocs(query(collection(db, 'pushTokens'), where('uid', '==', a.id)));
    for (const t of tokens.docs) await deleteDoc(t.ref);
  }
  return revoked;
}

// Gives a removed person access again, as the chosen role. Staff get a staff-list entry back if they have none.
export async function restoreAccess({ uid, role }) {
  const s = await getDoc(doc(db, 'users', uid));
  const d = s.exists() ? s.data() : {};
  await setDoc(doc(db, 'users', uid), { role, email: d.email || '', displayName: d.displayName || '', restoredAt: serverTimestamp(), restoredBy: me() });
  if (role === 'teacher' || role === 'principal') {
    const has = await getDocs(query(collection(db, 'teachers'), where('uid', '==', uid)));
    if (has.docs.length === 0) await addDoc(collection(db, 'teachers'), { name: d.displayName || d.email || '', email: d.email || '', uid, subject: '', createdAt: serverTimestamp() });
  }
}
