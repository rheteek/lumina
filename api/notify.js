/**
 * Vercel Serverless Function: /api/notify
 *
 * Responsibilities (Phase 2 & Phase 3):
 * 1. Verifies caller's Firebase ID Token using firebase-admin (service account from env vars).
 * 2. Serves short-lived WebRTC TURN credentials when action === "turn" (or GET ?action=turn).
 * 3. Sends high-priority data-only FCM notifications for messages (TTL 3600s) and calls (TTL 30s)
 *    after checking:
 *      - Caller is not disabled (`disabled/{callerUid}`)
 *      - Recipient is not disabled (`disabled/{recipientUid}`)
 *      - Recipient has not blocked caller (`blocks/{recipientUid}/{callerUid}`)
 *      - Recipient has not muted the conversation (`userChats/{recipientUid}/{chatKey}/muted`)
 * 4. Automatically removes invalid/unregistered tokens under `fcmTokens/{recipientUid}`.
 *
 * Required Vercel Environment Variables (never committed to git):
 * - FIREBASE_PROJECT_ID          (e.g. "lumina-chat-21207")
 * - FIREBASE_CLIENT_EMAIL        (Service account client_email)
 * - FIREBASE_PRIVATE_KEY         (Service account private_key with \n newlines)
 * - FIREBASE_DATABASE_URL        (https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app)
 * - TURN_SHARED_SECRET           (Optional HMAC secret if using self-hosted coturn)
 * - TURN_URLS                    (Optional comma-separated TURN URLs, e.g. "turn:openrelay.metered.ca:80,turns:openrelay.metered.ca:443")
 * - METERED_API_KEY              (Optional Metered.ca secret key for dynamic TURN credentials)
 */

import admin from 'firebase-admin';
import crypto from 'crypto';

if (!admin.apps.length) {
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID || 'lumina-chat-21207',
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: privateKey
    }),
    databaseURL:
      process.env.FIREBASE_DATABASE_URL ||
      'https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app'
  });
}

const db = admin.database();
const messaging = admin.messaging();

const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' }
];

async function buildTurnIceServers(uid) {
  // Option A: Dynamic Metered Open Relay API if METERED_API_KEY is configured
  if (process.env.METERED_API_KEY && process.env.METERED_DOMAIN) {
    try {
      const r = await fetch(
        `https://${process.env.METERED_DOMAIN}/api/v1/turn/credentials?apiKey=${process.env.METERED_API_KEY}`
      );
      if (r.ok) {
        const turnServers = await r.json();
        if (Array.isArray(turnServers) && turnServers.length > 0) {
          return [...DEFAULT_STUN_SERVERS, ...turnServers];
        }
      }
    } catch (_) {}
  }

  // Option B: Self-hosted coturn ephemeral REST API (HMAC-SHA1 short-lived credentials, 1 hour TTL)
  if (process.env.TURN_SHARED_SECRET && process.env.TURN_URLS) {
    const ttlSeconds = 3600;
    const expiry = Math.floor(Date.now() / 1000) + ttlSeconds;
    const username = `${expiry}:${uid}`;
    const hmac = crypto.createHmac('sha1', process.env.TURN_SHARED_SECRET);
    hmac.update(username);
    const credential = hmac.digest('base64');
    const urls = process.env.TURN_URLS.split(',').map(s => s.trim()).filter(Boolean);
    return [
      ...DEFAULT_STUN_SERVERS,
      {
        urls,
        username,
        credential
      }
    ];
  }

  // Option C: Env-configured static TURN fallback (never hard-coded in client app)
  if (process.env.TURN_USERNAME && process.env.TURN_PASSWORD && process.env.TURN_URLS) {
    const urls = process.env.TURN_URLS.split(',').map(s => s.trim()).filter(Boolean);
    return [
      ...DEFAULT_STUN_SERVERS,
      {
        urls,
        username: process.env.TURN_USERNAME,
        credential: process.env.TURN_PASSWORD
      }
    ];
  }

  return DEFAULT_STUN_SERVERS;
}

