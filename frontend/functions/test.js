// Run with:  node test.js   (needs no Firebase account, it uses a small fake database)
const { makeNotifier } = require('./notify');

function fakeDb(data) {
  const store = JSON.parse(JSON.stringify(data));
  const col = (name) => {
    const filters = [];
    const api = {
      where(f, op, v) { filters.push([f, op, v]); return api; },
      doc(id) { return { delete: async () => { delete store[name][id]; }, get: async () => ({ exists: !!(store[name] && store[name][id]), data: () => store[name][id] }) }; },
      async get() {
        const rows = Object.entries(store[name] || {}).filter(([, d]) => filters.every(([f, op, v]) => (op === '==' ? d[f] === v : op === 'in' ? v.includes(d[f]) : false)));
        if (filters.some(([, op, v]) => op === 'in' && v.length > 30)) throw new Error('"in" supports at most 30 values');
        return { forEach: (fn) => rows.forEach(([id, d]) => fn({ id, data: () => d })) };
      },
    };
    return api;
  };
  return { collection: col, store };
}
function fakeMessaging(deadTokens = []) {
  const calls = [];
  return { calls, async sendEachForMulticast(m) {
    calls.push(m);
    const responses = m.tokens.map((t) => (deadTokens.includes(t) ? { success: false, error: { code: 'messaging/registration-token-not-registered' } } : { success: true }));
    return { successCount: responses.filter((r) => r.success).length, responses };
  } };
}
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '   ' + extra : ''}`); };
const base = () => ({
  pushTokens: { t1: { uid: 'p1', role: 'parent' }, t2: { uid: 'p1', role: 'parent' }, t3: { uid: 'p2', role: 'parent' }, t4: { uid: 'p3', role: 'parent' }, t5: { uid: 'u3', role: 'teacher' }, t6: { uid: 'u4', role: 'teacher' } },
  users: { p1: { role: 'parent' }, p2: { role: 'parent' }, p3: { role: 'parent' }, u3: { role: 'teacher' }, u4: { role: 'teacher' } },
  students: { s1: { grade: 'Class 5', parentUids: ['p1'] }, s2: { grade: 'Class 5', parentUids: ['p1', 'p2'] }, s3: { grade: 'Class 3', parentUids: ['p3'] }, s4: { grade: 'Class 5' } },
});
const run = async (fn, data = base(), dead = []) => { const db = fakeDb(data); const messaging = fakeMessaging(dead); const n = makeNotifier({ db, messaging, appUrl: 'https://app.example', log: {} }); await fn(n); return { db, m: messaging }; };
const toks = (m) => m.calls.flatMap((c) => c.tokens).sort().join(',');

(async () => {
  let r = await run((n) => n.announcement({ audience: 'all', title: 'Sports Day', body: 'Friday at 10', priority: 'normal' }));
  ok('announcement to everyone reaches every teacher and parent device', toks(r.m) === 't1,t2,t3,t4,t5,t6');
  r = await run((n) => n.announcement({ audience: 'teachers', title: 'Staff meeting', body: 'x' }));
  ok('teachers-only announcement reaches only teacher devices', toks(r.m) === 't5,t6');
  r = await run((n) => n.announcement({ audience: 'parents', title: 'Fee notice', body: 'x' }));
  ok('parents-only announcement reaches only parent devices', toks(r.m) === 't1,t2,t3,t4');
  r = await run((n) => n.announcement({ audience: 'parents', grade: 'Class 5', title: 'Class 5 trip', body: 'x' }));
  ok('a Class 5 announcement reaches only Class 5 parents (p1 two phones, p2), not the Class 3 parent', toks(r.m) === 't1,t2,t3');
  r = await run((n) => n.announcement({ audience: 'all', title: 'Closed tomorrow', body: 'Heavy rain', priority: 'urgent' }));
  ok('urgent announcements say so in the title', r.m.calls[0].notification.title === 'Urgent: Closed tomorrow' && r.m.calls[0].notification.body === 'Heavy rain');
  r = await run((n) => n.announcement({ audience: 'all', title: 'Long', body: 'word '.repeat(100) }));
  ok('long messages are shortened to fit a phone alert', r.m.calls[0].notification.body.length <= 140 && r.m.calls[0].notification.body.endsWith('…'));
  r = await run((n) => n.announcement({ audience: 'parents', grade: 'Class 9', title: 'x', body: 'x' }));
  ok('a class with no linked parents sends nothing, and does not crash', r.m.calls.length === 0);

  const hw = { grade: 'Class 5', subject: 'Math', text: 'Exercise 4.2', dueDate: '2026-11-03', kind: 'homework', date: '2026-11-02' };
  r = await run((n) => n.homework(null, hw));
  ok('new homework reaches Class 5 parents once per device', toks(r.m) === 't1,t2,t3' && r.m.calls[0].notification.title === 'New homework · Math' && r.m.calls[0].notification.body.includes('due 2026-11-03'));
  r = await run((n) => n.homework(null, { ...hw, kind: 'test', text: 'Chapters 3 and 4' }));
  ok('a test is announced as a test, with its date', r.m.calls[0].notification.title === 'New test · Math' && r.m.calls[0].notification.body.includes('test on 2026-11-03'));
  r = await run((n) => n.homework(hw, { ...hw }));
  ok('saving the same homework again sends nothing', r.m.calls.length === 0);
  r = await run((n) => n.homework(hw, { ...hw, dueDate: '2026-11-04' }));
  ok('changing the due date sends an update', r.m.calls.length === 1);
  r = await run((n) => n.homework(null, { ...hw, none: true, text: '' }));
  ok('"no homework today" never sends an alert', r.m.calls.length === 0);
  r = await run((n) => n.homework(hw, null));
  ok('deleting an entry sends nothing', r.m.calls.length === 0);

  const res = { published: true, parentUids: ['p1', 'p2'], studentId: 's2', studentName: 'Bilal', exam: 'Mid-Term', subject: 'Math' };
  r = await run((n) => n.result({ published: false }, res));
  ok('publishing a result alerts that student\'s parents (both p1 phones and p2)', toks(r.m) === 't1,t2,t3' && r.m.calls[0].notification.title === 'Result published' && r.m.calls[0].notification.body === 'Bilal: Mid-Term');
  ok('results for one student and exam share a tag, so six subjects show as one alert', r.m.calls[0].webpush.notification.tag === 'result-s2-Mid-Term');
  r = await run((n) => n.result({ published: true }, res));
  ok('editing an already-published result does not alert again', r.m.calls.length === 0);
  r = await run((n) => n.result({ published: true }, { ...res, published: false, parentUids: [] }));
  ok('hiding a result sends nothing', r.m.calls.length === 0);
  r = await run((n) => n.result(null, { ...res, published: false }));
  ok('an unpublished result sends nothing', r.m.calls.length === 0);

  r = await run((n) => n.announcement({ audience: 'teachers', title: 'x', body: 'x' }), base(), ['t6']);
  ok('a device that no longer exists is removed from the list', !('t6' in r.db.store.pushTokens) && 't5' in r.db.store.pushTokens);
  const many = base(); for (let i = 0; i < 1200; i++) { many.pushTokens[`m${i}`] = { uid: `x${i}`, role: 'parent' }; many.users[`x${i}`] = { role: 'parent' }; }
  r = await run((n) => n.announcement({ audience: 'parents', title: 'x', body: 'x' }), many);
  ok('1,200+ devices are sent in batches of at most 500', r.m.calls.length === 3 && r.m.calls.every((c) => c.tokens.length <= 500));
  const big = base(); for (let i = 0; i < 100; i++) { big.students[`b${i}`] = { grade: 'Class 7', parentUids: [`bp${i}`] }; big.pushTokens[`bt${i}`] = { uid: `bp${i}`, role: 'parent' }; big.users[`bp${i}`] = { role: 'parent' }; }
  r = await run((n) => n.homework(null, { ...hw, grade: 'Class 7' }), big);
  ok('a class with 100 parents works around the 30-value query limit', r.m.calls.flatMap((c) => c.tokens).length === 100);
  r = await run((n) => n.announcement({ audience: 'all', title: 'x', body: 'x' }));
  ok('every alert opens the portal when tapped', r.m.calls[0].webpush.fcmOptions.link === 'https://app.example/');
  // people whose access was removed
  let gone = base(); gone.users.u4 = { role: 'revoked' }; delete gone.users.p3;
  r = await run((n) => n.announcement({ audience: 'all', title: 'x', body: 'x' }), gone);
  ok('a removed teacher (role revoked) and a parent with no account record get no alerts', toks(r.m) === 't1,t2,t3,t5', toks(r.m));
  gone = base(); gone.users.p1 = { role: 'revoked' };
  r = await run((n) => n.homework(null, hw), gone);
  ok('a removed parent stops receiving homework alerts for their child\'s class', toks(r.m) === 't3');
  gone = base(); gone.users.p1 = { role: 'teacher' };
  r = await run((n) => n.announcement({ audience: 'parents', title: 'x', body: 'x' }), gone);
  ok('a device registered under an old role is skipped once the person\'s role changed', !toks(r.m).includes('t1'));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
