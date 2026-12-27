// Opens the browser's print dialog for a window we have just written into.
// It is called from the app (not from a script inside the printed page), so a strict Content-Security-Policy can stay on.
export function schedulePrint(w) {
  if (!w) return;
  const go = () => { try { w.focus(); w.print(); } catch { /* the person can press Ctrl+P */ } };
  if (w.document.readyState === 'complete') setTimeout(go, 300);
  else w.addEventListener('load', () => setTimeout(go, 300), { once: true });
}
