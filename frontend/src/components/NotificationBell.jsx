import { friendly } from '../utils/errors';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Bell, Megaphone, BookOpen, Clock, AlertTriangle, X, BellRing } from 'lucide-react';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import { useCollection } from '../services/db';
import { pushState, enablePush, disablePush, syncPush } from '../services/push';
import { useSchedule } from '../services/schedule';
import { isoDate, addDays, dayKey, nowMinutes, fmtTime, relDay, nextSchoolDay } from '../utils/dates';
import { teacherDay, periodStatus, unposted, slugSubject } from '../utils/diary';
import { timeAgo, isLive, postedAt } from './AnnouncementBanner';
import '../styles/motion.css';

/*
  The bell shows what needs attention, worked out live from the school's data:
    teachers: the class in session / next class, homework still to post, announcements
    parents:  new homework, homework due today or next school day, announcements
  Short alerts (a toast, and a desktop notification if allowed) appear only while the portal is open in a tab.
  Alerts that reach people when the portal is closed need a small server, which comes later.
*/

const useNow = (ms = 30000) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
};
const dayStartMs = (now) => new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
const ms = (t) => (t && t.toMillis ? t.toMillis() : 0);

function useAnnouncementItems(audience, grades, now) {
  const [rows, setRows] = useState({ all: [], mine: [] });
  useEffect(() => {
    const watch = (aud, key) => onSnapshot(
      query(collection(db, 'announcements'), where('audience', '==', aud)),
      (s) => setRows((r) => ({ ...r, [key]: s.docs.map((d) => ({ id: d.id, ...d.data() })) })),
      () => {}
    );
    const a = watch('all', 'all');
    const b = watch(audience, 'mine');
    return () => { a(); b(); };
  }, [audience]);
  return [...rows.all, ...rows.mine]
    .filter((a) => isLive(a, now.getTime()))
    .filter((a) => audience !== 'parents' || !a.grade || grades.includes(a.grade))
    .map((a) => ({ id: `ann:${a.id}`, type: a.priority === 'urgent' ? 'urgent' : 'announcement', title: a.title, text: a.body, time: postedAt(a) }));
}

/* ---------- what a teacher sees ---------- */
function useTeacherFeed(user, now) {
  const tt = useCollection('timetable');
  const tc = useCollection('teachers');
  const { periods } = useSchedule();
  const today = isoDate(now);
  const [hw, setHw] = useState([]);
  useEffect(() => onSnapshot(
    query(collection(db, 'homework'), where('date', '==', today)),
    (s) => setHw(s.docs.map((d) => d.data())),
    () => {}
  ), [today]);

  const me = tc.data.find((t) => t.uid === user.uid)
    || tc.data.find((t) => t.email && t.email.toLowerCase() === (user.email || '').toLowerCase());
  const myName = (me && me.name) || user.name;
  const day = dayKey(today);
  const list = day === 'Sun' ? [] : teacherDay(tt.data, myName, day);
  const nowMin = nowMinutes(now);
  const st = periodStatus(list, periods, nowMin);
  const posted = new Set(hw.map((d) => `${d.grade}|${d.subjectKey || slugSubject(d.subject)}`));
  const pending = unposted(st.finished, posted);
  const klass = (x) => `${x.grade}${x.section ? `-${x.section}` : ''}`;

  const status = [];
  if (st.current) status.push({ id: 'now', title: `In session: Period ${st.current.p}`, text: `${klass(st.current)} · ${st.current.subject} · until ${fmtTime(st.current.t.end)}` });
  if (st.next) status.push({ id: 'next', title: `Next: Period ${st.next.p}, in ${st.minsToNext} min`, text: `${klass(st.next)} · ${st.next.subject} · ${fmtTime(st.next.t.start)}` });
  if (!status.length) status.push({ id: 'idle', title: day === 'Sun' ? 'No school today' : list.length ? 'Your classes are finished for today' : 'You have no periods today', text: '' });

  const items = [
    ...pending.map((x) => ({
      id: `hw:${today}:${x.grade}:${x.key}`, type: 'reminder', go: 'diary',
      title: 'Homework not posted yet', text: `${klass(x)} · ${x.subject} (period ${x.p} has ended)`, time: dayStartMs(now) + x.end * 60000,
    })),
    ...useAnnouncementItems('teachers', [], now),
  ];

  const alerts = [];
  if (st.next && st.minsToNext <= 10) {
    alerts.push({ key: `start:${today}:${st.next.p}:${klass(st.next)}`, title: `Class starts in ${st.minsToNext} min`, text: `${klass(st.next)} · ${st.next.subject} · Period ${st.next.p}, ${fmtTime(st.next.t.start)}` });
  }
  pending.filter((x) => nowMin - x.end <= 20).forEach((x) => alerts.push({ key: `hw:${today}:${x.grade}:${x.key}`, title: 'Post today\'s homework', text: `${klass(x)} · ${x.subject}`, go: 'diary' }));
  return { status, items, alerts };
}

