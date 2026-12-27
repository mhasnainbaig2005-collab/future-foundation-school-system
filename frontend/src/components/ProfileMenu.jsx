import { friendly } from '../utils/errors';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, LogOut, UserRound, X, Save } from 'lucide-react';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import '../styles/motion.css';
import ThemeSwitch from './ThemeSwitch';
import { useCollection } from '../services/db';

// Label, badge colour and a one-line "what can I do" for every role
const ROLE = {
  admin: { label: 'Owner', chip: 'bg-amber-100 text-amber-800', blurb: 'Full access. Only you can delete records, assign roles and approve staff.' },
  principal: { label: 'Principal', chip: 'bg-blue-100 text-blue-800', blurb: 'Manage students, staff, timetable and fee vouchers, and approve parent requests.' },
  teacher: { label: 'Teacher', chip: 'bg-emerald-100 text-emerald-800', blurb: 'Mark attendance, grade exams and view your timetable.' },
  parent: { label: 'Parent', chip: 'bg-violet-100 text-violet-800', blurb: "View your children's fees, attendance and results." },
};
const roleInfo = (role) => ROLE[role] || { label: role || 'Member', chip: 'bg-slate-100 text-slate-700', blurb: '' };
const initials = (name) => (name || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

const RoleChip = ({ role }) => {
  const r = roleInfo(role);
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${r.chip}`}>{r.label}</span>;
};

const Section = ({ title, children }) => (
  <div className="mt-5">
    <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</div>
    {children}
  </div>
);

/* Teacher: their entry in the Staff list */
function TeacherInfo({ user }) {
  const tc = useCollection('teachers');
  const me = tc.data.find((t) => t.uid === user.uid)
    || tc.data.find((t) => t.email && t.email.toLowerCase() === (user.email || '').toLowerCase());
  if (!me) return null;
  return (
    <Section title="Staff record">
      <div className="rounded-xl border border-slate-200 p-3 text-sm">
        <div className="flex justify-between"><span className="text-slate-500">Name in timetable</span><b className="text-slate-800">{me.name}</b></div>
        <div className="mt-1 flex justify-between"><span className="text-slate-500">Subject</span><b className="text-slate-800">{me.subject || '—'}</b></div>
      </div>
    </Section>
  );
}

/* Parent: the children linked to this account */
function Children({ user }) {
  const [kids, setKids] = useState(null);
  useEffect(() => onSnapshot(
    query(collection(db, 'students'), where('parentUids', 'array-contains', user.uid)),
    (s) => setKids(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => setKids([])
  ), [user.uid]);

  return (
    <Section title="My children">
      {kids === null ? <p className="text-sm text-slate-400">Loading…</p>
        : kids.length === 0 ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">No children are linked to your account yet. Please contact the school office.</p>
        : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {kids.map((k) => (
              <li key={k.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span className="font-medium text-slate-800">{k.name}</span>
                <span className="text-xs text-slate-500">{k.grade || '—'}{k.rollNo ? ` · #${k.rollNo}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
    </Section>
  );
}

function ProfileModal({ onClose }) {
  const { user, refresh } = useAuth();
  const r = roleInfo(user.role);
  const [name, setName] = useState(user.name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const dirty = name.trim() !== (user.name || '') || phone.trim() !== (user.phone || '');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setMsg({ ok: false, text: 'Name cannot be empty.' });
    setBusy(true);
    setMsg(null);
    try {
      // Rules only let you change these two fields on your own account, never your role
      await updateDoc(doc(db, 'users', user.uid), { displayName: name.trim(), phone: phone.trim() });
      await refresh();
      setMsg({ ok: true, text: 'Profile updated.' });
    } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy(false);
  };

  const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-[#0b1f4d] focus:ring-4 focus:ring-[#0b1f4d]/10';

  return (
    <div className="anim-fade fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div role="dialog" aria-label="My profile" className="anim-pop w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#0b1f4d] text-lg font-bold text-white">{initials(user.name)}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg font-bold text-slate-900">{user.name}</div>
            <div className="truncate text-sm text-slate-500">{user.email}</div>
            <div className="mt-1"><RoleChip role={user.role} /></div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
        </div>

        {r.blurb && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{r.blurb}</p>}

        <form onSubmit={save} className="mt-5 space-y-3">
          <label className="block text-sm"><span className="mb-1 block text-xs font-semibold text-slate-500">Full name</span>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
          <label className="block text-sm"><span className="mb-1 block text-xs font-semibold text-slate-500">Phone / WhatsApp</span>
            <input className={field} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx xxxxxxx" maxLength={30} /></label>
          <label className="block text-sm"><span className="mb-1 block text-xs font-semibold text-slate-500">Email (from Google, cannot be changed)</span>
            <input className={`${field} bg-slate-50 text-slate-500`} value={user.email || ''} disabled /></label>
          {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.text}</p>}
          <button disabled={busy || !dirty} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b1f4d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#143273] disabled:opacity-50">
            <Save size={16} /> {busy ? 'Saving…' : 'Save changes'}
          </button>
        </form>

        {user.role === 'teacher' && <TeacherInfo user={user} />}
        {user.role === 'parent' && <Children user={user} />}
      </div>
    </div>
  );
}

export default function ProfileMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const ref = useRef(null);

  // Close the dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  if (!user) return null;
  const r = roleInfo(user.role);

  return (
    <>
      <div className="relative" ref={ref}>
        <button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}
          className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 shadow-sm transition hover:bg-slate-50">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#0b1f4d] text-xs font-bold text-white">{initials(user.name)}</span>
          <span className="hidden text-left leading-tight sm:block">
            <span className="block max-w-[140px] truncate text-sm font-semibold text-slate-800">{user.name}</span>
            <span className="block text-[11px] font-medium text-slate-500">{r.label}</span>
          </span>
          <ChevronDown size={16} className={`text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div role="menu" className="anim-menu absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center gap-3 border-b border-slate-100 p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#0b1f4d] text-sm font-bold text-white">{initials(user.name)}</span>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900">{user.name}</div>
                <div className="truncate text-xs text-slate-500">{user.email}</div>
                <div className="mt-1"><RoleChip role={user.role} /></div>
              </div>
            </div>
            <div className="border-b border-slate-100 px-4 py-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Appearance</div>
              <ThemeSwitch />
            </div>
            <div className="p-2">
              <button role="menuitem" onClick={() => { setOpen(false); setShowProfile(true); }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100">
                <UserRound size={16} /> My profile
              </button>
              <button role="menuitem" onClick={logout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50">
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Rendered at the page level so the sticky/blurred header can't trap the overlay */}
      {showProfile && createPortal(<ProfileModal onClose={() => setShowProfile(false)} />, document.body)}
    </>
  );
}
