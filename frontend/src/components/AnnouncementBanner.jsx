import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Megaphone, AlertTriangle, X } from 'lucide-react';
import { db } from '../services/firebase';
import '../styles/motion.css';

const KEY = 'ffss_dismissed_announcements';
const readDismissed = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

export const AUDIENCE = { all: 'Everyone', teachers: 'Teachers', parents: 'Parents' };
export const isLive = (a, now = Date.now()) => { const exp = a.expiresAt?.toMillis?.(); return !exp || exp > now; };
export const postedAt = (a) => a.createdAt?.toMillis?.() || Date.now();

export function timeAgo(ms, now = Date.now()) {
  const m = Math.max(0, Math.round((now - ms) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// One notice. Urgent ones stay put (no dismiss button) until they expire.
export function AnnouncementCard({ a, onDismiss }) {
  const urgent = a.priority === 'urgent';
  const exp = a.expiresAt?.toMillis?.();
  return (
    <div role={urgent ? 'alert' : 'status'} className={`anim-up flex gap-3 rounded-2xl border p-4 ${urgent ? 'border-red-200 bg-red-50' : 'border-blue-100 bg-blue-50'}`}>
      <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${urgent ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-700'}`}>
        {urgent ? <AlertTriangle size={18} /> : <Megaphone size={18} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className={`font-semibold ${urgent ? 'text-red-700' : 'text-blue-800'}`}>
          {urgent && <span className="mr-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Urgent</span>}
          {a.title}
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{a.body}</p>
        <div className="mt-2 text-xs text-slate-400">
          Posted {timeAgo(postedAt(a))}{a.createdByName ? ` by ${a.createdByName}` : ''}
          {exp ? ` · until ${new Date(exp).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}
        </div>
      </div>
      {onDismiss && !urgent && (
        <button onClick={onDismiss} aria-label="Dismiss" className="h-8 w-8 shrink-0 rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
          <X size={16} className="mx-auto" />
        </button>
      )}
    </div>
  );
}

/*
  Live notices for one audience ("teachers" or "parents"), plus everything posted for "all".
  Parents also pass the classes their children are in, so notices aimed at one class only reach those parents.
  Expired notices disappear on their own. People can dismiss normal notices (remembered on this device).
*/
export default function AnnouncementBanner({ audience, grades = [] }) {
  const [rows, setRows] = useState({ all: [], mine: [] });
  const [dismissed, setDismissed] = useState(readDismissed);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const watch = (aud, key) => onSnapshot(
      query(collection(db, 'announcements'), where('audience', '==', aud)),
      (s) => setRows((r) => ({ ...r, [key]: s.docs.map((d) => ({ id: d.id, ...d.data() })) })),
      (e) => console.error('Announcements unavailable:', e.message)
    );
    const stopAll = watch('all', 'all');
    const stopMine = watch(audience, 'mine');
    return () => { stopAll(); stopMine(); };
  }, [audience]);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t); }, []);

  const dismiss = (id) => {
    const next = [...dismissed, id];
    setDismissed(next);
    try { localStorage.setItem(KEY, JSON.stringify(next.slice(-200))); } catch { /* storage unavailable, it just comes back next visit */ }
  };

  const shown = [...rows.all, ...rows.mine]
    .filter((a) => isLive(a, now))
    .filter((a) => audience !== 'parents' || !a.grade || grades.includes(a.grade))
    .filter((a) => a.priority === 'urgent' || !dismissed.includes(a.id))
    .sort((a, b) => (b.priority === 'urgent') - (a.priority === 'urgent') || postedAt(b) - postedAt(a));

  if (shown.length === 0) return null;
  return (
    <div className="mb-5 space-y-3">
      {shown.map((a, i) => (
        <div key={a.id} style={{ '--i': i }}><AnnouncementCard a={a} onDismiss={() => dismiss(a.id)} /></div>
      ))}
    </div>
  );
}
