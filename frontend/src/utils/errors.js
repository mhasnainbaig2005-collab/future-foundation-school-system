// Messages that are safe and useful to show. Firebase's own wording goes to the console, not the screen.
const MAP = {
  'permission-denied': "You don't have permission to do that.",
  unauthenticated: 'Please sign in again.',
  unavailable: 'Network problem. Check your connection and try again.',
  'deadline-exceeded': 'That took too long. Please try again.',
  'resource-exhausted': 'The service is busy right now. Please try again in a moment.',
  'not-found': 'That record no longer exists.',
};

// An error caught in a try/catch. Errors from Firebase carry a code and get a plain message; our own messages pass through.
export function friendly(err) {
  if (err && err.code) {
    console.error(err);
    return MAP[String(err.code).replace(/^[a-z-]+\//, '')] || 'Something went wrong. Please try again.';
  }
  return (err && err.message) || 'Something went wrong. Please try again.';
}

// A message that arrives as plain text (for example from a live list): hide Firebase wording, keep ours
export function friendlyText(msg) {
  const m = String(msg || '');
  if (!m) return '';
  if (/permission|insufficient|unauthenticated/i.test(m)) return MAP['permission-denied'];
  if (/network|offline|unavailable|timeout/i.test(m)) return MAP.unavailable;
  if (/firebase|firestore|index|quota|resource|internal|\[code/i.test(m)) { console.error(m); return 'Something could not be loaded. Please refresh the page.'; }
  return m;
}
