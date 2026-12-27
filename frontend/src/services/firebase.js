import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

// These identify the project and are public by design. What protects the data is the Firestore rules, plus the
// key restriction and App Check described in SECURITY-SETUP.md.
const firebaseConfig = {
  apiKey: 'AIzaSyB6McbQqB-qtRxa6GzOu4PbygIdlMes7zY',
  authDomain: 'future-foundation-school-6dec3.firebaseapp.com',
  projectId: 'future-foundation-school-6dec3',
  storageBucket: 'future-foundation-school-6dec3.firebasestorage.app',
  messagingSenderId: '694688849193',
  appId: '1:694688849193:web:1d54c5709123ba5bcfab38',
  measurementId: 'G-FH2V4Y8ZME',
};

const app = initializeApp(firebaseConfig);

// App Check proves requests come from this website and not from a script using the public key. It switches on only
// when VITE_RECAPTCHA_SITE_KEY is set, so nothing changes until you have followed SECURITY-SETUP.md.
const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
if (siteKey) {
  if (import.meta.env.DEV && import.meta.env.VITE_APPCHECK_DEBUG) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true; // local testing only
  initializeAppCheck(app, { provider: new ReCaptchaV3Provider(siteKey), isTokenAutoRefreshEnabled: true });
}

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export { app };
