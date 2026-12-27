import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '../utils/theme';

const OPTIONS = [['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'System', Monitor]];
const NEXT = { light: 'dark', dark: 'system', system: 'light' };
const LABEL = { light: 'Light', dark: 'Dark', system: 'System' };

// compact = one round button that cycles Light, Dark, System (used on the login page)
export default function ThemeSwitch({ compact = false }) {
  const [pref, setPref] = useTheme();

  if (compact) {
    const Icon = pref === 'dark' ? Moon : pref === 'light' ? Sun : Monitor;
    return (
      <button
        onClick={() => setPref(NEXT[pref])}
        aria-label={`Theme: ${LABEL[pref]}. Click to change`}
        title={`Theme: ${LABEL[pref]} (click to change)`}
        className="grid h-10 w-10 place-items-center rounded-xl text-gray-300 transition hover:bg-white/10 hover:text-white active:scale-95"
      >
        <Icon size={18} />
      </button>
    );
  }

  return (
    <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
      {OPTIONS.map(([value, label, Icon]) => (
        <button
          key={value}
          role="radio"
          aria-checked={pref === value}
          onClick={() => setPref(value)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${pref === value ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'}`}
        >
          <Icon size={14} /> {label}
        </button>
      ))}
    </div>
  );
}
