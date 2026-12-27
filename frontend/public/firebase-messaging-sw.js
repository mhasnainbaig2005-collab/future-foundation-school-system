/* Receives alerts while the portal is closed. The values below are public identifiers and must match the web app's Firebase config. */
/* global firebase, importScripts */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyB6McbQqB-qtRxa6GzOu4PbygIdlMes7zY',
  authDomain: 'future-foundation-school-6dec3.firebaseapp.com',
  projectId: 'future-foundation-school-6dec3',
  storageBucket: 'future-foundation-school-6dec3.firebasestorage.app',
  messagingSenderId: '694688849193',
  appId: '1:694688849193:web:1d54c5709123ba5bcfab38',
});

// Messages that carry a title and body are shown automatically, and tapping one opens the link the server attached.
firebase.messaging();
