import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { auth, googleProvider, db } from '../services/firebase';
import {
  signInWithPopup, signInWithCredential, GoogleAuthProvider, signOut as fbSignOut, onAuthStateChanged,
  setPersistence, browserLocalPersistence, browserSessionPersistence,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { doc, getDoc, setDoc, deleteDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { detachPush } from '../services/push';

const AuthContext = createContext(null);

// True only inside the Android app. Google does not allow its sign-in page inside an app's web view, so on Android the
// sign-in is done by the phone's own Google account picker and the result is handed to the Firebase web SDK.
const isNative = () => Capacitor.isNativePlatform();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [accessRequest, setAccessRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // Loads the person's role (users/{uid}). If they have no role yet, loads their
  // access request (accessRequests/{uid}). Fails closed: anything unknown = 'pending'.
  const hydrate = useCallback(async (fbUser) => {
    setAuthError(null);
    let role = 'pending';
    let profile = {};
    let request = null;
    try {
      const snap = await getDoc(doc(db, 'users', fbUser.uid));
      if (snap.exists()) {
        profile = snap.data();
        role = profile.role || 'pending';
      } else {
        const req = await getDoc(doc(db, 'accessRequests', fbUser.uid));
        if (req.exists()) request = { id: req.id, ...req.data() };
      }
    } catch (err) {
      console.error('Could not load account details:', err);
      setAuthError('Could not load your account. Check Firestore rules.');
    }

    setUser({
      uid: fbUser.uid, email: fbUser.email,
      name: profile.displayName || fbUser.displayName,
      phone: profile.phone || '',
      role,
    });
    setAccessRequest(request);
    return { role, request };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      try {
        if (fbUser) {
          await hydrate(fbUser);
        } else {
          setUser(null);
          setAccessRequest(null);
        }
      } catch (err) {
        console.error('Error in onAuthStateChanged callback:', err);
        setAuthError(err.message);
      } finally {
        setLoading(false); // always runs, so the app never hangs on "loading"
      }
    });
    return unsubscribe;
  }, [hydrate]);

  // While a person has no role yet, watch their role document and their request.
  // The moment the school approves them, they are let in without pressing anything.
  const waitingUid = user && user.role === 'pending' ? user.uid : null;
  useEffect(() => {
    if (!waitingUid) return undefined;
    const stopRole = onSnapshot(doc(db, 'users', waitingUid), (s) => {
      if (s.exists() && auth.currentUser) hydrate(auth.currentUser).catch((e) => console.error(e));
    }, (e) => console.error('Role watch failed:', e));
    const stopRequest = onSnapshot(doc(db, 'accessRequests', waitingUid),
      (s) => setAccessRequest(s.exists() ? { id: s.id, ...s.data() } : null),
      (e) => console.error('Request watch failed:', e));
    return () => { stopRole(); stopRequest(); };
  }, [waitingUid, hydrate]);

  // If the school removes or changes this person's role while they are signed in, the page notices straight away
  const roleRef = useRef(null);
  roleRef.current = user ? user.role : null;
  const liveUid = user ? user.uid : null;
  useEffect(() => {
    if (!liveUid) return undefined;
    return onSnapshot(doc(db, 'users', liveUid), (s) => {
      const role = s.exists() ? (s.data().role || 'pending') : 'pending';
      if (roleRef.current !== null && role !== roleRef.current && auth.currentUser) hydrate(auth.currentUser).catch((e) => console.error(e));
    }, () => {});
  }, [liveUid, hydrate]);

  // remember = true  -> signed in on this whole browser (shared by all tabs, survives closing it)
  // remember = false -> signed in for THIS TAB only, so each tab can be a different person
  const loginWithGoogle = async (remember = false) => {
    setAuthError(null);
    try {
      if (isNative()) {
        // The app has no browser tabs, so the person always stays signed in on the phone until they sign out
        await setPersistence(auth, browserLocalPersistence);
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result && result.credential && result.credential.idToken;
        if (!idToken) throw new Error('Google did not return a sign-in token. Please try again.');
        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
        return;
      }
      await setPersistence(auth, remember === true ? browserLocalPersistence : browserSessionPersistence);
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const text = String(error && (error.code || error.message) || '');
      if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') return;
      if (isNative() && /cancel/i.test(text)) return; // the person closed the Google account picker
      console.error('Google sign-in error:', error.code, error.message);
      if (isNative()) {
        // In the app, say whether the phone's Google sign-in plugin was reachable, so a failure can be traced to its cause
        const found = Capacitor.isPluginAvailable('FirebaseAuthentication') ? 'found' : 'MISSING';
        setAuthError(`${error.code || ''} ${error.message || ''} (app plugin: ${found})`.trim());
      } else setAuthError(error.code || error.message);
    }
  };

  const logout = async () => {
    try { await detachPush(); } catch { /* alerts stop on their own when the device is removed */ }
    await fbSignOut(auth);
    if (isNative()) {
      try { await FirebaseAuthentication.signOut(); } catch { /* the next sign-in simply shows the account picker again */ }
    }
    setUser(null);
    setAccessRequest(null);
  };

  // Re-check role / request status (used by the "Check status" button)
  const refresh = async () => (auth.currentUser ? hydrate(auth.currentUser) : null);

  // Creates accessRequests/{uid}. This only ASKS for access; it never grants a role.
  const submitAccessRequest = async (form) => {
    const u = auth.currentUser;
    if (!u) throw new Error('Please sign in first.');
    const data = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: u.email,
      requestedRole: form.requestedRole, // 'teacher' (staff) or 'parent'
      status: 'pending',
      createdAt: serverTimestamp(),
    };
    if (form.requestedRole === 'parent') {
      data.childName = form.childName.trim();
      if (form.childRoll?.trim()) data.childRoll = form.childRoll.trim();
      if (form.childClass) data.childClass = form.childClass;
    }
    if (form.note?.trim()) data.note = form.note.trim();
    await setDoc(doc(db, 'accessRequests', u.uid), data);
    await hydrate(u);
  };

  const cancelAccessRequest = async () => {
    const u = auth.currentUser;
    if (!u) return;
    await deleteDoc(doc(db, 'accessRequests', u.uid));
    await hydrate(u);
  };

  return (
    <AuthContext.Provider
      value={{
        user, loading, authError, accessRequest,
        loginWithGoogle, logout, refresh, submitAccessRequest, cancelAccessRequest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
