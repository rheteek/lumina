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
 */

import admin from 'firebase-admin';
import crypto from 'crypto';

const DEFAULT_PROJECT_ID = 'lumina-chat-21207';
const DEFAULT_DATABASE_URL =
  'https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app';

function getFirebaseServices() {
  if (!admin.apps.some(app => app.name === '[DEFAULT]')) {
    let projectId = process.env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
    let clientEmail = process.env.FIREBASE_CLIENT_EMAIL || '';
    let privateKey = process.env.FIREBASE_PRIVATE_KEY || '';

    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      try {
        const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
        projectId = parsed.project_id || projectId;
        clientEmail = parsed.client_email || clientEmail;
        privateKey = parsed.private_key || privateKey;
      } catch (_) {}
    }

    privateKey = privateKey.replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');

    if (!clientEmail || !privateKey) {
      return null;
    }

    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey
      }),
      databaseURL: process.env.FIREBASE_DATABASE_URL || DEFAULT_DATABASE_URL
    });
  }

  return {
    auth: admin.auth(),
    db: admin.database(),
    messaging: admin.messaging()
  };
}

const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' }
];

async function buildTurnIceServers(uid) {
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

  if (process.env.TURN_SHARED_SECRET && process.env.TURN_URLS) {
    const ttlSeconds = 3600;
    const expiry = Math.floor(Date.now() / 1000) + ttlSeconds;
    const username = `${expiry}:${uid}`;
    const hmac = crypto.createHmac('sha1', process.env.TURN_SHARED_SECRET);
    hmac.update(username);
    const credential = hmac.digest('base64');
    const urls = process.env.TURN_URLS.split(',').map((s) => s.trim()).filter(Boolean);
    return [
      ...DEFAULT_STUN_SERVERS,
      {
        urls,
        username,
        credential
      }
    ];
  }

  if (process.env.TURN_USERNAME && process.env.TURN_PASSWORD && process.env.TURN_URLS) {
    const urls = process.env.TURN_URLS.split(',').map((s) => s.trim()).filter(Boolean);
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

  const body = typeof req.body === 'object' && req.body ? req.body : {};
  const action = req.query?.action || body.action || 'notify';

  // ID token verification only needs the Firebase project ID and Google's
  // public keys. Keep this app separate from the privileged push client.
  const forRelay = action === 'turn';
  const fb = forRelay ? null : getFirebaseServices();
  if (!forRelay && !fb) {
    return res.status(503).json({ ok: false, error: 'Push notifications require Firebase Admin credentials.' });
  }

  const authHeader = req.headers.authorization || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  }

  let decoded;
  try {
    let auth = fb?.auth;
    if (forRelay) {
      const verifier = admin.apps.find(app => app.name === 'relay-verifier') ||
        admin.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID }, 'relay-verifier');
      auth = verifier.auth();
    }
    decoded = await auth.verifyIdToken(idToken);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid Firebase ID token' });
  }

  const callerUid = decoded.uid;

  // 1. Short-lived TURN credential endpoint
  if (forRelay) {
    res.setHeader('Cache-Control', 'private, no-store');
    const iceServers = await buildTurnIceServers(callerUid);
    return res.status(200).json({ iceServers, ttl: 3600 });
  }

  const { db, messaging } = fb;

  // 2. Push notification endpoint for messages & calls
  const {
    type = 'message', // 'message' | 'call' | 'call_cancel'
    recipientUid,
    groupId = '',
    cid = '',
    callId = '',
    isVideo = false,
    senderName = '',
    text = '',
    messageKey = ''
  } = body;

  if (!recipientUid && !groupId) {
    return res.status(400).json({ error: 'recipientUid or groupId is required' });
  }

  const callerDisSnap = await db.ref(`disabled/${callerUid}`).once('value');
  if (callerDisSnap.val() === true) {
    return res.status(403).json({ error: 'Caller account is disabled' });
  }

  let targetUids = [];
  if (groupId && groupId.startsWith('g_')) {
    const memSnap = await db.ref(`groups/${groupId}/members`).once('value');
    const memObj = memSnap.val() || {};
    if (!memObj[callerUid]) {
      return res.status(403).json({ error: 'Caller is not a member of this group' });
    }
    targetUids = Object.keys(memObj).filter((u) => u && u !== callerUid);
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
      senderName: isCall ? String(senderName || 'Stealth') : 'Stealth',
      peerId: String(groupId && groupId.startsWith('g_') ? groupId : callerUid),
      groupId: String(groupId || ''),
      cid: String(resolvedCid),
      callId: String(callId || ''),
      isVideo: String(!!isVideo),
      text: isCall ? String(text || '').slice(0, 500) : 'New message',
      messageKey: String(messageKey || ''),
      ts: String(Date.now())
    };

    const response = await messaging.sendEachForMulticast({
      tokens,
      data: dataPayload,
      ...(type === 'call_cancel' ? {} : {
        notification: { title: 'Stealth', body: isCall ? 'Incoming call' : 'New message' }
      }),
      android: {
        priority: 'high',
        ttl: ttlSeconds * 1000
      }
    });

    totalSent += response.successCount;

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
          if (
            invalidTokens.includes(k) ||
            invalidTokens.includes(v) ||
            (v && invalidTokens.includes(v.token))
          ) {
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