const { onDocumentCreated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');
const { makeNotifier } = require('./notify');

// IMPORTANT: use the same location as your Firestore database (see Firestore > Settings), for example 'asia-south1'.
setGlobalOptions({ region: 'asia-south1', maxInstances: 5 });
admin.initializeApp();

const notifier = makeNotifier({
  db: admin.firestore(),
  messaging: admin.messaging(),
  appUrl: process.env.APP_URL || 'https://future-foundation-school-6dec3.web.app',
});

const snap = (s) => (s && s.exists ? s.data() : null);

exports.onAnnouncement = onDocumentCreated('announcements/{id}', (event) => notifier.announcement(event.data.data()));
exports.onHomework = onDocumentWritten('homework/{id}', (event) => notifier.homework(snap(event.data.before), snap(event.data.after)));
exports.onResult = onDocumentWritten('reports/{id}', (event) => notifier.result(snap(event.data.before), snap(event.data.after)));
