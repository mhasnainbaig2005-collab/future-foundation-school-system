// Decides WHO gets an alert and WHAT it says. It takes the database and the messaging service as inputs,
// so it can be tested without Firebase (see test.js) and used by index.js with the real ones.

const chunk = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const DEAD = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'];

function makeNotifier({ db, messaging, appUrl, log = console }) {
  const docs = async (query) => { const out = []; (await query.get()).forEach((d) => out.push({ id: d.id, ...d.data() })); return out; };

  // Keep only devices whose owner STILL has that role today. Someone removed from the school stops getting alerts
  // even if their phone is still registered.
  async function stillAllowed(tokenDocs) {
    const roles = {};
    await Promise.all([...new Set(tokenDocs.map((t) => t.uid))].map(async (uid) => {
      const u = await db.collection('users').doc(uid).get();
      roles[uid] = u.exists ? u.data().role : null;
    }));
    return tokenDocs.filter((t) => roles[t.uid] === t.role).map((t) => t.id);
  }

  // device tokens belonging to these people (Firestore "in" queries take at most 30 values)
  async function tokensForUids(uids) {
    const found = [];
    for (const part of chunk([...new Set(uids.filter(Boolean))], 30)) found.push(...(await docs(db.collection('pushTokens').where('uid', 'in', part))));
    return stillAllowed(found);
  }
  const tokensForRole = async (role) => stillAllowed(await docs(db.collection('pushTokens').where('role', '==', role)));

  // the parents of every student in a class
  async function parentUidsForGrade(grade) {
    const students = await docs(db.collection('students').where('grade', '==', grade));
    return students.flatMap((s) => s.parentUids || []);
  }

  async function send(tokens, { title, body, tag }) {
    const list = [...new Set(tokens)];
    let sent = 0;
    for (const part of chunk(list, 500)) {
      const res = await messaging.sendEachForMulticast({
        tokens: part,
        notification: { title, body },
        webpush: { notification: { icon: '/logo.png', tag }, fcmOptions: { link: `${appUrl}/` } },
      });
      sent += res.successCount;
      // forget devices that no longer exist, so the list stays clean
      const dead = [];
      res.responses.forEach((r, i) => { if (!r.success && r.error && DEAD.includes(r.error.code)) dead.push(part[i]); });
      await Promise.all(dead.map((t) => db.collection('pushTokens').doc(t).delete()));
    }
    log.info && log.info(`alert "${title}" sent to ${sent} of ${list.length} devices`);
    return sent;
  }

  // A new announcement goes to the audience it was written for (and to one class's parents if a class was chosen)
  async function announcement(a) {
    if (!a) return 0;
    let tokens = [];
    if (a.audience === 'all') tokens = [...(await tokensForRole('teacher')), ...(await tokensForRole('parent'))];
    else if (a.audience === 'teachers') tokens = await tokensForRole('teacher');
    else if (a.audience === 'parents') tokens = a.grade ? await tokensForUids(await parentUidsForGrade(a.grade)) : await tokensForRole('parent');
    return send(tokens, { title: a.priority === 'urgent' ? `Urgent: ${a.title}` : a.title, body: clip(a.body, 140), tag: `ann-${a.title}` });
  }

  // Homework or a test: alert that class's parents when it is first posted, or when the wording or due date changes.
  // Saving it again without changes (or marking "no homework") sends nothing.
  async function homework(before, after) {
    if (!after || after.none || !after.text) return 0;
    const changed = !before || before.text !== after.text || before.dueDate !== after.dueDate || before.kind !== after.kind || before.none;
    if (!changed) return 0;
    const test = after.kind === 'test';
    const tokens = await tokensForUids(await parentUidsForGrade(after.grade));
    return send(tokens, {
      title: `New ${test ? 'test' : 'homework'} · ${after.subject}`,
      body: clip(`${after.text}${after.dueDate ? ` (${test ? 'test on' : 'due'} ${after.dueDate})` : ''}`, 140),
      tag: `hw-${after.grade}-${after.subject}-${after.date}`,
    });
  }

  // An exam result: alert that student's parents the moment it is published. One result per student and exam
  // reuses the same tag, so six subjects published together show as a single alert on the phone.
  async function result(before, after) {
    if (!after || after.published !== true || (before && before.published === true)) return 0;
    const tokens = await tokensForUids(after.parentUids || []);
    return send(tokens, { title: 'Result published', body: clip(`${after.studentName || 'Your child'}: ${after.exam}`, 140), tag: `result-${after.studentId}-${after.exam}` });
  }

  return { announcement, homework, result, tokensForUids, tokensForRole, parentUidsForGrade };
}

module.exports = { makeNotifier };
