import { friendly } from '../utils/errors';
import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldCheck, Clock, XCircle, CheckCircle2, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GRADES } from '../components/admin/ui';
import '../styles/motion.css';
import ThemeSwitch from '../components/ThemeSwitch';

// Where each role lands after login
const ROUTES = { admin: '/admin', principal: '/admin', teacher: '/teacher', parent: '/parent' };
const ROLE_LABEL = { teacher: 'Staff', parent: 'Parent / Guardian' };

const field = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10';
const primary = 'w-full rounded-lg bg-blue-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50';
const secondary = 'w-full rounded-lg border border-gray-300 bg-white px-6 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50';

const Shell = ({ children }) => (
  <div className="relative min-h-screen flex items-center justify-center bg-gray-900 px-4 py-8">
    <div className="absolute right-4 top-4"><ThemeSwitch compact /></div>
    <div className="anim-pop max-w-md w-full bg-white rounded-2xl shadow-2xl p-8 text-center">
      <div className="flex justify-center mb-4">
        <img src="/logo.png" alt="Future Foundation School" className="h-24 w-24 rounded-full object-cover shadow-lg ring-4 ring-blue-900/10" />
      </div>
      <h2 className="text-2xl font-bold text-gray-800 mb-1">Future Foundation School System</h2>
      <p className="text-sm text-gray-500 mb-6">Dhamial Campus — Management & Parent Portal</p>
      {children}
    </div>
  </div>
);

function SignOutLink({ onClick }) {
  return (
    <button onClick={onClick} className="mt-4 inline-flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600">
      <LogOut size={12} /> Sign out
    </button>
  );
}

