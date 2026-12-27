import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import ProfileMenu from './ProfileMenu';
import NotificationBell from './NotificationBell';
import '../styles/motion.css';

const KEY = 'ffss_sidebar_collapsed';
const readCollapsed = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

const STEP = 52;

export default function AppShell({ eyebrow, nav, active, onNavigate, footer = [], children }) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawer, setDrawer] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const idx = Math.max(0, nav.findIndex((n) => n.id === active));

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* storage unavailable */ }
  };
  const onMenuButton = () => (isDesktop() ? toggleCollapsed() : setDrawer(true));

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); onMenuButton(); }
      if (e.key === 'Escape') setDrawer(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawer]);

  const labelCls = `whitespace-nowrap text-left transition-opacity duration-200 ${collapsed ? 'lg:opacity-0' : ''}`;
  const tip = (label) => collapsed && (
    <span role="tooltip" className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 lg:block">{label}</span>
  );

  return (
    // FIX 1: h-screen and overflow-hidden on the parent container
    <div className="flex h-screen overflow-hidden bg-[#f4f6fb]">
      <div
        onClick={() => setDrawer(false)}
        className={`fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden ${drawer ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-gradient-to-b from-[#0b1f4d] to-[#071333] text-white shadow-2xl transition-[transform,width] duration-300 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shadow-none ${collapsed ? 'lg:w-20' : 'lg:w-72'} ${drawer ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-[84px] shrink-0 items-center gap-3 overflow-hidden px-[18px]">
          <img src="/logo.png" alt="Future Foundation School" className="h-11 w-11 shrink-0 rounded-full object-cover shadow-lg shadow-black/30 ring-2 ring-white/20" />
          <div className={`whitespace-nowrap leading-tight transition-opacity duration-200 ${collapsed ? 'lg:opacity-0' : ''}`}>
            <div className="font-bold tracking-tight">Future Foundation</div>
            <div className="text-xs text-blue-200/70">School System · Dhamial</div>
          </div>
          <button className="ml-auto rounded-lg p-1 text-blue-100/80 hover:bg-white/10 lg:hidden" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={20} /></button>
        </div>

        {/* FIX 2: Added overflow-y-auto to the nav so the sidebar links can scroll */}
        <nav className="relative flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-2 custom-scrollbar" aria-label="Main">
          <span
            aria-hidden
            className="pointer-events-none absolute left-4 right-4 top-2 h-12 rounded-xl bg-white/10 ring-1 ring-white/10 transition-transform duration-300 ease-out"
            style={{ transform: `translateY(${idx * STEP}px)` }}
          >
            <span className="absolute left-0 top-3 h-6 w-[3px] rounded-r-full bg-amber-300" />
          </span>

          {nav.map(({ id, label, icon: Icon, badge }) => {
            const on = id === active;
            return (
              <div key={id} className="group relative">
                <button
                  onClick={() => { onNavigate(id); setDrawer(false); }}
                  aria-current={on ? 'page' : undefined}
                  className={`relative z-10 flex h-12 w-full items-center gap-3 overflow-hidden rounded-xl px-[15px] text-sm font-medium transition-colors ${on ? 'text-white' : 'text-blue-100/70 hover:bg-white/5 hover:text-white'}`}
                >
                  <Icon size={18} className={`shrink-0 transition-colors ${on ? 'text-amber-300' : ''}`} />
                  <span className={`flex-1 ${labelCls}`}>{label}</span>
                  {badge > 0 && (
                    <>
                      <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1.5 text-xs font-bold text-[#0b1f4d] ${collapsed ? 'lg:hidden' : ''}`}>{badge}</span>
                      {collapsed && <span className="absolute right-2 top-2 hidden h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[#0b1f4d] lg:block" />}
                    </>
                  )}
                </button>
                {tip(label)}
              </div>
            );
          })}
        </nav>

        {footer.length > 0 && (
          <div className="flex flex-col gap-1 px-4 pb-4">
            {footer.map(({ to, label, icon: Icon }) => (
              <div key={to} className="group relative">
                <Link to={to} className="flex h-12 w-full items-center gap-3 overflow-hidden rounded-xl border border-white/10 px-[14px] text-sm font-medium text-blue-100/80 transition-colors hover:bg-white/5 hover:text-white">
                  <Icon size={18} className="shrink-0" />
                  <span className={labelCls}>{label}</span>
                </Link>
                {tip(label)}
              </div>
            ))}
          </div>
        )}
      </aside>

      {/* FIX 3: flex-col and overflow-hidden to force the main tag to scroll */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className={`sticky top-0 z-20 flex shrink-0 items-center gap-3 border-b border-slate-200/70 bg-white/80 px-4 py-4 backdrop-blur transition-shadow duration-300 sm:px-8 ${scrolled ? 'shadow-[0_4px_20px_rgba(11,31,77,0.08)]' : ''}`}>
          <button
            onClick={onMenuButton}
            aria-label="Toggle menu"
            title="Toggle menu (Ctrl+B)"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 active:scale-95"
          >
            <Menu size={22} />
          </button>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold uppercase tracking-wider text-amber-600">{eyebrow}</div>
            <div className="truncate text-sm text-slate-500">{today}</div>
          </div>
          <div className="ml-auto flex items-center gap-1"><NotificationBell onNavigate={onNavigate} /><ProfileMenu /></div>
        </header>

        {/* FIX 4: flex-1 overflow-y-auto allows this specific block to scroll smoothly */}
        <main className="flex-1 overflow-y-auto custom-scrollbar">
          <div key={active} className="anim-page mx-auto max-w-7xl p-4 sm:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}