import { friendlyText } from '../../utils/errors';

export const GRADES = ['Nursery', 'Prep', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'];

// Upgraded smooth transitions and hover states
export const inp = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-all duration-200 hover:border-slate-300 focus:border-[#0b1f4d] focus:ring-4 focus:ring-[#0b1f4d]/10 disabled:bg-slate-50 disabled:text-slate-400';
export const btn = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b1f4d] px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-[#0b1f4d]/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#143273] hover:shadow-md hover:shadow-[#0b1f4d]/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f4d] focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';
export const ghost = 'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.97]';
export const card = 'rounded-2xl border border-slate-200/70 bg-white shadow-[0_8px_30px_rgba(11,31,77,0.04)] transition-all duration-200';
export const money = (n) => 'Rs ' + Number(n || 0).toLocaleString('en-PK');

export const Head = ({ title, sub, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4">
    <div>
      <h2 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{sub}</p>
    </div>
    {children}
  </div>
);

export const Err = ({ msg }) =>
  msg ? (
    <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 animate-in fade-in slide-in-from-top-2">
      <span>⚠️ {friendlyText(msg)}</span>
    </div>
  ) : null;

export const Skeleton = ({ className }) => (
  <div className={`animate-pulse rounded-xl bg-slate-200/60 ${className}`} />
);

export const Empty = ({ text }) => (
  <div className="flex flex-col items-center justify-center py-16 text-center">
    <div className="mb-3 rounded-full bg-slate-50 p-4">
      <svg className="h-8 w-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
      </svg>
    </div>
    <p className="text-sm font-medium text-slate-600">{text}</p>
  </div>
);