function RegisterForm({ user, onSubmit, onSignOut }) {
  const [f, setF] = useState({ requestedRole: 'parent', name: user.name || '', phone: '', childName: '', childRoll: '', childClass: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!f.name.trim() || !f.phone.trim()) return setErr('Please enter your name and phone number.');
    if (f.requestedRole === 'parent' && !f.childName.trim()) return setErr("Please enter your child's name.");
    setBusy(true);
    try { await onSubmit(f); } catch (x) { setErr(friendly(x)); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-3 text-left">
      <p className="text-center text-sm text-gray-600">
        Signed in as <b>{user.email}</b>.<br />You don't have access yet. Request it below and the school will review it.
      </p>

      <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-100 p-1">
        {Object.entries(ROLE_LABEL).map(([k, l]) => (
          <button type="button" key={k} onClick={() => setF({ ...f, requestedRole: k })}
            className={`rounded-md py-2 text-sm font-semibold transition ${f.requestedRole === k ? 'bg-white text-blue-900 shadow' : 'text-gray-500'}`}>
            {l}
          </button>
        ))}
      </div>

      <input className={field} placeholder="Full name" value={f.name} onChange={set('name')} />
      <input className={field} placeholder="Phone / WhatsApp number" value={f.phone} onChange={set('phone')} />

      {f.requestedRole === 'parent' && (
        <>
          <input className={field} placeholder="Child's full name" value={f.childName} onChange={set('childName')} />
          <div className="grid grid-cols-2 gap-2">
            <input className={field} placeholder="Roll no (optional)" value={f.childRoll} onChange={set('childRoll')} />
            <select className={field} value={f.childClass} onChange={set('childClass')}>
              <option value="">Class</option>
              {GRADES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
        </>
      )}

      <textarea className={field} rows={2} placeholder="Note for the school (optional)" value={f.note} onChange={set('note')} />
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button className={primary} disabled={busy}>{busy ? 'Sending…' : 'Request access'}</button>
      <div className="text-center"><SignOutLink onClick={onSignOut} /></div>
    </form>
  );
}

function StatusPanel({ request, onRefresh, onCancel, onSignOut }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const run = (fn) => async () => { setBusy(true); try { await fn(); } catch (x) { alert(friendly(x)); } setBusy(false); };

  // Check status: look again, and always say what was found
  const check = async () => {
    setBusy(true);
    setNote('');
    try {
      const r = await onRefresh();
      if (r && r.role === 'pending') {
        const t = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        const status = (r.request || request).status;
        setNote(status === 'approved'
          ? "Your request was approved, but your account isn't ready yet. Please contact the school office."
          : `Still waiting for approval (checked at ${t}). This page updates by itself as soon as you are approved.`);
      }
    } catch (x) { setNote(`Could not check: ${friendly(x)}`); }
    setBusy(false);
  };

  if (request.status === 'rejected') {
    return (
      <div className="space-y-3">
        <XCircle className="mx-auto text-red-500" size={40} />
        <h3 className="font-semibold text-gray-800">Request not approved</h3>
        <p className="text-sm text-gray-500">Please contact the school office if you think this is a mistake.</p>
        <SignOutLink onClick={onSignOut} />
      </div>
    );
  }

  const approved = request.status === 'approved';
  return (
    <div className="space-y-3">
      {approved ? <CheckCircle2 className="mx-auto text-emerald-500" size={40} /> : <Clock className="mx-auto text-amber-500" size={40} />}
      <h3 className="font-semibold text-gray-800">{approved ? 'Approved!' : 'Request received'}</h3>
      <p className="text-sm text-gray-500">
        {approved
          ? 'Your access has been approved. Press the button to continue.'
          : <>Your request as <b>{ROLE_LABEL[request.requestedRole] || request.requestedRole}</b> ({request.name}) is waiting for approval. You'll get access as soon as the school approves it.</>}
      </p>
      {note && <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{note}</p>}
      <button className={primary} disabled={busy} onClick={check}>{busy ? 'Checking…' : approved ? 'Continue' : 'Check status'}</button>
      {!approved && <button className={secondary} disabled={busy} onClick={run(onCancel)}>Cancel request</button>}
      <SignOutLink onClick={onSignOut} />
    </div>
  );
}

export default function LoginPage() {
  const { user, loading, loginWithGoogle, logout, authError, accessRequest, submitAccessRequest, cancelAccessRequest, refresh } = useAuth();
  const [remember, setRemember] = useState(false);

  if (loading) return <Shell><p className="text-sm text-gray-500">Loading…</p></Shell>;

  // Has a role with a portal → go there
  if (user && ROUTES[user.role]) return <Navigate to={ROUTES[user.role]} replace />;

  // Not signed in
  if (!user) {
    return (
      <Shell>
        <button onClick={() => loginWithGoogle(remember)}
          className="w-full flex items-center justify-center gap-3 bg-white border border-gray-300 rounded-lg px-6 py-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 transition duration-200 cursor-pointer">
          <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-5 h-5" />
          Sign in with Google
        </button>
        <label className="mt-4 flex items-center justify-center gap-2 text-xs text-gray-500">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Keep me signed in on this device
        </label>
        <p className="mt-1 text-xs text-gray-400">Leave it unticked on shared computers. Each browser tab then has its own sign-in.</p>
        <p className="mt-4 text-xs text-gray-400">New here? Sign in with Google, then request access as staff or parent.</p>
        {authError && <p className="mt-3 text-sm text-red-600">{authError}</p>}
        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-gray-400">
          <ShieldCheck size={16} /> Secure Firebase Auth & OAuth 2.0
        </div>
      </Shell>
    );
  }

  // Signed in, but the role is something we have no portal for
  if (user.role !== 'pending') {
    return (
      <Shell>
        <p className="text-sm text-gray-600">{user.role === 'revoked' ? 'Your access to the school portal has been removed. Please contact the school office if you think this is a mistake.' : <>Your account role (<b>{user.role}</b>) doesn't have a portal yet. Please contact the school.</>}</p>
        <SignOutLink onClick={logout} />
      </Shell>
    );
  }

  // Signed in, no role yet: show request status or the registration form
  return (
    <Shell>
      {authError && <p className="mb-3 text-sm text-red-600">{authError}</p>}
      {accessRequest
        ? <StatusPanel request={accessRequest} onRefresh={refresh} onCancel={cancelAccessRequest} onSignOut={logout} />
        : <RegisterForm user={user} onSubmit={submitAccessRequest} onSignOut={logout} />}
    </Shell>
  );
}
