// Firebase Admin SDK initialization with safe fallbacks
// Handles development mode without service account key

let admin;
let auth = null;
let firestore = null;

try {
  const adminModule = require('firebase-admin');

  // Safely check if app needs initialization
  // Use optional chaining (?. ) to prevent "Cannot read properties of undefined" crash
  const appsLength = adminModule?.apps?.length;

  // Check if firebase-admin is loaded and no apps currently initialized
  if (adminModule && appsLength === 0) {
    // Try to initialize with service account key (for local development)
    try {
      const serviceAccount = require('./serviceAccountKey.json');
      adminModule.initializeApp({
        credential: adminModule.credential.cert(serviceAccount),
      });
      console.log('Firebase initialized with service account key');
      admin = adminModule;
    } catch (serviceAccErr) {
      // If no service account key exists (common in development), try projectId only
      try {
        const projectId = process.env.FIREBASE_PROJECT_ID;
        // Only initialize if projectId exists
        if (projectId) {
          adminModule.initializeApp({
            projectId: projectId,
          });
          console.log('Firebase initialized with projectId only (development mode)');
          admin = adminModule;
        } else {
          console.warn('No Firebase service account key or PROJECT_ID found - running in fallback mode');
          // CRITICAL: Set admin to minimal object to prevent crashes
          admin = { auth: null, firestore: null };
        }
      } catch (projectErr) {
        console.warn('Firebase initialization failed, running without Firebase Auth', projectErr);
        // CRITICAL: Set admin to minimal object to prevent crashes
        admin = { auth: null, firestore: null };
      }
    }
  } else if (adminModule && !adminModule.apps) {
    // App might already be initialized without .apps property
    admin = adminModule;
  }
} catch (requireErr) {
  console.warn('firebase-admin module could not be loaded');
  // CRITICAL: Set admin to minimal object to prevent crashes
  admin = { auth: null, firestore: null };
}

// Safely initialize auth and firestore only if admin is available
// Use fallback values if admin.auth doesn't exist
if (admin && admin.auth) {
  try {
    auth = admin.auth();
    firestore = admin.firestore();
  } catch (initErr) {
    console.warn('Firebase auth/firestore initialization failed, using fallback', initErr);
    // Keep auth/firestore as null - will use fallback in routes
  }
} else {
  console.warn('Admin not properly initialized - using fallback mode');
  // Ensure auth and firestore are explicitly null for fallback handling
  auth = null;
  firestore = null;
}

// Export with fallback defaults to prevent crashes in routes/middlewares
module.exports = {
  admin,
  auth: auth || null,
  firestore: firestore || null,
  // Also export fallback functions for development mode
  fallback: {
    // Firestore-like interface for development without full Firestore
    collection: (name) => ({
      add: (data) => Promise.resolve({ id: 'dev-' + Date.now(), ...data }),
      get: () => Promise.resolve({ docs: [], empty: true }),
      where: () => this,
    }),
    doc: (path) => ({
      get: () => Promise.resolve(null),
      set: () => Promise.resolve(),
      update: () => Promise.resolve(),
      delete: () => Promise.resolve(),
    }),
  },
};
console.log('Firebase config exported - auth:', auth ? 'available' : 'using fallback (development mode)');
