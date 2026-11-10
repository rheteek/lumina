// Vercel serverless function: sends FCM push notifications (free, no Firebase Blaze plan needed).
// Called by the app AFTER it writes a message / starts a call. It never trusts the client:
// it verifies the login token and re-reads the message/call from the database before pushing.
import admin from 'firebase-admin';

const DB_URL = process.env.FIREBASE_DATABASE_URL ||
  'https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app';
const HIDE_TEXT = process.env.NOTIFY_HIDE_TEXT === '1';   // set to 1 to show "New message" instead of the text
const CALL_PREFIX = '[CALL]';

function init() {
  if (admin.apps.length) return;
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
  const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(json)), databaseURL: DB_URL });
}

const isGroup = id => typeof id === 'string' && id.startsWith('g_') && !id.startsWith('g_loc_');
const safeId = s => typeof s === 'string' && s.length > 0 && s.length < 200 && /^[A-Za-z0-9_\-]+$/.test(s);
const firstName = n => String(n || '').trim().split(/\s+/)[0] || 'Someone';

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');          // auth is a Bearer token, not cookies
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    init();
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) return res.status(401).json({ error: 'Missing token' });
    const decoded = await admin.auth().verifyIdToken(m[1]);
    const me = decoded.uid;

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { type, chat } = body;
    if (!safeId(chat) || (type !== 'message' && type !== 'call')) return res.status(400).json({ error: 'Bad request' });

    const db = admin.database();
    const val = async p => (await db.ref(p).get()).val();

    // ── who receives it ──
    let recipients = [], groupName = null;
    if (isGroup(chat)) {
      if (type === 'call') return res.status(400).json({ error: 'No group calls' });
      const g = await val('groups/' + chat);
      if (!g || !g.members || !g.members[me]) return res.status(403).json({ error: 'Not a member' });
      recipients = Object.keys(g.members).filter(u => u !== me);
      groupName = g.name || 'Group';
    } else if (chat.startsWith(me + '_')) recipients = [chat.slice(me.length + 1)];
    else if (chat.endsWith('_' + me)) recipients = [chat.slice(0, -(me.length + 1))];
    else return res.status(403).json({ error: 'Not your chat' });

    // ── verify the message / call really exists, is from this user and is fresh ──
    const now = Date.now();
    let title, text, data = { type, chat, open: isGroup(chat) ? chat : me, sender: me };
    const sender = (await val('users/' + me)) || {};
    const sName = firstName(sender.name);

    if (type === 'message') {
      if (!safeId(body.key)) return res.status(400).json({ error: 'Bad key' });
      const msg = await val('chats/' + chat + '/messages/' + body.key);
      if (!msg || msg.uid !== me || !msg.timestamp || now - msg.timestamp > 120000) return res.status(403).json({ error: 'Message not found' });
      if (typeof msg.text === 'string' && msg.text.startsWith(CALL_PREFIX)) return res.status(200).json({ skipped: 'call-log' });
      let preview = msg.th && !msg.text ? 'Photo' : (msg.th ? 'Photo: ' + msg.text : msg.text || 'New message');
      if (HIDE_TEXT) preview = 'New message';
      preview = String(preview).slice(0, 110);
      title = groupName || sName;
      text = groupName ? sName + ': ' + preview : preview;
    } else {
      if (!safeId(body.callId)) return res.status(400).json({ error: 'Bad callId' });
      const c = await val('chats/' + chat + '/calls/' + body.callId);
      if (!c || c.callerUid !== me || c.status !== 'ringing' || !c.createdAt || now - c.createdAt > 40000) return res.status(403).json({ error: 'Call not found' });
      title = sName;
      text = c.isVideo ? 'Incoming video call' : 'Incoming voice call';
      data.callId = body.callId;
      data.isVideo = c.isVideo ? '1' : '0';
    }
    const isCall = type === 'call';

    // ── send ──
    let sent = 0;
    for (const uid of recipients) {
      if (await val('blocks/' + uid + '/' + me)) continue;               // recipient blocked sender
      const rec = await val('fcmTokens/' + uid);
      const t = rec && rec.token;
      if (!t) continue;
      const tag = isCall ? 'call_' + body.callId : chat;
      // Data-only call push: lets a native Kotlin service draw its own full-screen ringing UI.
      // Turn on with CALL_DATA_ONLY=1 ONLY when the Android app has that service installed.
      const dataOnly = isCall && process.env.CALL_DATA_ONLY === '1' && rec.platform === 'android';
      const fullData = dataOnly ? { ...data, title, body: text } : data;
      try {
        await admin.messaging().send({
          token: t,
          ...(dataOnly ? {} : { notification: { title, body: text } }),
          data: Object.fromEntries(Object.entries(fullData).map(([k, v]) => [k, String(v)])),
          android: {
            priority: 'high',
            ttl: isCall ? 30000 : 86400000,
            ...(dataOnly ? {} : { notification: { channelId: isCall ? 'calls' : 'messages', tag, sound: 'default', priority: isCall ? 'max' : 'high' } }),
          },
          apns: { headers: { 'apns-priority': '10' }, payload: { aps: { sound: 'default' } } },
          webpush: {
            headers: { Urgency: 'high', TTL: String(isCall ? 30 : 86400) },
            notification: { icon: '/logo.png', tag },
            fcmOptions: { link: '/' },
          },
        });
        sent++;
      } catch (e) {
        const code = (e && e.code) || '';
        if (code.includes('registration-token-not-registered') || code.includes('invalid-argument')) {
          await db.ref('fcmTokens/' + uid).remove().catch(() => {});      // dead token: clean up
        }
      }
    }
    return res.status(200).json({ ok: true, sent });
  } catch (e) {
    console.error('notify error', e && e.message);
    return res.status(500).json({ error: 'Server error' });
  }
}