/* ---------- what a parent sees ---------- */
function useParentFeed(user, now) {
  const [kids, setKids] = useState([]);
  const [hw, setHw] = useState({});
  const mountedAt = useRef(Date.now());
  const today = isoDate(now);
  const dueNext = nextSchoolDay(today);

  useEffect(() => onSnapshot(
    query(collection(db, 'students'), where('parentUids', 'array-contains', user.uid)),
    (s) => setKids(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => {}
  ), [user.uid]);

  const grades = [...new Set(kids.map((k) => k.grade).filter(Boolean))].sort();
  const gradesKey = grades.join('|');
  useEffect(() => {
    const stops = [];
    (gradesKey ? gradesKey.split('|') : []).forEach((g) => {
      [['new', 'date', today], ['dueToday', 'dueDate', today], ['dueNext', 'dueDate', dueNext]].forEach(([kind, field, value]) => {
        stops.push(onSnapshot(
          query(collection(db, 'homework'), where('grade', '==', g), where(field, '==', value)),
          (s) => setHw((h) => ({ ...h, [`${g}|${kind}`]: s.docs.map((d) => ({ id: d.id, ...d.data() })) })),
          () => {}
        ));
      });
    });
    return () => stops.forEach((f) => f());
  }, [gradesKey, today, dueNext]);

  const items = [];
  const alerts = [];
  grades.forEach((g) => {
    const names = kids.filter((k) => k.grade === g).map((k) => (k.name || '').split(' ')[0]);
    const who = kids.length > 1 ? `${names.join(' & ')} · ` : '';
    (hw[`${g}|new`] || []).filter((d) => !d.none && d.text).forEach((d) => {
      const t = ms(d.updatedAt) || Date.now();
      items.push({ id: `hw:${d.id}:${t}`, type: 'homework', go: 'homework', title: `${who}New ${d.kind === 'test' ? 'test' : 'homework'} · ${d.subject}`, text: d.text, time: t });
      if (t > mountedAt.current) alerts.push({ key: `hw:${d.id}:${t}`, title: `New ${d.kind === 'test' ? 'test' : 'homework'} · ${d.subject}`, text: `${who}${d.text}`.slice(0, 120), go: 'homework' });
    });
    (hw[`${g}|dueToday`] || []).filter((d) => !d.none && d.text).forEach((d) => {
      items.push({ id: `due:${d.id}:${today}`, type: 'due', go: 'homework', title: `${who}${d.kind === 'test' ? 'Test' : 'Due'} today · ${d.subject}`, text: d.text, time: dayStartMs(now) });
    });
    (hw[`${g}|dueNext`] || []).filter((d) => !d.none && d.text).forEach((d) => {
      items.push({ id: `due:${d.id}:${today}`, type: 'due', go: 'homework', title: `${who}${d.kind === 'test' ? 'Test' : 'Due'} ${relDay(dueNext, today)} · ${d.subject}`, text: d.text, time: dayStartMs(now) });
    });
  });
  const ann = useAnnouncementItems('parents', grades, now);
  return { status: [], items: [...items, ...ann], alerts };
}

/* ---------- the bell itself ---------- */
const ICON = { announcement: Megaphone, urgent: AlertTriangle, homework: BookOpen, due: Clock, reminder: AlertTriangle };
const TONE = {
  announcement: 'bg-blue-50 text-blue-700', urgent: 'bg-red-50 text-red-600', homework: 'bg-emerald-50 text-emerald-700',
  due: 'bg-amber-50 text-amber-700', reminder: 'bg-amber-50 text-amber-700',
};

function BellView({ uid, user, status, items, alerts, now, onNavigate }) {
  const KEY = `ffss_seen_${uid}`;
  const [push, setPush] = useState('checking');
  const [pushBusy, setPushBusy] = useState(false);
  const [pushErr, setPushErr] = useState('');
  const [open, setOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [seen, setSeen] = useState(() => { try { return Number(localStorage.getItem(KEY) || 0); } catch { return 0; } });
  const [freshSince, setFreshSince] = useState(seen);
  const [desktop, setDesktop] = useState(() => {
    try { return typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem('ffss_desktop_alerts') === '1'; } catch { return false; }
  });
  const canAsk = typeof Notification !== 'undefined' && Notification.permission === 'default';
  const ref = useRef(null);
  const shown = useRef(new Set());

  const sorted = [...items].sort((a, b) => b.time - a.time).slice(0, 30);
  const unread = sorted.filter((i) => i.time > seen).length;

  const toggle = () => { if (!open) setFreshSince(seen); setOpen(!open); };

  // phone alerts: re-register this device quietly if they were already allowed, then work out the current state
  useEffect(() => { let live = true; syncPush(user).then(() => pushState()).then((s) => { if (live) setPush(s); }); return () => { live = false; }; }, [user.uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const turnOn = async () => { setPushBusy(true); setPushErr(''); try { await enablePush(user); setPush(await pushState()); } catch (x) { setPushErr(friendly(x)); } setPushBusy(false); };
  const turnOff = async () => { setPushBusy(true); setPushErr(''); try { await disablePush(); setPush(await pushState()); } catch (x) { setPushErr(friendly(x)); } setPushBusy(false); };

  // everything on the list counts as read a moment after the panel is opened, or as soon as it is closed
  useEffect(() => {
    if (!open) return undefined;
    const mark = () => { const n = Date.now(); setSeen(n); try { localStorage.setItem(KEY, String(n)); } catch { /* not remembered */ } };
    const t = setTimeout(mark, 1200);
    return () => { clearTimeout(t); mark(); };
  }, [open, KEY]);

  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  // a short alert for each new thing, once
  useEffect(() => {
    alerts.forEach((a) => {
      if (shown.current.has(a.key)) return;
      shown.current.add(a.key);
      try { if (sessionStorage.getItem(`ffss_toast_${a.key}`)) return; sessionStorage.setItem(`ffss_toast_${a.key}`, '1'); } catch { /* may toast again after a reload */ }
      setToasts((t) => [...t, { id: a.key, ...a }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== a.key)), 10000);
      if (document.hidden && desktop) {
        try { new Notification(a.title, { body: a.text, icon: '/logo.png', tag: a.key }); } catch { /* desktop alerts unavailable here */ }
      }
    });
  }, [alerts, desktop]);

  const enableDesktop = async () => {
    try {
      const r = await Notification.requestPermission();
      if (r === 'granted') { localStorage.setItem('ffss_desktop_alerts', '1'); setDesktop(true); }
    } catch { /* unsupported */ }
  };
  const go = (to) => { if (to && onNavigate) { onNavigate(to); setOpen(false); } };

  return (
    <>
      <div className="relative" ref={ref}>
        <button
          onClick={toggle} aria-haspopup="true" aria-expanded={open}
          aria-label={`Notifications${unread ? `, ${unread} new` : ''}`}
          className="relative grid h-10 w-10 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 active:scale-95"
        >
          <Bell size={20} />
          {unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
        </button>

        {open && (
          <div role="dialog" aria-label="Notifications" className="anim-menu fixed inset-x-3 top-[72px] z-30 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[24rem]">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="font-semibold text-slate-900">Notifications</div>
              {canAsk && !desktop && (
                <button onClick={enableDesktop} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"><BellRing size={13} /> Desktop alerts</button>
              )}
              {desktop && <span className="text-xs text-slate-400">Desktop alerts on</span>}
            </div>

            <div className="max-h-[65vh] overflow-y-auto">
              {status.length > 0 && (
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
                  {status.map((s) => (
                    <div key={s.id} className="flex items-start gap-3 py-1">
                      <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700"><Clock size={14} /></div>
                      <div className="min-w-0"><div className="text-sm font-semibold text-slate-800">{s.title}</div>{s.text && <div className="text-xs text-slate-500">{s.text}</div>}</div>
                    </div>
                  ))}
                </div>
              )}

              {sorted.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-slate-400">You're all caught up.</div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {sorted.map((i) => {
                    const Icon = ICON[i.type] || Megaphone;
                    const fresh = i.time > freshSince;
                    return (
                      <li key={i.id}>
                        <button onClick={() => go(i.go)} className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${i.go ? 'cursor-pointer' : 'cursor-default'}`}>
                          <div className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${TONE[i.type] || TONE.announcement}`}><Icon size={15} /></div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-slate-800">{i.title}</span>
                              {fresh && <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" aria-label="New" />}
                            </div>
                            {i.text && <div className="line-clamp-2 break-words text-xs text-slate-500">{i.text}</div>}
                            {i.type !== 'due' && <div className="mt-0.5 text-[11px] text-slate-400">{timeAgo(i.time, now.getTime())}</div>}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="border-t border-slate-100 px-4 py-3 text-xs">
              {push === 'on' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-600"><BellRing size={13} /> Phone alerts are on</span>
                  <button className="font-semibold text-slate-500 hover:text-slate-800" disabled={pushBusy} onClick={turnOff}>Turn off</button>
                </div>
              )}
              {push === 'off' && (
                <button className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b1f4d] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#143273] active:scale-[0.98] disabled:opacity-50" disabled={pushBusy} onClick={turnOn}>
                  <BellRing size={14} /> {pushBusy ? 'Turning on…' : 'Turn on phone alerts'}
                </button>
              )}
              {push === 'denied' && <p className="text-amber-600">Alerts are blocked for this site. Allow notifications in your browser settings, then come back here.</p>}
              {push === 'ios-install' && <p className="text-slate-500">On iPhone: tap Share, then "Add to Home Screen", and open the app from there to turn on phone alerts.</p>}
              {push === 'unsupported' && <p className="text-slate-400">This browser can't show phone alerts. Alerts appear while this page is open in a tab.</p>}
              {(push === 'unconfigured' || push === 'checking') && <p className="text-slate-400">Alerts appear while this page is open in a tab.</p>}
              {pushErr && <p className="mt-2 text-red-600">{pushErr}</p>}
            </div>
          </div>
        )}
      </div>

      {createPortal(
        <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
          {toasts.map((t) => (
            <div key={t.id} role="status" className="anim-pop pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
              <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700"><Bell size={15} /></div>
              <button className="min-w-0 flex-1 text-left" onClick={() => { go(t.go); setToasts((x) => x.filter((y) => y.id !== t.id)); }}>
                <div className="text-sm font-semibold text-slate-800">{t.title}</div>
                <div className="text-xs text-slate-500">{t.text}</div>
              </button>
              <button aria-label="Dismiss" className="rounded-md p-1 text-slate-400 hover:bg-slate-100" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}><X size={14} /></button>
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}

function TeacherBell({ user, onNavigate }) {
  const now = useNow();
  const feed = useTeacherFeed(user, now);
  return <BellView uid={user.uid} user={user} now={now} onNavigate={onNavigate} {...feed} />;
}
function ParentBell({ user, onNavigate }) {
  const now = useNow();
  const feed = useParentFeed(user, now);
  return <BellView uid={user.uid} user={user} now={now} onNavigate={onNavigate} {...feed} />;
}

export default function NotificationBell({ onNavigate }) {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'teacher') return <TeacherBell user={user} onNavigate={onNavigate} />;
  if (user.role === 'parent') return <ParentBell user={user} onNavigate={onNavigate} />;
  return null;
}
