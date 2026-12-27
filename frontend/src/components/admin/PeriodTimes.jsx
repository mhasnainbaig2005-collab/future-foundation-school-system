import { friendly } from '../../utils/errors';
import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Clock, Save, ChevronDown } from 'lucide-react';
import { db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { useSchedule } from '../../services/schedule';
import { fmtTime, toMin } from '../../utils/dates';
import { inp, btn, card } from './ui';

export default function PeriodTimes() {
  const { user } = useAuth();
  const { periods, saved } = useSchedule();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(periods);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => { setDraft(periods); }, [periods]);

  const set = (i, k, v) => setDraft(draft.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  const problem = draft.reduce((found, p, i) => {
    if (found) return found;
    if (!p.start || !p.end) return `Period ${p.n} needs a start and an end time.`;
    if (toMin(p.end) <= toMin(p.start)) return `Period ${p.n} must end after it starts.`;
    if (i > 0 && toMin(p.start) < toMin(draft[i - 1].end)) return `Period ${p.n} starts before period ${draft[i - 1].n} ends.`;
    return null;
  }, null);

  const save = async () => {
    if (problem) return setMsg({ ok: false, text: problem });
    setBusy(true);
    setMsg(null);
    try {
      await setDoc(doc(db, 'settings', 'schedule'), { periods: draft, updatedAt: serverTimestamp(), updatedBy: user.uid });
      setMsg({ ok: true, text: 'Period times saved.' });
    } catch (x) { setMsg({ ok: false, text: friendly(x) }); }
    setBusy(false);
  };

  return (
    <div className={`${card} mb-6 overflow-hidden`}>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-slate-50" aria-expanded={open}>
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Clock size={18} /></div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-slate-900">Period times</div>
          <div className="truncate text-xs text-slate-500">
            {periods.map((p) => `P${p.n} ${fmtTime(p.start)}`).join(' · ')}
          </div>
        </div>
        {!saved && <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 sm:inline">Suggested, not saved yet</span>}
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="border-t border-slate-100 p-4 animate-in fade-in slide-in-from-top-2 duration-300">
          <p className="mb-3 text-sm text-slate-500">Teachers get "next class" reminders and homework prompts from these times. Set them to match your bell schedule.</p>
          
          {/* UI FIX: xl:grid-cols-4 and grid-cols-[1fr_auto_1fr] for time input shrinking */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {draft.map((p, i) => (
              <div key={p.n} className="rounded-xl border border-slate-200 p-3 transition-colors hover:border-slate-300">
                <div className="mb-2 text-xs font-semibold text-slate-500">Period {p.n}</div>
                
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                  <input 
                    type="time" 
                    className={`${inp} !px-2 min-w-0`} 
                    value={p.start} 
                    onChange={(e) => set(i, 'start', e.target.value)} 
                    aria-label={`Period ${p.n} start`} 
                  />
                  <span className="text-slate-400">–</span>
                  <input 
                    type="time" 
                    className={`${inp} !px-2 min-w-0`} 
                    value={p.end} 
                    onChange={(e) => set(i, 'end', e.target.value)} 
                    aria-label={`Period ${p.n} end`} 
                  />
                </div>
              </div>
            ))}
          </div>

          {msg && <p className={`mt-3 text-sm font-medium animate-in fade-in ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.text}</p>}
          {!msg && problem && <p className="mt-3 text-sm font-medium text-amber-600 animate-in fade-in">{problem}</p>}
          <button className={`${btn} mt-4`} disabled={busy || !!problem} onClick={save}><Save size={16} /> {busy ? 'Saving…' : 'Save period times'}</button>
        </div>
      )}
    </div>
  );
}