function collectTokensFromNode(raw) {
  if (!raw) return [];
  if (typeof raw === 'string') return [raw];
  if (typeof raw === 'object') {
    const out = [];
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'string' && v.length > 20) out.push(v);
      else if (v === true && k.length > 20) out.push(k);
      else if (v && typeof v === 'object' && typeof v.token === 'string') out.push(v.token);
    }
    return [...new Set(out)];
  }
  return [];
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const authHeader = req.headers.authorization || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  }

  let decoded;
  try {
    decoded = await admin.auth().verifyIdToken(idToken);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid Firebase ID token' });
  }

  const callerUid = decoded.uid;
  const body = typeof req.body === 'object' && req.body ? req.body : {};
  const action = req.query?.action || body.action || 'notify';

  // 1. Short-lived TURN credential endpoint
  if (action === 'turn') {
    const iceServers = await buildTurnIceServers(callerUid);
    return res.status(200).json({ iceServers, ttl: 3600 });
  }

  // 2. Push notification endpoint for messages & calls
  const {
    type = 'message', // 'message' | 'call' | 'call_cancel'
    recipientUid,
    groupId = '',
    cid = '',
    callId = '',
    isVideo = false,
    senderName = '',
    senderAvatar = '',
    text = '',
    messageKey = ''
  } = body;

  if (!recipientUid && !groupId) {
    return res.status(400).json({ error: 'recipientUid or groupId is required' });
  }

  // Check if caller is disabled
  const callerDisSnap = await db.ref(`disabled/${callerUid}`).once('value');
  if (callerDisSnap.val() === true) {
    return res.status(403).json({ error: 'Caller account is disabled' });
  }

  // Determine target recipient UIDs (1:1 or group fan-out)
  let targetUids = [];
  if (groupId && groupId.startsWith('g_')) {
    const memSnap = await db.ref(`groups/${groupId}/members`).once('value');
    const memObj = memSnap.val() || {};
    if (!memObj[callerUid]) {
      return res.status(403).json({ error: 'Caller is not a member of this group' });
    }
    targetUids = Object.keys(memObj).filter(u => u && u !== callerUid);
  } else if (recipientUid && recipientUid !== callerUid) {
    targetUids = [recipientUid];
  }

  const isCall = type === 'call' || type === 'call_cancel';
  const ttlSeconds = isCall ? 30 : 3600;
  let totalSent = 0;

  for (const targetUid of targetUids) {
    const chatLookupKey = groupId && groupId.startsWith('g_') ? groupId : callerUid;
    const [disSnap, blkSnap, muteSnap, tokSnap] = await Promise.all([
      db.ref(`disabled/${targetUid}`).once('value'),
      db.ref(`blocks/${targetUid}/${callerUid}`).once('value'),
      db.ref(`userChats/${targetUid}/${chatLookupKey}/muted`).once('value'),
      db.ref(`fcmTokens/${targetUid}`).once('value')
    ]);

    if (disSnap.val() === true) continue;
    if (blkSnap.exists() && blkSnap.val() !== false) continue;
    if (!isCall && muteSnap.val() === true) continue;

    const tokens = collectTokensFromNode(tokSnap.val());
    if (!tokens.length) continue;

    const resolvedCid =
      cid ||
      (groupId && groupId.startsWith('g_')
        ? groupId
        : callerUid < targetUid
        ? `${callerUid}_${targetUid}`
        : `${targetUid}_${callerUid}`);

    const dataPayload = {
      type: String(type),
      senderUid: String(callerUid),
      senderName: String(senderName || 'Stealth'),
      peerId: String(groupId && groupId.startsWith('g_') ? groupId : callerUid),
      groupId: String(groupId || ''),
      cid: String(resolvedCid),
      callId: String(callId || ''),
      isVideo: String(!!isVideo),
      text: String(text || '').slice(0, 500),
      messageKey: String(messageKey || ''),
      ts: String(Date.now())
    };

    const response = await messaging.sendEachForMulticast({
      tokens,
      data: dataPayload,
      android: {
        priority: 'high',
        ttl: ttlSeconds * 1000
      }
    });

    totalSent += response.successCount;

    // Prune invalid tokens
    const invalidTokens = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success && resp.error) {
        const code = resp.error.code || '';
        if (
          code === 'messaging/invalid-registration-token' ||
          code === 'messaging/registration-token-not-registered'
        ) {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      const rawVal = tokSnap.val();
      if (typeof rawVal === 'string' && invalidTokens.includes(rawVal)) {
        await db.ref(`fcmTokens/${targetUid}`).remove().catch(() => {});
      } else if (rawVal && typeof rawVal === 'object') {
        const updates = {};
        for (const [k, v] of Object.entries(rawVal)) {
          if (invalidTokens.includes(k) || invalidTokens.includes(v) || (v && invalidTokens.includes(v.token))) {
            updates[k] = null;
          }
        }
        if (Object.keys(updates).length > 0) {
          await db.ref(`fcmTokens/${targetUid}`).update(updates).catch(() => {});
        }
      }
    }
  }

  return res.status(200).json({ ok: true, sent: totalSent });
}
