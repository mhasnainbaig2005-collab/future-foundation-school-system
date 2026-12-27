import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
import { doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { app, db } from './firebase';

/*
  Phone and desktop alerts that arrive even when the portal is closed (Firebase Cloud Messaging).
  Needs: the key in VITE_FIREBASE_VAPID_KEY, the service worker in /public, and the server functions deployed.
  Each device that turns alerts on is saved as one document in "pushTokens"; the server sends to those.
*/
const VAPID = import.meta.env.VITE_FIREBASE_VAPID_KEY;
const TOKEN_KEY = 'ffss_push_token';
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;

// 'unconfigured' | 'ios-install' | 'unsupported' | 'denied' | 'off' | 'on'
export async function pushState() {
  if (!VAPID) return 'unconfigured';
  if (isIOS() && !standalone()) return 'ios-install'; // iPhones only allow web alerts for apps added to the Home Screen
  const ok = typeof Notification !== 'undefined' && 'serviceWorker' in navigator && (await isSupported().catch(() => false));
  if (!ok) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && localStorage.getItem(TOKEN_KEY) ? 'on' : 'off';
}

// Must be called from a tap or click, because that is when the browser is willing to ask for permission
export async function enablePush(user) {
  if (Notification.permission === 'default') await Notification.requestPermission();
  if (Notification.permission !== 'granted') return 'denied';
  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const token = await getToken(getMessaging(app), { vapidKey: VAPID, serviceWorkerRegistration: registration });
  if (!token) throw new Error('Could not get a token for this device.');
  await setDoc(doc(db, 'pushTokens', token), { uid: user.uid, role: user.role, userAgent: navigator.userAgent.slice(0, 120), updatedAt: serverTimestamp() }, { merge: true });
  localStorage.setItem(TOKEN_KEY, token);
  return 'on';
}

export async function disablePush() {
  const token = localStorage.getItem(TOKEN_KEY);
  try {
    if (token) await deleteDoc(doc(db, 'pushTokens', token));
    await deleteToken(getMessaging(app));
  } finally { localStorage.removeItem(TOKEN_KEY); }
}

// On sign-out: stop alerts for the person leaving without forgetting the browser's permission
export async function detachPush() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return;
  try { await deleteDoc(doc(db, 'pushTokens', token)); } finally { localStorage.removeItem(TOKEN_KEY); }
}

// When alerts were already allowed, quietly make sure this device is registered for whoever is signed in now
export async function syncPush(user) {
  try {
    if (!VAPID || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if (isIOS() && !standalone()) return;
    if (!(await isSupported().catch(() => false))) return;
    await enablePush(user);
  } catch { /* alerts stay as they were */ }
}
