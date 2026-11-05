import React, { useEffect } from 'react';
import './firebaseConfig.js';

const LOGO_DATA_URI = "/logo.png?v=3.4";
const LOGO_DATA_URI = "/logo.png?v=3.4";

function loadSingleScript(src, isReadyFn) {
  if (isReadyFn && isReadyFn()) return Promise.resolve();
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === '1' || (isReadyFn && isReadyFn())) return resolve();
      const timer = setTimeout(resolve, 1500);
      existing.addEventListener('load', () => { clearTimeout(timer); existing.dataset.loaded = '1'; resolve(); }, { once: true });
      existing.addEventListener('error', () => { clearTimeout(timer); resolve(); }, { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    const timer = setTimeout(resolve, 3500);
    s.onload = () => { clearTimeout(timer); s.dataset.loaded = '1'; resolve(); };
    s.onerror = () => { clearTimeout(timer); resolve(); };
    document.head.appendChild(s);
  });
}

function ensureFirebaseLoaded() {
  if (window.firebase && window.firebase.auth && window.firebase.database) {
    if (!window.firebase.messaging) {
      loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js', () => !!(window.firebase && window.firebase.messaging));
    }
    return Promise.resolve();
  }
  return loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js', () => !!window.firebase)
    .then(() => loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js', () => !!(window.firebase && window.firebase.auth)))
    .then(() => loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-database-compat.js', () => !!(window.firebase && window.firebase.database)))
    .then(() => {
      loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js', () => !!(window.firebase && window.firebase.messaging));
    });
}

function bootCognitoController() {
  const bootEl = document.getElementById('boot');
  if (window.__COGNITO_BOOTED__) {
    if (bootEl) bootEl.hidden = true;
    return;
  }
  window.__COGNITO_BOOTED__ = true;
/* ═══ Setup ═══════════════════════════════════════════════════ */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

window.__FIREBASE_CONFIG__ = window.__FIREBASE_CONFIG__ || {
  apiKey:            "AIzaSyBzUaAuJ0_EG-fcKrCGXHMCFcx7vzUIjmw",
  authDomain:        "lumina-chat-21207.firebaseapp.com",
  databaseURL:       "https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:         "lumina-chat-21207",
  storageBucket:     "lumina-chat-21207.firebasestorage.app",
  messagingSenderId: "1008255883121",
  appId:             "1:1008255883121:web:b92e1601299f0f9319c8d0",
};
if (!firebase.apps || !firebase.apps.length) { firebase.initializeApp(window.__FIREBASE_CONFIG__); }
const auth = firebase.auth();
const db   = firebase.database();
const TS   = firebase.database.ServerValue.TIMESTAMP;
const PAGE = 40;                       // messages loaded per page
const LOGO = ($('link[rel="icon"]') && $('link[rel="icon"]').href) || LOGO_DATA_URI;
const APP_NAME = 'Cognito';                    // the app's name — change it here (and in <title>)
const APP_VERSION_CODE = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionCode === 'function')
  ? (Number(window.CognitoAndroid.getVersionCode()) || 15)
  : 15;
  ? (Number(window.CognitoAndroid.getVersionCode()) || 15)
  : 15;
const APP_VERSION_NAME = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionName === 'function')
  ? (String(window.CognitoAndroid.getVersionName() || '3.4.0'))
  : '3.4.0';
  ? (String(window.CognitoAndroid.getVersionName() || '3.4.0'))
  : '3.4.0';
$$('[data-app]').forEach(e => { e.textContent = APP_NAME; });

const UN_RE = /^[a-z0-9_.]{3,20}$/;
const UN_COOLDOWN = 15 * 864e5;            // a username can change once every 15 days
// Messages disappear after this long. They vanish from the screen at that exact moment and are physically
// deleted from the database by whoever opens the app next (the free plan has no server timer).
// Keep this equal to the TTL in the rules file.
const MESSAGE_TTL_HOURS = 24;
const TTL = MESSAGE_TTL_HOURS * 3600e3;
const FCM_VAPID_KEY = 'BIOqqE0yZo2WTR9QaUGWwPSTwndwomIKuxezVGHVvmHcj63eUII9W8cthXUZvE5CK8hZRrzvHho1aXwJ0Q1g_38';
const chatTtlModes = new Map();             // cid -> 'permanent' (default) | '24h'
function syncTtlBannerText(cid) {
  let curTtl = null;
  try { if (S && S.cur) curTtl = S.cur.ttlMode; } catch {}
  const mode = (cid && chatTtlModes.get(cid)) || curTtl || 'permanent';
  const noteEl = $('#ttl-note');
  if (noteEl) {
    noteEl.textContent = mode === '24h'
      ? '⏱️ Disappearing messages: 24 hr · Messages disappear after 24h'
      : '🔒 Disappearing messages: Off · Tap for 24 hr';
  }
  const cmTtl = $('#cm-ttl');
  if (cmTtl) {
    cmTtl.innerHTML = mode === '24h'
      ? '<span>Disappearing messages: 24 hr</span><span class="dd-ic">24h</span>'
      : '<span>Disappearing messages: Off</span><span class="dd-ic">Off</span>';
  }
}
syncTtlBannerText(null);
if ($('#pf-ttl')) $('#pf-ttl').textContent = '🔒 Disappearing messages: Off by default (24 hr option per chat)';
let serverOffset = 0;                       // corrects for a wrong clock on this device
const nowMs = () => Date.now() + serverOffset;
const expiredStatus = ts => !!ts && nowMs() - ts >= TTL;
const isChat24h = cid => {
  if (!cid) {
    try { if (S && S.cur) cid = S.cur.cid; } catch {}
  }
  return cid ? chatTtlModes.get(cid) === '24h' : false;
};
const expired = (ts, cid) => !!ts && isChat24h(cid) && (nowMs() - ts >= TTL);
const PURGE_MARGIN = 5000;                  // database deletes wait this long past expiry (the clock is already corrected by serverOffset)

let swReg = null;                      // service worker (Android Chrome needs it for notifications)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(r => { swReg = r; }).catch(() => {});
  navigator.serviceWorker.ready.then(r => { swReg = r; }).catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.type === 'OPEN_CHAT' && e.data.uid) {
      nav('#/u/' + encodeURIComponent(e.data.uid));
    }
  });
}

const store = {
  get(k)   { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch {} },
};
const prefs = { notif: true, sound: true };
try { Object.assign(prefs, JSON.parse(store.get('cognito.prefs') || '{}')); } catch {}
const savePrefs = () => store.set('cognito.prefs', JSON.stringify(prefs));

/* ── Aurora Gradient Theme (Dark Gradient default + Light Gradient option) ── */
prefs.notif = true;
function currentTheme() {
  const saved = store.get('cognito.theme');
  return saved === 'light' ? 'light' : 'dark';
}
function currentWp() { return 'gradient'; }
function applyTheme(t = currentTheme()) {
  const mode = t === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = mode;
  document.documentElement.dataset.wp = 'gradient';
  store.set('cognito.theme', mode);
  store.set('cognito.wp', 'gradient');
  const ic = $('#theme-ic');
  if (ic) ic.innerHTML = `<use href="#i-${mode === 'dark' ? 'sun' : 'moon'}"/>`;
  $$('meta[name="theme-color"]').forEach(m => { m.content = mode === 'dark' ? '#030914' : '#e6e8f0'; });
}
function applyWp() { applyTheme(); }
applyTheme();
if ($('#theme-btn')) {
  $('#theme-btn').addEventListener('click', () => {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  });
}

/* ═══ State ═══════════════════════════════════════════════════ */
const localStatusComments = new Map(); // uid → Array<{ id, uid, name, text, ts }>
const chatMessagesCache = new Map();   // cid → Array<Message>
const prefetchedChats = new Set();     // cid set
let activeProfileUid = null;           // Req 1: Full separate Apple Messages-style UserProfileScreen UID
let activeProfileHeartGlow = false;
let activeGroupProfileGid = null;      // Full separate Apple Messages-style GroupProfileScreen GID
let commentSheetStatusUid = null;
let lastSignedOutUid = store.get('cognito.lastSignedOutUid') || '';
let presenceHeartbeatTimer = 0;
const PRESENCE_STALE_MS = 6 * 60 * 1000;
const POLL_PREFIX = '[POLL]';
const ONE_TIME_PREFIX = '[1X]';
const CALL_PREFIX = '[CALL]';
const openedOneTimeKeys = new Set();
const mutedChatsSet = new Set();
const handledCallKeys = new Set();
let lastCallEndedAtMs = 0;

function isPollMessage(text) {
  return typeof text === 'string' && text.startsWith(POLL_PREFIX);
}
function parsePollPayload(text) {
  if (!isPollMessage(text)) return null;
  try {
    const raw = text.slice(POLL_PREFIX.length).trim();
    const obj = JSON.parse(raw);
    const q = String((obj && obj.q) || '').trim();
    const arr = Array.isArray(obj && obj.opts) ? obj.opts : [];
    const opts = arr.map(x => String(x || '').trim()).filter(Boolean);
    return (q && opts.length >= 2) ? { question: q, options: opts } : null;
  } catch {
    return null;
  }
}
function isOneTimePhotoMessage(text, th = '') {
  return (typeof text === 'string' && text.startsWith(ONE_TIME_PREFIX)) || th === '1x';
}
function oneTimePhotoCaption(text) {
  return typeof text === 'string' ? text.replace(ONE_TIME_PREFIX, '').trim() : '';
}
function isOneTimePhotoOpened(key, reactsMap = {}) {
  if (openedOneTimeKeys.has(key)) return true;
  return Object.values(reactsMap || {}).some(v => v === '1x_open' || v === '1x_opened');
}
function isCallMessage(text) {
  return typeof text === 'string' && text.startsWith(CALL_PREFIX);
}
function parseCallPayload(text) {
  if (!isCallMessage(text)) return null;
  try {
    const obj = JSON.parse(text.slice(CALL_PREFIX.length).trim());
    return {
      callType: obj.type === 'video' ? 'video' : 'audio',
      callerUid: String(obj.caller || ''),
      state: String(obj.state || 'ringing'),
      durationSec: Number(obj.dur || 0),
    };
  } catch {
    return null;
  }
}
function formatMessagePreview(text, hasThumb = false) {
  const s = String(text || '');
  if (isPollMessage(s)) {
    const p = parsePollPayload(s);
    return p ? ('Poll: ' + p.question) : 'Poll';
  }
  if (isOneTimePhotoMessage(s)) return '1× Photo';
  if (isCallMessage(s)) {
    const c = parseCallPayload(s);
    const kind = c && c.callType === 'video' ? 'Video call' : 'Voice call';
    if (!c) return kind;
    if (c.state === 'declined') return kind + ' · Declined';
    if (c.state === 'ended') return c.durationSec > 0 ? (kind + ' · ' + c.durationSec + 's') : (kind + ' · Ended');
    if (c.state === 'connected') return kind + ' · In progress';
    return kind;
  }
  if (s === 'Call connected') return 'Call · In progress';
  if (s.startsWith('Incoming video call|')) return 'Incoming video call';
  if (s.startsWith('Incoming voice call|')) return 'Incoming voice call';
  if (!s.trim()) return hasThumb ? 'Photo' : 'Message';
  return s;
}
function isChatMuted(uid) {
  return !!uid && mutedChatsSet.has(uid);
}
function toggleMuteChat(uid) {
  if (!uid || !S.me) return;
  if (mutedChatsSet.has(uid)) mutedChatsSet.delete(uid);
  else mutedChatsSet.add(uid);
  try { store.set('cognito.muted.' + S.me.uid, JSON.stringify([...mutedChatsSet])); } catch {}
  toast(mutedChatsSet.has(uid) ? ('Muted notifications for ' + firstName(nameOf(uid))) : 'Notifications unmuted');
  if (activeProfileUid === uid) renderUserProfileScreen(uid);
  schedule();
}

const localStatusComments = new Map(); // uid → Array<{ id, uid, name, text, ts }>
const chatMessagesCache = new Map();   // cid → Array<Message>
const prefetchedChats = new Set();     // cid set
let activeProfileUid = null;           // Req 1: Full separate Apple Messages-style UserProfileScreen UID
let activeProfileHeartGlow = false;
let activeGroupProfileGid = null;      // Full separate Apple Messages-style GroupProfileScreen GID
let commentSheetStatusUid = null;
let lastSignedOutUid = store.get('cognito.lastSignedOutUid') || '';
let presenceHeartbeatTimer = 0;
const PRESENCE_STALE_MS = 6 * 60 * 1000;
const POLL_PREFIX = '[POLL]';
const ONE_TIME_PREFIX = '[1X]';
const CALL_PREFIX = '[CALL]';
const openedOneTimeKeys = new Set();
const mutedChatsSet = new Set();
const handledCallKeys = new Set();
let lastCallEndedAtMs = 0;

function isPollMessage(text) {
  return typeof text === 'string' && text.startsWith(POLL_PREFIX);
}
function parsePollPayload(text) {
  if (!isPollMessage(text)) return null;
  try {
    const raw = text.slice(POLL_PREFIX.length).trim();
    const obj = JSON.parse(raw);
    const q = String((obj && obj.q) || '').trim();
    const arr = Array.isArray(obj && obj.opts) ? obj.opts : [];
    const opts = arr.map(x => String(x || '').trim()).filter(Boolean);
    return (q && opts.length >= 2) ? { question: q, options: opts } : null;
  } catch {
    return null;
  }
}
function isOneTimePhotoMessage(text, th = '') {
  return (typeof text === 'string' && text.startsWith(ONE_TIME_PREFIX)) || th === '1x';
}
function oneTimePhotoCaption(text) {
  return typeof text === 'string' ? text.replace(ONE_TIME_PREFIX, '').trim() : '';
}
function isOneTimePhotoOpened(key, reactsMap = {}) {
  if (openedOneTimeKeys.has(key)) return true;
  return Object.values(reactsMap || {}).some(v => v === '1x_open' || v === '1x_opened');
}
function isCallMessage(text) {
  return typeof text === 'string' && text.startsWith(CALL_PREFIX);
}
function parseCallPayload(text) {
  if (!isCallMessage(text)) return null;
  try {
    const obj = JSON.parse(text.slice(CALL_PREFIX.length).trim());
    return {
      callType: obj.type === 'video' ? 'video' : 'audio',
      callerUid: String(obj.caller || ''),
      state: String(obj.state || 'ringing'),
      durationSec: Number(obj.dur || 0),
    };
  } catch {
    return null;
  }
}
function formatMessagePreview(text, hasThumb = false) {
  const s = String(text || '');
  if (isPollMessage(s)) {
    const p = parsePollPayload(s);
    return p ? ('Poll: ' + p.question) : 'Poll';
  }
  if (isOneTimePhotoMessage(s)) return '1× Photo';
  if (isCallMessage(s)) {
    const c = parseCallPayload(s);
    const kind = c && c.callType === 'video' ? 'Video call' : 'Voice call';
    if (!c) return kind;
    if (c.state === 'declined') return kind + ' · Declined';
    if (c.state === 'ended') return c.durationSec > 0 ? (kind + ' · ' + c.durationSec + 's') : (kind + ' · Ended');
    if (c.state === 'connected') return kind + ' · In progress';
    return kind;
  }
  if (s === 'Call connected') return 'Call · In progress';
  if (s.startsWith('Incoming video call|')) return 'Incoming video call';
  if (s.startsWith('Incoming voice call|')) return 'Incoming voice call';
  if (!s.trim()) return hasThumb ? 'Photo' : 'Message';
  return s;
}
function isChatMuted(uid) {
  return !!uid && mutedChatsSet.has(uid);
}
function toggleMuteChat(uid) {
  if (!uid || !S.me) return;
  if (mutedChatsSet.has(uid)) mutedChatsSet.delete(uid);
  else mutedChatsSet.add(uid);
  try { store.set('cognito.muted.' + S.me.uid, JSON.stringify([...mutedChatsSet])); } catch {}
  toast(mutedChatsSet.has(uid) ? ('Muted notifications for ' + firstName(nameOf(uid))) : 'Notifications unmuted');
  if (activeProfileUid === uid) renderUserProfileScreen(uid);
  schedule();
}

const S = {
  me: null,
  users: new Map(),      // uid → { uid, name, username, usernameChangedAt, bio?, pv, photoURL? }
  presence: new Map(),   // uid → { online, lastSeen }
  presencePub: new Map(),// uid → { online, lastSeen }
  presencePub: new Map(),// uid → { online, lastSeen }
  statuses: new Map(),   // uid → { uid, ts, type: 'text'|'image', text?, bg?, img? }
  statusMeta: new Map(), // uid → { views: { viewerUid: ts }, likes: { viewerUid: true }, comments: [] }
  statusMeta: new Map(), // uid → { views: { viewerUid: ts }, likes: { viewerUid: true }, comments: [] }
  seenSt: new Set(),     // 'uid|ts' of viewed statuses
  groups: new Map(),     // gid → { gid, name, bio, photo, owner, createdAt, members: { uid: 'admin'|'member' } }
  userMeta: new Map(),   // uid → { loc, ip, tz, dev, ts } (admin login location view)
  appUpdate: null,       // { versionCode, versionName, apkUrl, notes, force, updatedAt }
  index: new Map(),      // otherUidOrGid → { last, ts, from, unread, pinned?, senderName? }
  contacts: new Map(),   // uid → timestamp          (accepted friends)
  incoming: new Map(),   // uid → { ts, status }     (pending requests sent to me)
  sent: new Map(),       // uid → 'pending'|'declined'|null   (requests I sent; loaded on demand)
  accepting: new Set(),
  photos: new Map(),     // uid → data URL
  cur: null,             // open conversation
  filter: 'all', q: '', fq: '',
  ready: false,
  isAdmin: false,
  blocked: new Map(),    // uid → timestamp   (people I blocked)
  disabled: new Set(),   // uids an admin has locked out
  seen: 'contacts',      // who sees my online / last seen: everyone | contacts | nobody
  photoMode: 'everyone', // who sees my profile photo
  namePass: false,       // an admin allowed me to change my username early
  passes: new Set(),     // (admins) people allowed to change their username early
  tab: 'chats',
  found: null,           // result of the last exact-username lookup: { q, uid|null }
  kicked: false,
};
let offs = [];           // global listener detach fns
const photoFetch = new Map();

/* ── Req 3: Persistent Phone Memory / LocalStorage Cache (0ms Instant Hydration) ── */
function saveChatMessagesToPhoneMemory(cid, msgsList) {
  if (!cid || !S.me || !S.me.uid) return;
  const clean = (msgsList || [])
    .filter(m => m && m.key && !m.key.startsWith('cs_') && !m.key.startsWith('csv_') && !cIsPendingOrFailed(m.key))
    .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
    .slice(-80)
    .map(m => ({
      key: m.key, uid: m.uid, text: m.text || '', timestamp: m.timestamp || 0,
      th: m.th || '', iw: m.iw || 0, ih: m.ih || 0,
      del: !!m.del, sys: !!m.sys, edited: !!m.edited,
      replyTo: m.replyTo || null,
    }));
  chatMessagesCache.set(cid, clean);
  store.set('cognito.m.' + S.me.uid + '.' + cid, JSON.stringify(clean));
}
function cIsPendingOrFailed(key) {
  return !!(S.cur && (S.cur.pending.has(key) || S.cur.failed.has(key)));
}
function loadChatMessagesFromPhoneMemorySync(cid) {
  if (chatMessagesCache.has(cid)) {
    const ram = chatMessagesCache.get(cid);
    if (ram && ram.length) return ram.filter(m => !expired(m.timestamp, cid));
  }
  if (!cid || !S.me || !S.me.uid) return [];
  try {
    const raw = store.get('cognito.m.' + S.me.uid + '.' + cid);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const valid = arr.filter(m => m && m.key && !m.key.startsWith('cs_') && !m.key.startsWith('csv_') && m.uid && !expired(m.timestamp, cid));
    if (valid.length) chatMessagesCache.set(cid, valid);
    return valid;
  } catch { return []; }
}
function saveChatIndexToPhoneMemory() {
  if (!S.me || !S.me.uid) return;
  try {
    const arr = [...S.index.entries()].map(([peerUid, v]) => ({ peerUid, ...v }));
    store.set('cognito.idx.' + S.me.uid, JSON.stringify(arr));
  } catch {}
}
function saveUsersToPhoneMemory() {
  if (!S.me || !S.me.uid) return;
  try {
    const arr = [...S.users.values()].map(u => ({
      uid: u.uid, name: u.name || 'Member', username: u.username || '',
      usernameChangedAt: u.usernameChangedAt || 0, verified: !!u.verified, pv: u.pv || 0, bio: ''
    }));
    store.set('cognito.u.' + S.me.uid, JSON.stringify(arr));
  } catch {}
}
function restoreIndexAndUsersFromPhoneMemory(uid) {
  if (!uid) return;
  try {
    const uArr = JSON.parse(store.get('cognito.u.' + uid) || '[]');
    uArr.forEach(u => {
      if (u && u.uid && !S.users.has(u.uid)) S.users.set(u.uid, { ...u, bio: '' });
    });
  } catch {}
  try {
    const idxArr = JSON.parse(store.get('cognito.idx.' + uid) || '[]');
    idxArr.forEach(it => {
      if (it && it.peerUid && !S.index.has(it.peerUid)) {
        const { peerUid, ...rest } = it;
        S.index.set(peerUid, rest);
      }
    });
  } catch {}
}
function prefetchChatMessagesToPhoneMemory(peerUid) {
  if (!S.me || !S.me.uid || !peerUid) return;
  const myUid = S.me.uid, cid = chatId(myUid, peerUid);
  if (prefetchedChats.has(cid)) return;
  prefetchedChats.add(cid);
  loadChatMessagesFromPhoneMemorySync(cid);
  db.ref('chats/' + cid + '/messages').orderByChild('timestamp').limitToLast(PAGE).once('value')
    .then(snap => {
      if (!S.me || S.me.uid !== myUid || (S.cur && S.cur.uid === peerUid)) return;
      const list = [];
      snap.forEach(ch => {
        const m = ch.val();
        if (m && !expired(m.timestamp, cid)) {
          list.push({ ...m, key: ch.key });
        }
      });
      if (list.length) saveChatMessagesToPhoneMemory(cid, list);
    }).catch(() => {});
}

/* ── Req 3: Persistent Phone Memory / LocalStorage Cache (0ms Instant Hydration) ── */
function saveChatMessagesToPhoneMemory(cid, msgsList) {
  if (!cid || !S.me || !S.me.uid) return;
  const clean = (msgsList || [])
    .filter(m => m && m.key && !m.key.startsWith('cs_') && !m.key.startsWith('csv_') && !cIsPendingOrFailed(m.key))
    .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
    .slice(-80)
    .map(m => ({
      key: m.key, uid: m.uid, text: m.text || '', timestamp: m.timestamp || 0,
      th: m.th || '', iw: m.iw || 0, ih: m.ih || 0,
      del: !!m.del, sys: !!m.sys, edited: !!m.edited,
      replyTo: m.replyTo || null,
    }));
  chatMessagesCache.set(cid, clean);
  store.set('cognito.m.' + S.me.uid + '.' + cid, JSON.stringify(clean));
}
function cIsPendingOrFailed(key) {
  return !!(S.cur && (S.cur.pending.has(key) || S.cur.failed.has(key)));
}
function loadChatMessagesFromPhoneMemorySync(cid) {
  if (chatMessagesCache.has(cid)) {
    const ram = chatMessagesCache.get(cid);
    if (ram && ram.length) return ram.filter(m => !expired(m.timestamp, cid));
  }
  if (!cid || !S.me || !S.me.uid) return [];
  try {
    const raw = store.get('cognito.m.' + S.me.uid + '.' + cid);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const valid = arr.filter(m => m && m.key && !m.key.startsWith('cs_') && !m.key.startsWith('csv_') && m.uid && !expired(m.timestamp, cid));
    if (valid.length) chatMessagesCache.set(cid, valid);
    return valid;
  } catch { return []; }
}
function saveChatIndexToPhoneMemory() {
  if (!S.me || !S.me.uid) return;
  try {
    const arr = [...S.index.entries()].map(([peerUid, v]) => ({ peerUid, ...v }));
    store.set('cognito.idx.' + S.me.uid, JSON.stringify(arr));
  } catch {}
}
function saveUsersToPhoneMemory() {
  if (!S.me || !S.me.uid) return;
  try {
    const arr = [...S.users.values()].map(u => ({
      uid: u.uid, name: u.name || 'Member', username: u.username || '',
      usernameChangedAt: u.usernameChangedAt || 0, verified: !!u.verified, pv: u.pv || 0, bio: ''
    }));
    store.set('cognito.u.' + S.me.uid, JSON.stringify(arr));
  } catch {}
}
function restoreIndexAndUsersFromPhoneMemory(uid) {
  if (!uid) return;
  try {
    const uArr = JSON.parse(store.get('cognito.u.' + uid) || '[]');
    uArr.forEach(u => {
      if (u && u.uid && !S.users.has(u.uid)) S.users.set(u.uid, { ...u, bio: '' });
    });
  } catch {}
  try {
    const idxArr = JSON.parse(store.get('cognito.idx.' + uid) || '[]');
    idxArr.forEach(it => {
      if (it && it.peerUid && !S.index.has(it.peerUid)) {
        const { peerUid, ...rest } = it;
        S.index.set(peerUid, rest);
      }
    });
  } catch {}
}
function prefetchChatMessagesToPhoneMemory(peerUid) {
  if (!S.me || !S.me.uid || !peerUid) return;
  const myUid = S.me.uid, cid = chatId(myUid, peerUid);
  if (prefetchedChats.has(cid)) return;
  prefetchedChats.add(cid);
  loadChatMessagesFromPhoneMemorySync(cid);
  db.ref('chats/' + cid + '/messages').orderByChild('timestamp').limitToLast(PAGE).once('value')
    .then(snap => {
      if (!S.me || S.me.uid !== myUid || (S.cur && S.cur.uid === peerUid)) return;
      const list = [];
      snap.forEach(ch => {
        const m = ch.val();
        if (m && !expired(m.timestamp, cid)) {
          list.push({ ...m, key: ch.key });
        }
      });
      if (list.length) saveChatMessagesToPhoneMemory(cid, list);
    }).catch(() => {});
}

/* ═══ Helpers ═════════════════════════════════════════════════ */
const mobile  = () => matchMedia('(max-width:859px)').matches;
const isGroup = id => typeof id === 'string' && id.startsWith('g_') && !id.startsWith('g_loc_');
const chatId  = (a, b) => isGroup(b) ? b : (isGroup(a) ? a : (a < b ? a + '_' + b : b + '_' + a));
const nameOf  = uid => {
  if (!uid) return 'Member';
  if (isGroup(uid)) return (S.groups.get(uid) || {}).name || 'Group Chat';
  return (S.me && uid === S.me.uid) ? S.me.name : ((S.users.get(uid) || {}).name || 'Member');
};
const firstName = n => String(n).trim().split(/\s+/)[0];
function isEffectiveOnline(uid, p) {
  if (!p || !p.online) return false;
  const ls = Number(p.lastSeen) || 0;
  if (uid && uid === lastSignedOutUid && (!S.me || uid !== S.me.uid) && ls > 0 && (nowMs() - ls) > 15000) return false;
  if (ls > 0 && (nowMs() - ls) > PRESENCE_STALE_MS) return false;
  return true;
}
const isOnline  = uid => !isGroup(uid) && isEffectiveOnline(uid, S.presence.get(uid));
function isEffectiveOnline(uid, p) {
  if (!p || !p.online) return false;
  const ls = Number(p.lastSeen) || 0;
  if (uid && uid === lastSignedOutUid && (!S.me || uid !== S.me.uid) && ls > 0 && (nowMs() - ls) > 15000) return false;
  if (ls > 0 && (nowMs() - ls) > PRESENCE_STALE_MS) return false;
  return true;
}
const isOnline  = uid => !isGroup(uid) && isEffectiveOnline(uid, S.presence.get(uid));
const isViewing = uid => !!(S.cur && S.cur.uid === uid && !document.hidden);

function hue(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
function initials(n) {
  const p = String(n || '?').trim().split(/\s+/);
  return (p.length > 1 ? p[0][0] + p[1][0] : String(n || '?').slice(0, 2)).toUpperCase();
}

const fmtTime = ts => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dayKey  = ts => { const d = new Date(ts); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
function isYesterday(ts) { const y = new Date(); y.setDate(y.getDate() - 1); return dayKey(ts) === dayKey(y); }
function dayLabel(ts) {
  if (dayKey(ts) === dayKey(Date.now())) return 'Today';
  if (isYesterday(ts)) return 'Yesterday';
  const o = { weekday: 'long', month: 'short', day: 'numeric' };
  if (new Date(ts).getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
  return new Date(ts).toLocaleDateString([], o);
}
function listTime(ts) {
  if (dayKey(ts) === dayKey(Date.now())) return fmtTime(ts);
  if (isYesterday(ts)) return 'Yesterday';
  if (Date.now() - ts < 6 * 864e5) return new Date(ts).toLocaleDateString([], { weekday: 'short' });
  return new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'short' });
}
function seenText(ts) {
  if (dayKey(ts) === dayKey(Date.now())) return 'today at ' + fmtTime(ts);
  if (isYesterday(ts)) return 'yesterday at ' + fmtTime(ts);
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' at ' + fmtTime(ts);
}

let toastT;
function toast(msg, err) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3200);
}
let deniedShown = false;
function onDenied(e) {
  if (e && e.code === 'PERMISSION_DENIED' && !deniedShown) {
    deniedShown = true;
    toast('Database rules are blocking ' + APP_NAME + '. Publish the latest rules in Firebase.', true);
  }
  console.warn('[' + APP_NAME + '] listener error:', e && (e.code || e.message));
}
function listen(ref, evt, fn) {
  ref.on(evt, fn, onDenied);
  offs.push(() => ref.off(evt, fn));
}
const raf = fn => requestAnimationFrame(fn);

/* ═══ Names with verified badge ═══════════════════════════════ */
function paintName(el, uid, text) {
  const t = text != null ? text : nameOf(uid), v = !!(S.users.get(uid) || {}).verified, key = t + (v ? '|v' : '');
  if (el.dataset.k === key) return;
  el.dataset.k = key; el.textContent = '';
  const n = document.createElement('span'); n.className = 'nt'; n.textContent = t; el.appendChild(n);
  if (v) el.insertAdjacentHTML('beforeend', '<svg class="vb" role="img" aria-label="Verified"><use href="#i-verified"/></svg>');
}

/* ═══ Avatars (photos are fetched lazily and cached) ══════════ */
function avw(uid, size) {
  const w = document.createElement('span');
  w.className = 'avw'; w.dataset.uid = uid;
  w.style.setProperty('--s', size + 'px');
  w.style.setProperty('--h', hue(uid));
  w.innerHTML = '<span class="av"></span><i class="dot"></i>';
  paint(w);
  return w;
}
function safeImgSrc(s) {
  return typeof s === 'string' && /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s) ? s : '';
}
function paint(w) {
  const uid = w.dataset.uid, av = w.firstElementChild;
  const rawPhoto = isGroup(uid) ? ((S.groups.get(uid) || {}).photo || null) : S.photos.get(uid);
  const photo = safeImgSrc(rawPhoto);
  if (!photo && !isGroup(uid)) wantPhoto(uid);     // photos are fetched only for avatars that are actually shown
  if (photo) {
    let img = av.firstElementChild;
    if (!img) { av.textContent = ''; img = new Image(); img.alt = ''; img.decoding = 'async'; av.appendChild(img); }
    if (img.getAttribute('src') !== photo) img.src = photo;
  } else {
    const t = initials(nameOf(uid));
    if (av.textContent !== t || av.firstElementChild) av.textContent = t;
  }
  const on = S.me && uid !== S.me.uid && isOnline(uid);
  const inDm = !!(S.me && uid !== S.me.uid && S.cur && S.cur.uid === uid && S.cur.partnerInChat);
  w.classList.toggle('on', on);
  w.classList.toggle('in-dm', inDm);
}
function refreshAvatars(uid) {
  $$('.avw').forEach(w => { if (!uid || w.dataset.uid === uid) paint(w); });
}
function setPhoto(uid, data) {
  if (data) S.photos.set(uid, data); else S.photos.delete(uid);
  refreshAvatars(uid);
  if (S.me && uid === S.me.uid) paintProfile();
}
function wantPhoto(uid) {
  const u = S.users.get(uid);
  if (u && !S.photos.has(uid) && (u.photoURL || u.pv)) syncPhoto(u);
}
async function syncPhoto(u) {
  const uid = u.uid;
  if (u.photoURL) { setPhoto(uid, u.photoURL); return; }       // photo not migrated yet
  if (!u.pv)      { setPhoto(uid, null); return; }
  const c = store.get('cognito.p.' + uid);
  if (c) {
    const i = c.indexOf('|');
    setPhoto(uid, c.slice(i + 1));                              // show cached copy immediately
    if (c.slice(0, i) === String(u.pv)) return;                 // still current
  }
  if (photoFetch.get(uid) === u.pv) return;
  photoFetch.set(uid, u.pv);
  try {
    const d = (await db.ref('photos/' + uid).once('value')).val();
    if (d) { store.set('cognito.p.' + uid, u.pv + '|' + d); setPhoto(uid, d); } else setPhoto(uid, null);
  } catch (e) {                                   // hidden from me by their privacy setting
    if (e && e.code === 'PERMISSION_DENIED') { store.set('cognito.p.' + uid, ''); setPhoto(uid, null); } else onDenied(e);
  }
}

/* ═══ Account: sign in · register · verify · username ═══════ */
const AUTH_ERR = {
  'auth/user-not-found': 'No account found with that email.',
  'auth/wrong-password': 'Incorrect password.',
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Try again in a few minutes.',
  'auth/network-request-failed': 'No connection. Check your network.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in.',
  'auth/weak-password': 'Choose a stronger password (at least 8 characters).',
  'auth/operation-not-allowed': 'This is not enabled in Firebase yet.',
  'auth/requires-recent-login': 'Please sign in again, then retry.',
};
const errText = (e, fallback) => AUTH_ERR[e && e.code] || fallback || 'Something went wrong. Try again.';

const PANELS = ['login', 'register', 'gate'];
function showPanel(name) {
  PANELS.forEach(p => { $('#' + p).hidden = p !== name; });
  const tabs = $('#auth-tabs');
  if (tabs) {
    tabs.hidden = name === 'gate';
    $('#tab-login').classList.toggle('on', name === 'login');
    $('#tab-register').classList.toggle('on', name === 'register');
  }
  $('#auth').hidden = false; $('#app').hidden = true; $('#boot').hidden = true;
}
$('#tab-login').addEventListener('click', () => { authMsg(''); showPanel('login'); });
$('#tab-register').addEventListener('click', () => { setMsg('#r-err', ''); showPanel('register'); });
$$('.pw-eye').forEach(btn => {
  btn.addEventListener('click', () => {
    const inp = $('#' + btn.dataset.for);
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    btn.innerHTML = '<svg class="ic"><use href="' + (show ? '#i-eye-off' : '#i-eye') + '"/></svg>';
  });
});
$('#r-user').addEventListener('input', () => {
  const badge = $('#r-un-badge'), val = $('#r-user').value.trim().toLowerCase();
  if (!val || val.length < 3) { badge.hidden = true; return; }
  debounceCheck('#r-user', '#r-err', null, st => {
    setMsg('#r-err', '');
    if (!st) { badge.hidden = true; return; }
    badge.hidden = false;
    badge.className = 'un-live-badge ' + (st === 'ok' ? 'ok' : 'bad');
    badge.textContent = st === 'ok' ? '✓ Available' : (st === 'taken' ? 'Taken' : 'Invalid');
  });
});
function setMsg(sel, text, kind) { const e = $(sel); e.textContent = text || ''; e.className = 'status' + (kind ? ' ' + kind : ''); }
const authMsg = (t, ok) => setMsg('#auth-err', t, t ? (ok ? 'ok' : 'bad') : '');

let authSeq = 0, registering = false;
let pending = null;                         // sign-up details carried until the username is claimed
try { pending = JSON.parse(sessionStorage.getItem('cognito.pending') || 'null'); } catch {}
const savePending = () => { try { if (pending) sessionStorage.setItem('cognito.pending', JSON.stringify(pending)); else sessionStorage.removeItem('cognito.pending'); } catch {} };


for (const sel of ['#r-user', '#g-user', '#un-in']) {
  $(sel).addEventListener('input', e => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); });
}

async function readRetry(path, tries = 3) {     // the first read right after verifying can race the token refresh
  for (let i = 0; ; i++) {
    try { return (await db.ref(path).once('value')).val(); }
    catch (e) { if (i >= tries - 1 || !e || e.code !== 'PERMISSION_DENIED') throw e; await new Promise(r => setTimeout(r, 700)); }
  }
}

/* sign in */
$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#email').value.trim(), pass = $('#pass').value, btn = $('#auth-btn');
  if (!email || !pass) return authMsg('Enter your email and password.');
  authMsg(''); btn.disabled = true; btn.textContent = 'Signing in…';
  try { await auth.signInWithEmailAndPassword(email, pass); }
  catch (err) { authMsg(errText(err)); }
  finally { btn.disabled = false; btn.textContent = 'Sign in'; }
});
$('#forgot').addEventListener('click', async () => {
  const email = $('#email').value.trim();
  if (!email) return authMsg('Enter your email above first.');
  try { await auth.sendPasswordResetEmail(email); authMsg('Reset link sent to ' + email + '.', true); }
  catch (err) { authMsg(errText(err, 'Couldn’t send the reset email.')); }
});

const FAKE_EMAIL_DOMAINS = new Set([
  'mailinator.com','tempmail.com','temp-mail.org','10minutemail.com','guerrillamail.com','yopmail.com',
  'trashmail.com','getnada.com','sharklasers.com','maildrop.cc','dispostable.com','fakeinbox.com',
  'throwawaymail.com','mohmal.com','emailondeck.com','burnermail.io','tempmailo.com','crazymailing.com',
  'mailnesia.com','mytemp.email','nada.ltd','dropmail.me','harakirimail.com','mailcatch.com',
  'mintemail.com','spamgourmet.com','incognitomail.org','tempail.com','example.com','test.com',
  'fake.com','asdf.com','tempmail.net','temp-mail.io','yopmail.fr','yopmail.net','guerrillamailblock.com',
  'grr.la','pokemail.net','spam4.me','tmpmail.net','tmpmail.org','mailpoof.com','tempr.email','discard.email'
]);
function isFakeOrDisposableEmail(email) {
  const m = String(email || '').trim().toLowerCase().match(/^([^\s@]+)@([^\s@]+\.([a-z]{2,15}))$/);
  if (!m) return 'Enter a valid email address.';
  const local = m[1], domain = m[2];
  if (local.length < 2 || /^[0-9]+$/.test(local)) return 'Please enter your real personal email address.';
  if (FAKE_EMAIL_DOMAINS.has(domain) || /(tempmail|10minutemail|trashmail|fakemail|mailinator|yopmail|guerrilla|throwaway|burner|temp-mail|disposable)/.test(domain)) {
    return 'Temporary or disposable email addresses are not allowed. Use your real email.';
  }
  return '';
}
function randomTempPassword() {
  const arr = new Uint8Array(24);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(arr);
  else for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  return 'Cg!' + Array.from(arr, b => b.toString(16).padStart(2, '0')).join('') + '9aA';
}

$('#go-register').addEventListener('click', () => { setMsg('#r-err', ''); showPanel('register'); });
$('#go-login').addEventListener('click', () => { authMsg(''); showPanel('login'); });
$('#register').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('#r-name').value.trim(), username = $('#r-user').value.trim().toLowerCase(), email = $('#r-email').value.trim().toLowerCase(),
        p1 = $('#r-pass').value, p2 = $('#r-pass2').value, btn = $('#r-btn');
  const bad = t => setMsg('#r-err', t, 'bad');
  if (name.length < 2) return bad('Enter your full name.');
  if (!UN_RE.test(username) || /^\.|\.$/.test(username)) return bad('Username must be 3–20 characters: letters, numbers, dot or underscore.');
  const fakeReason = isFakeOrDisposableEmail(email);
  if (fakeReason) return bad(fakeReason);
  if (p1.length < 8) return bad('Password must be at least 8 characters.');
  if (p1 !== p2) return bad('Passwords do not match.');
  setMsg('#r-err', ''); btn.disabled = true; btn.textContent = 'Registering…';
  registering = true;
  try {
    const cred = await auth.createUserWithEmailAndPassword(email, p1);
    const st = await checkName(username, null);
    if (st !== 'ok') {
      await cred.user.delete().catch(() => {});
      registering = false; btn.disabled = false; btn.textContent = 'Register';
      nameStatus('#r-err', st, username);
      return;
    }
    await cred.user.updateProfile({ displayName: name }).catch(() => {});
    await setUsername(cred.user.uid, username, null, name);
    pending = { name, username, email }; savePending();
    store.set('cognito.pending.' + email, JSON.stringify({ name, username }));
    store.set('cognito.reqVerify.' + cred.user.uid, '1');
    await cred.user.sendEmailVerification();
    await auth.signOut().catch(() => {});
    registering = false; btn.disabled = false; btn.textContent = 'Register';
    $('#r-name').value = ''; $('#r-user').value = ''; $('#r-email').value = '';
    $('#r-pass').value = ''; $('#r-pass2').value = '';
    $('#r-un-badge').hidden = true;
    const verifyNotice = '✓ Verification email sent to ' + email + '! Click the verification link in your inbox, then sign in.';
    setMsg('#r-err', verifyNotice, 'ok');
    showPanel('login');
    $('#email').value = email;
    $('#pass').value = p1;
    authMsg(verifyNotice, true);
  } catch (err) {
    registering = false; btn.disabled = false; btn.textContent = 'Register';
    if (err && err.code === 'auth/email-already-in-use') {
      return bad('An account with this email already exists. Switch to Sign In above.');
    }
    return bad(errText(err, 'Couldn’t create the account.'));
  }
});

async function routeAuth(user) {
  const seq = ++authSeq;
  if (!user) { stop(); showPanel('login'); return; }
  if (!user.emailVerified) {
    await user.reload().catch(() => {});
    if (seq !== authSeq) return;
  }
  const reqVerify = store.get('cognito.reqVerify.' + user.uid) === '1' ||
    (user.metadata && user.metadata.creationTime && Date.parse(user.metadata.creationTime) >= Date.parse('2026-10-21T11:30:00Z'));
  if (!user.emailVerified && reqVerify) {
    const em = user.email || 'your email';
    await auth.signOut().catch(() => {});
    setTimeout(() => authMsg('Please verify your email first! Click the verification link sent to ' + em + ' (check Spam too), then tap Sign In.'), 150);
    return;
  }
  if (user.emailVerified) store.set('cognito.reqVerify.' + user.uid, '');
  const off = await db.ref('disabled/' + user.uid).once('value').then(x => x.val() === true).catch(() => false);
  if (seq !== authSeq) return;
  if (off) { await auth.signOut().catch(() => {}); setTimeout(() => authMsg('Your account has been disabled by the app owner.'), 150); return; }
  let un = null;
  try { un = await readRetry('users/' + user.uid + '/username'); }
  catch (e) {
    if (seq !== authSeq) return;
    onDenied(e);
    await auth.signOut().catch(() => {});
    setTimeout(() => authMsg('Couldn’t load your account. Check the database rules.'), 120);
    return;
  }
  if (seq !== authSeq) return;
  if (!un) {
    if (!pending && user.email) {
      try { pending = JSON.parse(store.get('cognito.pending.' + user.email.toLowerCase()) || 'null'); } catch {}
    }
    if (pending && pending.username) {          // claim the name chosen on the sign-up form
      try {
        if (await checkName(pending.username, null) === 'ok') {
          await setUsername(user.uid, pending.username, null, pending.name);
          pending = null; savePending();
          if (seq === authSeq) start(user);
          return;
        }
      } catch (e) { onDenied(e); }
      if (seq !== authSeq) return;
      showGate(user); setMsg('#g-msg', '“' + pending.username + '” isn’t available. Pick another username.', 'bad');
      return;
    }
    showGate(user); return;
  }
  start(user);
}

$('#g-out').addEventListener('click', () => { pending = null; savePending(); auth.signOut(); });

/* usernames */
async function checkName(u, mine) {
  if (!UN_RE.test(u)) return 'invalid';
  if (u === mine) return 'same';
  const owner = await readRetry('usernames/' + u);
  return owner && owner !== auth.currentUser.uid ? 'taken' : 'ok';
}
function nameStatus(sel, st, u) {
  const t = {
    invalid: ['Use 3–20 letters, numbers, dot or underscore.', 'bad'],
    taken:   ['That username is taken.', 'bad'],
    ok:      ['@' + u + ' is available', 'ok'],
    same:    ['That’s your current username.', ''],
  }[st];
  setMsg(sel, t[0], t[1]);
}
let checkT = 0;
function debounceCheck(inputSel, msgSel, mine, done) {
  clearTimeout(checkT);
  const u = $(inputSel).value;
  if (!u) { setMsg(msgSel, ''); done(null); return; }
  checkT = setTimeout(async () => {
    try { const st = await checkName(u, mine); if ($(inputSel).value !== u) return; nameStatus(msgSel, st, u); done(st); }
    catch (e) { onDenied(e); setMsg(msgSel, 'Couldn’t check availability.', 'bad'); done(null); }
  }, 320);
}
// One atomic write: claims the name, stamps the time (starts the 15-day clock), frees the old name.
async function setUsername(uid, u, old, name) {
  const up = {}, owner = await readRetry('usernames/' + u);
  if (owner !== uid) up['usernames/' + u] = uid;
  up['users/' + uid + '/username'] = u;
  up['users/' + uid + '/usernameChangedAt'] = TS;
  if (old && old !== u) up['usernames/' + old] = null;
  if (name) up['users/' + uid + '/name'] = name;
  if (S.me && S.me.uid === uid && S.namePass) up['usernamePass/' + uid] = null;     // the permission is used up
  await db.ref().update(up);
}
function showGate(user) {                      // first sign-in of an account the owner created in the console
  showPanel('gate');
  $('#g-name').value = user.displayName || (user.email || '').split('@')[0];
  $('#g-user').value = ''; setMsg('#g-msg', '');
}
$('#g-user').addEventListener('input', () => debounceCheck('#g-user', '#g-msg', null, () => {}));
$('#gate').addEventListener('submit', async e => {
  e.preventDefault();
  const user = auth.currentUser, u = $('#g-user').value, name = $('#g-name').value.trim(), btn = $('#g-btn');
  if (name.length < 2) { setMsg('#g-msg', 'Enter your name.', 'bad'); return; }
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    const st = await checkName(u, null);
    if (st !== 'ok') { nameStatus('#g-msg', st, u); return; }
    await user.updateProfile({ displayName: name }).catch(() => {});
    await setUsername(user.uid, u, null, name);
    routeAuth(user);
  } catch (err) { onDenied(err); setMsg('#g-msg', 'Couldn’t save your profile. Try again.', 'bad'); }
  finally { btn.disabled = false; btn.textContent = 'Continue'; }
});

async function signOut() {
  clearInterval(presenceHeartbeatTimer);
  presenceHeartbeatTimer = 0;
  const uid = S.me && S.me.uid;
  const prevPeer = S.cur && S.cur.uid;
  if (uid) {
    lastSignedOutUid = uid;
    store.set('cognito.lastSignedOutUid', uid);
  }
  try {
    if (uid && prevPeer) {
      const cid = chatId(uid, prevPeer);
      db.ref('chats/' + cid + '/active/' + uid).remove().catch(() => {});
      db.ref('chats/' + cid + '/typing/' + uid).remove().catch(() => {});
    }
    if (uid) {
      db.ref('fcmTokens/' + uid).remove().catch(() => {});
      const offMap = { online: false, lastSeen: TS };
      await Promise.all([
        db.ref('presence/' + uid).set(offMap).catch(() => {}),
        db.ref('presencePub/' + uid).set(offMap).catch(() => {}),
      ]);
      db.ref('presence/' + uid).onDisconnect().cancel().catch(() => {});
      db.ref('presencePub/' + uid).onDisconnect().cancel().catch(() => {});
    }
  clearInterval(presenceHeartbeatTimer);
  presenceHeartbeatTimer = 0;
  const uid = S.me && S.me.uid;
  const prevPeer = S.cur && S.cur.uid;
  if (uid) {
    lastSignedOutUid = uid;
    store.set('cognito.lastSignedOutUid', uid);
  }
  try {
    if (uid && prevPeer) {
      const cid = chatId(uid, prevPeer);
      db.ref('chats/' + cid + '/active/' + uid).remove().catch(() => {});
      db.ref('chats/' + cid + '/typing/' + uid).remove().catch(() => {});
    }
    if (uid) {
      db.ref('fcmTokens/' + uid).remove().catch(() => {});
      const offMap = { online: false, lastSeen: TS };
      await Promise.all([
        db.ref('presence/' + uid).set(offMap).catch(() => {}),
        db.ref('presencePub/' + uid).set(offMap).catch(() => {}),
      ]);
      db.ref('presence/' + uid).onDisconnect().cancel().catch(() => {});
      db.ref('presencePub/' + uid).onDisconnect().cancel().catch(() => {});
    }
  } catch {}
  await auth.signOut();
}

/* ═══ Session lifecycle ═══════════════════════════════════════ */
/* ═══ Auto-delete: messages expire after MESSAGE_TTL_HOURS ═════ */
const purged = new Map();
let hkT = 0;
async function purgeChat(base, force) {         // delete expired messages ONLY when chat ttlMode === '24h'
  if (!S.me) return;
  const cid = String(base || '').replace(/^chats\//, '');
  let mode = chatTtlModes.get(cid);
  if (!mode) {
    try { mode = (await db.ref(base + '/ttlMode').once('value')).val() || 'permanent'; chatTtlModes.set(cid, mode); } catch { mode = 'permanent'; }
  }
  if (mode !== '24h') return;
  const t = Date.now();
  if (!force && (purged.get(base) || 0) > t - 6e5) return;      // at most every 10 minutes per chat
  purged.set(base, t);
  const cutoff = nowMs() - TTL - PURGE_MARGIN;
  try {
    for (let round = 0; round < 5; round++) {                   // up to 500 messages per run
      const snap = await db.ref(base + '/messages').orderByChild('timestamp').endAt(cutoff).limitToFirst(100).once('value');
      if (!S.me || !snap.numChildren()) break;
      const up = {}, me = S.me.uid;
      snap.forEach(ch => {
        const k = ch.key, m = ch.val() || {};
        up[base + '/messages/' + k] = null;
        if (m.th) up[base + '/images/' + k] = null;
        up[base + '/reactions/' + k] = null;
        up[base + '/hidden/' + me + '/' + k] = null;
      });
      await db.ref().update(up);
      if (snap.numChildren() < 100) break;
    }
  } catch (e) { console.warn('[' + APP_NAME + '] cleanup skipped:', e && (e.code || e.message)); }
}
function cleanIndex() {                         // blank the preview / unread count of chats in 24h mode whose messages expired
  if (!S.me) return;
  S.index.forEach((v, other) => {
    const cid = chatId(S.me.uid, other);
    if (v.ts && expired(v.ts, cid) && (v.last || v.unread)) db.ref('userChats/' + S.me.uid + '/' + other).update({ last: '', unread: 0 }).catch(() => {});
  });
}
function dropExpired() {                        // remove rows that just reached the 24h limit when in 24h mode
  const c = S.cur; if (!c || c.ttlMode !== '24h') return;
  const n = c.msgs.length;
  c.msgs = c.msgs.filter(m => !expired(m.timestamp, c.cid));
  if (c.msgs.length !== n) {
    rerender();
    setTimeout(() => { if (S.cur === c) purgeChat(c.base, true); }, PURGE_MARGIN + 1000);   // then delete them for real
  }
}
function purgeStatuses() {                      // delete expired statuses (>24h) & their views/likes from DB
  if (!S.me) return;
  let changed = false;
  S.statuses.forEach((st, uid) => {
    if (!st || !st.ts || expiredStatus(st.ts)) {
      S.statuses.delete(uid); S.statusMeta.delete(uid); changed = true;
      const delay = st && st.ts ? Math.max(0, (st.ts + TTL + PURGE_MARGIN) - nowMs() + 300) : 0;
      setTimeout(() => {
        if (S.me) {
          db.ref('statuses/' + uid).remove().catch(() => {});
          db.ref('statusMeta/' + uid).remove().catch(() => {});
        }
      }, delay);
    }
  });
  if (changed) {
    if ($('#dlg-st-view').open && stViewUid && !S.statuses.has(stViewUid)) closeStatusView();
    schedule();
  }
}
function scheduleHousekeeping() {               // ONE timer aimed at the next expiry — nothing ticks in between
  clearTimeout(hkT);
  if (!S.me || document.hidden) return;
  let next = Infinity;
  S.statuses.forEach(st => { if (st && st.ts && !expiredStatus(st.ts)) next = Math.min(next, st.ts + TTL); });
  if (S.cur && S.cur.ttlMode === '24h') S.cur.msgs.forEach(m => { if (!expired(m.timestamp, S.cur.cid)) next = Math.min(next, m.timestamp + TTL); });
  if (next === Infinity) return;
  hkT = setTimeout(() => housekeeping(true), Math.min(Math.max(next - nowMs() + 500, 1000), 2147e6));
}
function housekeeping(force) {
  if (!S.me) return;
  if (S.cur) { dropExpired(); purgeChat(S.cur.base, force); }
  purgeStatuses(); cleanIndex(); schedule(); paintTitle();
  scheduleHousekeeping();
}

/* ── presence: who sees my status is a setting — everyone | contacts | only me (the rules enforce it) ── */
let presenceOn = false;
const presOffs = new Map();
const seenNodes = () => S.seen === 'everyone' ? ['presence', 'presencePub'] : S.seen === 'nobody' ? [] : ['presence'];
function goOnline() {
  if (!S.me) return;
  seenNodes().forEach(n => {
    const p = db.ref(n + '/' + S.me.uid);
    p.onDisconnect().update({ online: false, lastSeen: TS }).then(() => { if (!document.hidden) p.update({ online: true }); }).catch(() => {});
  });
}
function setPresence(online) {
  if (!S.me) return;
  seenNodes().forEach(n => db.ref(n + '/' + S.me.uid).update(online ? { online: true } : { online: false, lastSeen: TS }).catch(() => {}));
}
function initPresence() {
  presenceOn = true;
  if (lastSignedOutUid && (!S.me || lastSignedOutUid !== S.me.uid)) {
    S.presence.set(lastSignedOutUid, { online: false, lastSeen: Date.now() });
    S.presencePub.set(lastSignedOutUid, { online: false, lastSeen: Date.now() });
  }
  if (lastSignedOutUid && (!S.me || lastSignedOutUid !== S.me.uid)) {
    S.presence.set(lastSignedOutUid, { online: false, lastSeen: Date.now() });
    S.presencePub.set(lastSignedOutUid, { online: false, lastSeen: Date.now() });
  }
  const conn = db.ref('.info/connected');
  const onConn = s => { if (s.val() === true) goOnline(); };
  conn.on('value', onConn); offs.push(() => conn.off('value', onConn));
  clearInterval(presenceHeartbeatTimer);
  presenceHeartbeatTimer = setInterval(() => {
    if (S.me && presenceOn && !document.hidden) setPresence(true);
  }, 90000);
  offs.push(() => { clearInterval(presenceHeartbeatTimer); presenceHeartbeatTimer = 0; });
  clearInterval(presenceHeartbeatTimer);
  presenceHeartbeatTimer = setInterval(() => {
    if (S.me && presenceOn && !document.hidden) setPresence(true);
  }, 90000);
  offs.push(() => { clearInterval(presenceHeartbeatTimer); presenceHeartbeatTimer = 0; });
}
function applySeen() {                          // setting changed: remove what nobody may see any more, publish what they may
  const keep = seenNodes();
  ['presence', 'presencePub'].forEach(n => {
    if (keep.includes(n)) return;
    const r = db.ref(n + '/' + S.me.uid); r.onDisconnect().cancel().catch(() => {}); r.remove().catch(() => {});
  });
  if (keep.length) goOnline();
}
function applySettings(v, live) {
  if (v.hideSeen === true && !v.seen) {         // the old on/off switch becomes "Only me"
    v = { ...v, seen: 'nobody' };
    db.ref('settings/' + S.me.uid).update({ seen: 'nobody', hideSeen: null }).catch(() => {});
  }
  const seen = v.seen || 'contacts', changed = seen !== S.seen;
  S.seen = seen; S.photoMode = v.photo || 'everyone';
  if (live && changed && presenceOn) applySeen();
  paintProfile();
}
function watchPresence(uid) {                   // contacts only; hidden statuses simply come back empty
  if (presOffs.has(uid)) return;
  const ref = db.ref('presence/' + uid);
  const fn = s => {
    const v = s.val(); if (v) S.presence.set(uid, v); else S.presence.delete(uid);
    refreshAvatars(uid);
    if (S.cur && S.cur.uid === uid) paintStatus();
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
    if (activeGroupProfileGid) renderGroupProfileScreen(activeGroupProfileGid);
    schedule();
    refreshAvatars(uid);
    if (S.cur && S.cur.uid === uid) paintStatus();
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
    if (activeGroupProfileGid) renderGroupProfileScreen(activeGroupProfileGid);
    schedule();
  };
  ref.on('value', fn, () => { S.presence.delete(uid); refreshAvatars(uid); });
  presOffs.set(uid, () => ref.off('value', fn));
}
function unwatchPresence(uid) {
  const f = presOffs.get(uid); if (f) f(); presOffs.delete(uid);
  S.presence.delete(uid); refreshAvatars(uid);
}
const statusOffs = new Map();
function watchStatus(uid) {
  if (!uid || isGroup(uid) || !S.me || statusOffs.has(uid)) return;
  if (!uid || isGroup(uid) || !S.me || statusOffs.has(uid)) return;
  const ref = db.ref('statuses/' + uid);
  const metaRef = db.ref('statusMeta/' + uid);
  const fn = s => {
    const v = s.val();
    if (v && typeof v.ts === 'number') {
      if (expiredStatus(v.ts)) {
        S.statuses.delete(uid); S.statusMeta.delete(uid);
        const delay = Math.max(0, (v.ts + TTL + PURGE_MARGIN) - nowMs() + 300);
        setTimeout(() => {
          if (S.me) {
            ref.remove().catch(() => {});
            metaRef.remove().catch(() => {});
          }
        }, delay);
      } else {
        S.statuses.set(uid, v);
      }
    } else {
      S.statuses.delete(uid); S.statusMeta.delete(uid);
    }
    stripSig = '';
    stripSig = '';
    if ($('#dlg-st-view').open && stViewUid === uid) {
      if (!S.statuses.has(uid)) closeStatusView();
      else renderStatusSlide(uid);
    }
    if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === uid) renderStatusCommentsModal(uid);
    if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === uid) renderStatusCommentsModal(uid);
    if (S.me && uid === S.me.uid) paintProfile();
    if (S.cur && S.cur.uid === uid) paintHeader();
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
    schedule(); scheduleHousekeeping();
  };
  const metaFn = s => {
    const mv = s.val() || {};
    const viewsObj = mv.views || {};
    const likesObj = mv.likes || {};
    const cmtsRaw = mv.comments || {};
    const commentsList = [];
    Object.entries(cmtsRaw).forEach(([cId, cObj]) => {
      if (cObj && cObj.text) {
        if (cObj.uid) watchUser(cObj.uid);
        commentsList.push({
          id: cId,
          uid: cObj.uid || '',
          name: cObj.name || '',
          text: String(cObj.text || ''),
          ts: typeof cObj.ts === 'number' ? cObj.ts : 0,
        });
      }
    });
    const existingIds = new Set(commentsList.map(c => c.id));
    (localStatusComments.get(uid) || []).forEach(lc => {
      if (!existingIds.has(lc.id)) commentsList.push(lc);
    });
    commentsList.sort((a, b) => (a.ts || 0) - (b.ts || 0));
    S.statusMeta.set(uid, { views: viewsObj, likes: likesObj, comments: commentsList });
    Object.keys(viewsObj).forEach(vUid => watchUser(vUid));
    Object.keys(likesObj).forEach(lUid => watchUser(lUid));
    stripSig = '';
    renderStrip();
    if ($('#dlg-st-view').open && stViewUid === uid) { paintStatusFooter(uid); renderStatusCommentsPreview(uid); }
    const viewsObj = mv.views || {};
    const likesObj = mv.likes || {};
    const cmtsRaw = mv.comments || {};
    const commentsList = [];
    Object.entries(cmtsRaw).forEach(([cId, cObj]) => {
      if (cObj && cObj.text) {
        if (cObj.uid) watchUser(cObj.uid);
        commentsList.push({
          id: cId,
          uid: cObj.uid || '',
          name: cObj.name || '',
          text: String(cObj.text || ''),
          ts: typeof cObj.ts === 'number' ? cObj.ts : 0,
        });
      }
    });
    const existingIds = new Set(commentsList.map(c => c.id));
    (localStatusComments.get(uid) || []).forEach(lc => {
      if (!existingIds.has(lc.id)) commentsList.push(lc);
    });
    commentsList.sort((a, b) => (a.ts || 0) - (b.ts || 0));
    S.statusMeta.set(uid, { views: viewsObj, likes: likesObj, comments: commentsList });
    Object.keys(viewsObj).forEach(vUid => watchUser(vUid));
    Object.keys(likesObj).forEach(lUid => watchUser(lUid));
    stripSig = '';
    renderStrip();
    if ($('#dlg-st-view').open && stViewUid === uid) { paintStatusFooter(uid); renderStatusCommentsPreview(uid); }
    if ($('#dlg-st-views').open && stViewUid === uid) renderStatusViewers(uid);
    if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === uid) renderStatusCommentsModal(uid);
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
    if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === uid) renderStatusCommentsModal(uid);
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
  };
  ref.on('value', fn, () => { S.statuses.delete(uid); stripSig = ''; schedule(); });
  metaRef.on('value', metaFn, () => { S.statusMeta.delete(uid); stripSig = ''; schedule(); });
  ref.on('value', fn, () => { S.statuses.delete(uid); stripSig = ''; schedule(); });
  metaRef.on('value', metaFn, () => { S.statusMeta.delete(uid); stripSig = ''; schedule(); });
  statusOffs.set(uid, () => { ref.off('value', fn); metaRef.off('value', metaFn); });
}
function unwatchStatus(uid) {
  const f = statusOffs.get(uid); if (f) f(); statusOffs.delete(uid);
  S.statuses.delete(uid); S.statusMeta.delete(uid); schedule();
}
async function kickOut() {                      // an admin disabled this account
  S.kicked = true;
  try { await auth.signOut(); } catch {}
  setTimeout(() => authMsg('Your account has been disabled by the app owner.'), 150);
}

/* ── profiles: loaded one person at a time (people you know). Nobody can list everyone;
   only admins can (for Manage users). Strangers are found by their EXACT username. ── */
const watchedUsers = new Map();
function onUser(s) {
  const u = s.val() || {}; u.uid = s.key; u.bio = ''; // Req 7: Always clear bio so legacy bios never show
  S.users.set(s.key, u);
  saveUsersToPhoneMemory();
  const u = s.val() || {}; u.uid = s.key; u.bio = ''; // Req 7: Always clear bio so legacy bios never show
  S.users.set(s.key, u);
  saveUsersToPhoneMemory();
  if (S.photos.has(s.key)) syncPhoto(u);          // already showing it → pick up changes
  refreshAvatars(s.key);
  if ($('#dlg-bg').open) refreshAdmin();
  if (activeProfileUid === s.key) renderUserProfileScreen(s.key);
  if (activeProfileUid === s.key) renderUserProfileScreen(s.key);
  if ($('#dlg-st-views').open && stViewUid) renderStatusViewers(stViewUid);
  if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid) renderStatusCommentsModal(commentSheetStatusUid);
  if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid) renderStatusCommentsModal(commentSheetStatusUid);
  if (S.cur && S.cur.uid === s.key) paintHeader();
  if (S.me && S.me.uid === s.key) paintProfile();
  stripSig = '';
  stripSig = '';
  schedule();
}
function dropUser(uid) { S.users.delete(uid); S.photos.delete(uid); schedule(); }
const groupOffs = new Map();
function watchGroup(gid) {
  if (!gid || !isGroup(gid) || !S.me || groupOffs.has(gid)) return;
  const ref = db.ref('groups/' + gid);
  const fn = s => {
    const v = s.val();
    if (v && v.name) {
      v.gid = gid;
      S.groups.set(gid, v);
      Object.keys(v.members || {}).forEach(muid => watchUser(muid));
      refreshAvatars(gid);
      if (S.cur && S.cur.uid === gid) { paintHeader(); paintComposer(); }
      if ($('#dlg-grp-info').open && curInfoGid === gid) renderGroupInfo(gid);
      if (activeGroupProfileGid === gid) renderGroupProfileScreen(gid);
      if (activeGroupProfileGid === gid) renderGroupProfileScreen(gid);
    } else {
      S.groups.delete(gid);
      if ($('#dlg-grp-info').open && curInfoGid === gid) $('#dlg-grp-info').close();
      if (activeGroupProfileGid === gid) closeGroupProfileScreen();
      if (activeGroupProfileGid === gid) closeGroupProfileScreen();
    }
    schedule();
  };
  ref.on('value', fn, () => {});
  groupOffs.set(gid, () => ref.off('value', fn));
}
function watchUser(uid) {
  if (!uid || !S.me) return;
  if (isGroup(uid)) { watchGroup(uid); return; }
  if (watchedUsers.has(uid)) return;
  const ref = db.ref('users/' + uid);
  const fn = s => { if (s.val()) onUser(s); else dropUser(s.key); };
  ref.on('value', fn, () => {});                  // a profile I may not read is simply not shown
  watchedUsers.set(uid, () => ref.off('value', fn));
}
function watchAllUsers() {                        // admins only (Manage users)
  const r = db.ref('users');
  listen(r, 'child_added', onUser); listen(r, 'child_changed', onUser);
  listen(r, 'child_removed', s => dropUser(s.key));
}
let lookupT = 0;
function lookupUser() {                           // exact username → that one account (no browsing, no partial matches)
  clearTimeout(lookupT);
  const q = S.q.trim().replace(/^@/, '').toLowerCase();
  if (!UN_RE.test(q)) { S.found = null; return; }
  if (S.found && S.found.q === q) return;
  lookupT = setTimeout(async () => {
    let uid = null;
    try { uid = (await db.ref('usernames/' + q).once('value')).val(); } catch (e) { onDenied(e); }
    if (!S.me || S.q.trim().replace(/^@/, '').toLowerCase() !== q) return;      // typed something else meanwhile
    S.found = { q, uid: typeof uid === 'string' ? uid : null };
    if (S.found.uid) watchUser(S.found.uid);
    schedule();
  }, 300);
}

function start(user) {
  if (S.me && S.me.uid === user.uid) return;
  S.me = { uid: user.uid, email: user.email || '', name: user.displayName || (user.email || 'Me').split('@')[0] };
  closeUserProfileScreen(); closeGroupProfileScreen();
  closeUserProfileScreen(); closeGroupProfileScreen();
  closeUserProfileScreen(); closeGroupProfileScreen();
  closeUserProfileScreen(); closeGroupProfileScreen();
  $('#auth').hidden = true; $('#app').hidden = false;
  S.ready = false; S.kicked = false;

  // Req 3: Immediately hydrate users & chat index from Phone/LocalStorage Memory so UI renders with 0ms wait
  restoreIndexAndUsersFromPhoneMemory(S.me.uid);

  // Registry entry (name only — photos live in their own node; Req 7: remove any legacy bio)
  // Req 3: Immediately hydrate users & chat index from Phone/LocalStorage Memory so UI renders with 0ms wait
  restoreIndexAndUsersFromPhoneMemory(S.me.uid);

  // Registry entry (name only — photos live in their own node; Req 7: remove any legacy bio)
  db.ref('users/' + S.me.uid + '/name').set(S.me.name).catch(onDenied);
  db.ref('users/' + S.me.uid + '/email').remove().catch(() => {});      // contact details are no longer public
  db.ref('users/' + S.me.uid + '/bio').remove().catch(() => {});        // Req 7: remove legacy bio
  db.ref('users/' + S.me.uid + '/bio').remove().catch(() => {});        // Req 7: remove legacy bio
  migrateLegacyPhoto();

  // Settings first, so nothing is published before it is known who may see it.
  const me0 = S.me.uid;
  db.ref('settings/' + me0).once('value')
    .then(s => applySettings(s.val() || {}, false)).catch(() => {})
    .then(() => { if (S.me && S.me.uid === me0) initPresence(); });
  listen(db.ref('settings/' + me0), 'value', s => applySettings(s.val() || {}, true));
  listen(db.ref('usernamePass/' + me0), 'value', s => { S.namePass = s.val() === true; });
  offs.push(() => { presOffs.forEach(f => f()); presOffs.clear(); presenceOn = false; });

  // People, status, and my chat list. Child events keep every update tiny.
  try { JSON.parse(store.get('cognito.seenSt') || '[]').forEach(k => S.seenSt.add(k)); } catch {}
  watchUser(S.me.uid); watchStatus(S.me.uid);
  offs.push(() => { watchedUsers.forEach(f => f()); watchedUsers.clear(); });
  offs.push(() => { groupOffs.forEach(f => f()); groupOffs.clear(); });
  offs.push(() => { statusOffs.forEach(f => f()); statusOffs.clear(); });

  const chats = db.ref('userChats/' + S.me.uid);
  const onIdx = s => {
    watchUser(s.key);
    if (!isGroup(s.key)) { watchPresence(s.key); watchStatus(s.key); }
    if (!isGroup(s.key)) { watchPresence(s.key); watchStatus(s.key); }
    const v = s.val() || {}, prev = S.index.get(s.key);
    S.index.set(s.key, v);
    saveChatIndexToPhoneMemory();
    prefetchChatMessagesToPhoneMemory(s.key);
    if (v.last === 'Call connected' && v.from && v.from !== S.me.uid) {
      if (window.__cognitoOnRemoteCallConnected) window.__cognitoOnRemoteCallConnected(s.key);
    }
    const isNewIncoming = v.from && v.from !== S.me.uid && (!prev || v.ts !== prev.ts || (v.unread || 0) > (prev.unread || 0) || v.last !== prev.last);
    saveChatIndexToPhoneMemory();
    prefetchChatMessagesToPhoneMemory(s.key);
    if (v.last === 'Call connected' && v.from && v.from !== S.me.uid) {
      if (window.__cognitoOnRemoteCallConnected) window.__cognitoOnRemoteCallConnected(s.key);
    }
    const isNewIncoming = v.from && v.from !== S.me.uid && (!prev || v.ts !== prev.ts || (v.unread || 0) > (prev.unread || 0) || v.last !== prev.last);
    if (S.ready && isNewIncoming) incoming(s.key, v);
    if (activeProfileUid === s.key) renderUserProfileScreen(s.key);
    if (activeProfileUid === s.key) renderUserProfileScreen(s.key);
    paintTitle(); schedule();
    if (S.ready) scheduleHousekeeping();
  };
  listen(chats, 'child_added', onIdx);
  listen(chats, 'child_changed', onIdx);
  listen(chats, 'child_removed', s => { S.index.delete(s.key); saveChatIndexToPhoneMemory(); paintTitle(); schedule(); });
  listen(chats, 'child_removed', s => { S.index.delete(s.key); saveChatIndexToPhoneMemory(); paintTitle(); schedule(); });

  const contacts = db.ref('contacts/' + S.me.uid);
  const onContact = s => {
    const isNew = !S.contacts.has(s.key);
    S.contacts.set(s.key, s.val()); S.incoming.delete(s.key); S.sent.delete(s.key);
    watchPresence(s.key); watchUser(s.key); watchStatus(s.key);
    if (window.__orbiaWatchContactCalls) window.__orbiaWatchContactCalls(s.key);
    if (S.ready && isNew && !S.accepting.has(s.key)) {
      if (document.hidden) notifyRaw(nameOf(s.key), 'Accepted your friend request', 'cognito-c-' + s.key, s.key); else chime();
    }
    S.accepting.delete(s.key);
    paintReqs(); refreshActions(); paintComposer(); schedule();
    paintReqs(); refreshActions(); paintComposer(); schedule();
  };
  listen(contacts, 'child_added', onContact);
  listen(contacts, 'child_removed', s => { S.contacts.delete(s.key); unwatchPresence(s.key); unwatchStatus(s.key); refreshActions(); paintComposer(); schedule(); });

  const reqs = db.ref('requests/' + S.me.uid);
  const onReq = s => {
    const v = s.val() || {};
    if (v.status !== 'pending') S.incoming.delete(s.key);
    else { const isNew = !S.incoming.has(s.key); S.incoming.set(s.key, v); watchUser(s.key); if (S.ready && isNew) incomingReq(s.key); }
    paintReqs(); refreshActions(); paintComposer(); paintTitle();
  };
  listen(reqs, 'child_added', onReq);
  listen(reqs, 'child_changed', onReq);
  listen(reqs, 'child_removed', s => { S.incoming.delete(s.key); paintReqs(); refreshActions(); paintComposer(); paintTitle(); });

  // Watch nfcTap for mutual Connect request triggers
  const connectDir = db.ref('nfcTap');
  const onConnectEntry = s => {
    const peerUid = s.key, v = s.val() || {};
    if (!peerUid || !S.me || peerUid === S.me.uid || S.blocked.has(peerUid)) return;
    if (!S.users.has(peerUid) && (v.username || v.name)) {
      S.users.set(peerUid, { uid: peerUid, name: v.name || v.username || 'Member', username: v.username || '', bio: '' });
    }
    watchUser(peerUid);
    if (v.targetUid === S.me.uid && Math.abs(nowMs() - (v.ts || 0)) < 60000 && !S.contacts.has(peerUid)) {
      S.incoming.set(peerUid, { ts: v.ts || nowMs(), status: 'pending' });
      db.ref('requests/' + peerUid + '/' + S.me.uid).set({ ts: TS, status: 'pending' }).catch(() => {});
      db.ref('requests/' + S.me.uid + '/' + peerUid).set({ ts: TS, status: 'pending' }).catch(() => {});
      paintReqs(); refreshActions(); paintPeople();
    }
    const dlg = $('#dlg-namedrop');
    if (dlg && dlg.open && typeof renderConnectOrbitNodes === 'function') renderConnectOrbitNodes();
  };
  listen(connectDir, 'child_added', onConnectEntry);
  listen(connectDir, 'child_changed', onConnectEntry);

  // Watch nfcTap for mutual Connect request triggers
  const connectDir = db.ref('nfcTap');
  const onConnectEntry = s => {
    const peerUid = s.key, v = s.val() || {};
    if (!peerUid || !S.me || peerUid === S.me.uid || S.blocked.has(peerUid)) return;
    if (!S.users.has(peerUid) && (v.username || v.name)) {
      S.users.set(peerUid, { uid: peerUid, name: v.name || v.username || 'Member', username: v.username || '', bio: '' });
    }
    watchUser(peerUid);
    if (v.targetUid === S.me.uid && Math.abs(nowMs() - (v.ts || 0)) < 60000 && !S.contacts.has(peerUid)) {
      S.incoming.set(peerUid, { ts: v.ts || nowMs(), status: 'pending' });
      db.ref('requests/' + peerUid + '/' + S.me.uid).set({ ts: TS, status: 'pending' }).catch(() => {});
      db.ref('requests/' + S.me.uid + '/' + peerUid).set({ ts: TS, status: 'pending' }).catch(() => {});
      paintReqs(); refreshActions(); paintPeople();
    }
    const dlg = $('#dlg-namedrop');
    if (dlg && dlg.open && typeof renderConnectOrbitNodes === 'function') renderConnectOrbitNodes();
  };
  listen(connectDir, 'child_added', onConnectEntry);
  listen(connectDir, 'child_changed', onConnectEntry);

  recordLoginLocation(me0);
  syncFcmToken();

  listen(db.ref('appUpdate'), 'value', s => {
    S.appUpdate = s.val() || null;
    syncAppUpdateUI(false);
    paintProfile();
  });

  listen(db.ref('.info/serverTimeOffset'), 'value', s => { serverOffset = s.val() || 0; });
  listen(db.ref('admins/' + S.me.uid), 'value', s => {
    const was = S.isAdmin; S.isAdmin = s.val() === true;
    if (S.isAdmin && !was) {                    // admins can list everyone, and see who may change their username early
      watchAllUsers();
      const pr = db.ref('usernamePass');
      listen(pr, 'child_added', x => { S.passes.add(x.key); if ($('#dlg-bg').open) refreshAdmin(); });
      listen(pr, 'child_removed', x => { S.passes.delete(x.key); if ($('#dlg-bg').open) refreshAdmin(); });
      const um = db.ref('userMeta');
      const onMeta = x => { if (x.val()) S.userMeta.set(x.key, x.val()); if ($('#dlg-bg').open) refreshAdmin(); };
      listen(um, 'child_added', onMeta);
      listen(um, 'child_changed', onMeta);
      listen(um, 'child_removed', x => { S.userMeta.delete(x.key); if ($('#dlg-bg').open) refreshAdmin(); });
    }
    paintProfile();
  });

  const blocks = db.ref('blocks/' + me0);
  const blockChanged = () => { refreshActions(); paintComposer(); schedule(); paintProfile(); if ($('#dlg-blocked').open) renderBlocked(); };
  listen(blocks, 'child_added', s => { S.blocked.set(s.key, s.val()); watchUser(s.key); blockChanged(); });
  listen(blocks, 'child_removed', s => { S.blocked.delete(s.key); blockChanged(); });

  const dis = db.ref('disabled');
  const disChanged = () => { refreshActions(); paintComposer(); schedule(); if ($('#dlg-bg').open) refreshAdmin(); };
  const onDis = s => { if (s.key === me0) return; if (s.val() === true) S.disabled.add(s.key); else S.disabled.delete(s.key); disChanged(); };
  listen(dis, 'child_added', onDis); listen(dis, 'child_changed', onDis);
  listen(dis, 'child_removed', s => { S.disabled.delete(s.key); disChanged(); });
  listen(db.ref('disabled/' + me0), 'value', s => { if (s.val() === true) kickOut(); });

  Promise.all([chats.once('value'), contacts.once('value'), reqs.once('value')])
    .then(() => {
      S.ready = true; paintComposer();
      S.index.forEach((v, other) => purgeChat('chats/' + chatId(S.me.uid, other)));   // clear anything that expired while you were away
      housekeeping(false);
    }).catch(onDenied);

  $('#b-me').replaceChildren(avw(S.me.uid, 34));
  paintProfile(); renderList(); route();
  syncBgPushSession(user);
  syncAndroidActiveState();
}

function stop() {
  offs.forEach(f => { try { f(); } catch {} }); offs = [];
  closeChat();
  S.me = null; S.ready = false;
  closeStatusView();
  S.users.clear(); S.presence.clear(); S.statuses.clear(); S.statusMeta.clear(); S.seenSt.clear(); S.groups.clear(); S.userMeta.clear(); S.index.clear(); S.photos.clear();
  S.contacts.clear(); S.incoming.clear(); S.sent.clear(); S.accepting.clear(); sentBusy.clear(); S.isAdmin = false;
  S.blocked.clear(); S.disabled.clear(); S.seen = 'contacts'; S.photoMode = 'everyone'; S.namePass = false; S.passes.clear(); S.tab = 'chats'; S.q = ''; S.fq = ''; S.found = null; clearTimeout(lookupT);
  clearTimeout(hkT); purged.clear();
  localStatusComments.clear(); chatMessagesCache.clear(); prefetchedChats.clear();
  closeUserProfileScreen();
  closeGroupProfileScreen();
  localStatusComments.clear(); chatMessagesCache.clear(); prefetchedChats.clear();
  closeUserProfileScreen();
  closeGroupProfileScreen();
  rowEls.clear(); $('#list').textContent = ''; $('#results').textContent = ''; $('#q').value = ''; $('#fr-q').value = ''; stripSig = ''; $('#strip').textContent = '';
  showTab('chats');
  $('#app').hidden = true; $('#auth').hidden = false;
  $('#pass').value = ''; authMsg('');
  ['#dlg-card', '#dlg-un', '#dlg-em', '#dlg-del', '#dlg-photo', '#dlg-bg', '#dlg-send', '#dlg-img', '#dlg-msg', '#dlg-row-chat', '#dlg-grp-create', '#dlg-grp-info', '#dlg-grp-add', '#dlg-st-create', '#dlg-st-view', '#dlg-st-views', '#dlg-st-comments', '#dlg-install', '#dlg-blocked', '#dlg-confirm', '#dlg-app-update', '#dlg-admin-update', '#dlg-poll-create'].forEach(d => { const el = $(d); if (el && el.open) el.close(); }); closeChatDropdown();
  ['#dlg-card', '#dlg-un', '#dlg-em', '#dlg-del', '#dlg-photo', '#dlg-bg', '#dlg-send', '#dlg-img', '#dlg-msg', '#dlg-row-chat', '#dlg-grp-create', '#dlg-grp-info', '#dlg-grp-add', '#dlg-st-create', '#dlg-st-view', '#dlg-st-views', '#dlg-st-comments', '#dlg-install', '#dlg-blocked', '#dlg-confirm', '#dlg-app-update', '#dlg-admin-update', '#dlg-poll-create'].forEach(d => { const el = $(d); if (el && el.open) el.close(); }); closeChatDropdown();
  document.title = APP_NAME;
}

// Photos used to live in users/{uid}/photoURL. Move my own into photos/{uid} once.
async function migrateLegacyPhoto() {
  try {
    const uid = S.me.uid;
    const d = (await db.ref('users/' + uid + '/photoURL').once('value')).val();
    if (d && typeof d === 'string') {
      await db.ref().update({ ['photos/' + uid]: d, ['users/' + uid + '/pv']: TS, ['users/' + uid + '/photoURL']: null });
    }
  } catch {}
}

/* ═══ Routing  (#/ chats · #/search · #/people · #/me profile · #/u/<uid> chat) ═════ */
/* ═══ Routing  (#/ chats · #/search · #/people · #/me profile · #/u/<uid> chat) ═════ */
function nav(hash) { history.pushState({ n: 1 }, '', hash); route(); }
function back()    {
  if (activeProfileUid) { closeUserProfileScreen(); return; }
  if (activeGroupProfileGid) { closeGroupProfileScreen(); return; }
  if (history.state && history.state.n) history.back();
  else { history.replaceState(null, '', '#/'); route(); }
}
function back()    {
  if (activeProfileUid) { closeUserProfileScreen(); return; }
  if (activeGroupProfileGid) { closeGroupProfileScreen(); return; }
  if (history.state && history.state.n) history.back();
  else { history.replaceState(null, '', '#/'); route(); }
}
function showTab(t) {
  S.tab = t;
  const idx = t === 'search' ? 1 : (t === 'people' ? 2 : (t === 'me' ? 3 : 0));
  const idx = t === 'search' ? 1 : (t === 'people' ? 2 : (t === 'me' ? 3 : 0));
  $('#nav').style.setProperty('--tab-idx', String(idx));
  $('#v-list').hidden = t !== 'chats';
  if ($('#v-search')) $('#v-search').hidden = t !== 'search';
  $('#v-people').hidden = t !== 'people';
  $('#v-profile').hidden = t !== 'me';
  $('#v-list').hidden = t !== 'chats';
  if ($('#v-search')) $('#v-search').hidden = t !== 'search';
  $('#v-people').hidden = t !== 'people';
  $('#v-profile').hidden = t !== 'me';
  $$('#nav .tab').forEach(b => b.classList.toggle('on', b.dataset.t === t));
}
function route() {
  if (!S.me) return;
  closePicker();
  closeUserProfileScreen();
  closeGroupProfileScreen();
  closeUserProfileScreen();
  closeGroupProfileScreen();
  const h = location.hash.replace(/^#\/?/, ''), app = $('#app'), m = h.match(/^u\/(.+)$/);
  if (m) { app.dataset.view = 'chat'; openChat(decodeURIComponent(m[1])); return; }
  app.dataset.view = 'list';
  if (h === 'me')     { nameDirty = false; bioDirty = false; if ($('#pf-dz')) $('#pf-dz').open = false; showTab('me'); paintProfile(); return; }
  if (h === 'me')     { nameDirty = false; bioDirty = false; if ($('#pf-dz')) $('#pf-dz').open = false; showTab('me'); paintProfile(); return; }
  if (h === 'people') { showTab('people'); paintPeople(); return; }
  if (h === 'search') { showTab('search'); renderResults(); return; }
  if (h === 'search') { showTab('search'); renderResults(); return; }
  showTab('chats'); if (mobile()) closeChat();
}
window.addEventListener('popstate', route);
window.addEventListener('hashchange', route);
$$('#nav .tab').forEach(b => b.addEventListener('click', () => {
  triggerSingleTouchHaptic(8);
  nav(b.dataset.t === 'chats' ? '#/' : '#/' + b.dataset.t);
}));
$$('#nav .tab').forEach(b => b.addEventListener('click', () => {
  triggerSingleTouchHaptic(8);
  nav(b.dataset.t === 'chats' ? '#/' : '#/' + b.dataset.t);
}));

/* ═══ Chat list & iOS 26 3-Bar Filter Dropdown (Req 4) ═════════════════ */
/* ═══ Chat list & iOS 26 3-Bar Filter Dropdown (Req 4) ═════════════════ */
const rowEls = new Map();
let listRaf = 0, stripSig = '';
function schedule() {
  if (!listRaf) listRaf = raf(() => {
    listRaf = 0;
    renderList();
    renderStrip();
    if (S.tab === 'search') renderResults();
    if (S.tab === 'people') paintPeople();
  });
}
function schedule() {
  if (!listRaf) listRaf = raf(() => {
    listRaf = 0;
    renderList();
    renderStrip();
    if (S.tab === 'search') renderResults();
    if (S.tab === 'people') paintPeople();
  });
}

function mkRow(uid) {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'row'; el.dataset.uid = uid;
  el.appendChild(avw(uid, 48));
  const b = document.createElement('span'); b.className = 'rbody';
  b.innerHTML = '<span class="rtop"><span class="rname"></span><span class="rtime"></span></span>' +
                '<span class="rbot"><span class="rprev"></span><span class="badge" hidden></span></span>';
  el.appendChild(b);
  return el;
}
function fillRow(el, r) {
  const cid = S.me ? chatId(S.me.uid, r.uid) : '';
  const stale = expired(r.ts, cid), grp = isGroup(r.uid), pinned = !!r.pinned;
  const cid = S.me ? chatId(S.me.uid, r.uid) : '';
  const stale = expired(r.ts, cid), grp = isGroup(r.uid), pinned = !!r.pinned;
  const unread = (isViewing(r.uid) || stale) ? 0 : (r.unread || 0);
  const rn = el.querySelector('.rname');
  paintName(rn, r.uid);
  if (grp && !rn.querySelector('.grp-tag')) {
    const gt = document.createElement('span'); gt.className = 'grp-tag'; gt.textContent = 'GROUP';
    const gt = document.createElement('span'); gt.className = 'grp-tag'; gt.textContent = 'GROUP';
    rn.appendChild(gt);
  }
  const rnNote = el.querySelector('.row-hover-note');
  if (rnNote) rnNote.remove();
  const rnNote = el.querySelector('.row-hover-note');
  if (rnNote) rnNote.remove();
  const t = el.querySelector('.rtime');
  const timeTxt = r.ts && !stale ? listTime(r.ts) : '';
  t.textContent = '';
  if (pinned) t.insertAdjacentHTML('beforeend', '<span class="rpin" title="Pinned"><svg class="ic"><use href="#i-pin"/></svg></span>');
  if (timeTxt) t.appendChild(document.createTextNode(timeTxt));
  t.classList.toggle('new', unread > 0);
  const pv = el.querySelector('.rprev'), none = stale || !r.last;
  const prefix = r.from === S.me.uid ? 'You: ' : (grp && r.senderName ? r.senderName + ': ' : '');
  const cleanLast = isPollMessage(r.last) ? formatMessagePreview(r.last) : r.last;
  pv.textContent = none ? (grp ? 'Group created' : 'No recent messages') : prefix + cleanLast;
  const cleanLast = isPollMessage(r.last) ? formatMessagePreview(r.last) : r.last;
  pv.textContent = none ? (grp ? 'Group created' : 'No recent messages') : prefix + cleanLast;
  pv.classList.toggle('faint', none);
  const b = el.querySelector('.badge');
  b.hidden = !unread; b.textContent = unread > 99 ? '99+' : unread;
  el.classList.toggle('sel', !!(S.cur && S.cur.uid === r.uid));
  el.classList.toggle('pinned-row', pinned);
}
function syncFilterDropdownUI() {
function syncFilterDropdownUI() {
  if (!S.me) return;
  let unreadCnt = 0, onlineCnt = 0;
  S.index.forEach((v, uid) => {
    const cid = chatId(S.me.uid, uid);
    if ((v.unread || 0) > 0 && !isViewing(uid) && !expired(v.ts, cid)) unreadCnt++;
    if (!isGroup(uid) && isOnline(uid)) onlineCnt++;
  });
  const uBadge = $('#fd-unread-cnt'), oBadge = $('#fd-online-cnt');
  if (uBadge) { uBadge.hidden = !unreadCnt; uBadge.textContent = String(unreadCnt); }
  if (oBadge) { oBadge.hidden = !onlineCnt; oBadge.textContent = String(onlineCnt); }
  const fBtn = $('#filter-btn'), fChip = $('#filter-active-chip');
  if (fBtn) fBtn.classList.toggle('active', S.filter !== 'all');
  if (fChip) {
    fChip.hidden = S.filter === 'all';
    fChip.textContent = S.filter === 'unread' ? 'Unread ✕' : 'Online ✕';
  }
  $$('#filter-dropdown .fd-item').forEach(btn => {
    const sel = btn.dataset.f === S.filter;
    btn.classList.toggle('on', sel);
    const chk = btn.querySelector('.fd-check');
    if (chk) chk.hidden = !sel;
  });
}
function renderList() {
  if (!S.me) return;
  syncFilterDropdownUI();
  let unreadCnt = 0, onlineCnt = 0;
  S.index.forEach((v, uid) => {
    const cid = chatId(S.me.uid, uid);
    if ((v.unread || 0) > 0 && !isViewing(uid) && !expired(v.ts, cid)) unreadCnt++;
    if (!isGroup(uid) && isOnline(uid)) onlineCnt++;
  });
  const uBadge = $('#fd-unread-cnt'), oBadge = $('#fd-online-cnt');
  if (uBadge) { uBadge.hidden = !unreadCnt; uBadge.textContent = String(unreadCnt); }
  if (oBadge) { oBadge.hidden = !onlineCnt; oBadge.textContent = String(onlineCnt); }
  const fBtn = $('#filter-btn'), fChip = $('#filter-active-chip');
  if (fBtn) fBtn.classList.toggle('active', S.filter !== 'all');
  if (fChip) {
    fChip.hidden = S.filter === 'all';
    fChip.textContent = S.filter === 'unread' ? 'Unread ✕' : 'Online ✕';
  }
  $$('#filter-dropdown .fd-item').forEach(btn => {
    const sel = btn.dataset.f === S.filter;
    btn.classList.toggle('on', sel);
    const chk = btn.querySelector('.fd-check');
    if (chk) chk.hidden = !sel;
  });
}
function renderList() {
  if (!S.me) return;
  syncFilterDropdownUI();
  const list = $('#list');
  const rows = [...S.index.entries()]
    .map(([uid, v]) => ({ uid, ...v }))
    .filter(r => {
      const cid = chatId(S.me.uid, r.uid);
      if (S.filter === 'unread') return (r.unread || 0) > 0 && !isViewing(r.uid) && !expired(r.ts, cid);
      if (S.filter === 'online') return isOnline(r.uid);
      return true;
    })
    .filter(r => {
      const cid = chatId(S.me.uid, r.uid);
      if (S.filter === 'unread') return (r.unread || 0) > 0 && !isViewing(r.uid) && !expired(r.ts, cid);
      if (S.filter === 'online') return isOnline(r.uid);
      return true;
    })
    .sort((a, b) => {
      const pa = a.pinned ? (typeof a.pinned === 'number' ? a.pinned : 1) : 0;
      const pb = b.pinned ? (typeof b.pinned === 'number' ? b.pinned : 1) : 0;
      if ((pa > 0) !== (pb > 0)) return pb > 0 ? 1 : -1;
      if (pa && pb && pa !== pb) return pb - pa;
      return (b.ts || 0) - (a.ts || 0);
    });

  const keep = new Set();
  rows.forEach((r, i) => {
    let el = rowEls.get(r.uid);
    if (!el) { el = mkRow(r.uid); rowEls.set(r.uid, el); }
    fillRow(el, r); keep.add(r.uid);
    if (list.children[i] !== el) list.insertBefore(el, list.children[i] || null);
  });
  rowEls.forEach((el, uid) => { if (!keep.has(uid)) { el.remove(); rowEls.delete(uid); } });

  const empty = $('#list-empty');
  empty.hidden = rows.length > 0;
  if (!rows.length) {
    if (S.filter === 'unread')      empty.innerHTML = '<strong>All caught up</strong>You have no unread chats.';
    else if (S.filter === 'online') empty.innerHTML = '<strong>Nobody online</strong>Friends who are active show up here.';
    else empty.innerHTML = '<strong>No conversations yet</strong>' + (S.contacts.size ? 'Open the People tab and tap Message on a friend.' : 'Open the Search tab below to find people and add them.');
    else empty.innerHTML = '<strong>No conversations yet</strong>' + (S.contacts.size ? 'Open the People tab and tap Message on a friend.' : 'Open the Search tab below to find people and add them.');
  }
}

if ($('#filter-btn')) {
  $('#filter-btn').addEventListener('click', e => {
    e.stopPropagation();
    triggerSingleTouchHaptic(10);
    const dd = $('#filter-dropdown');
    if (dd) dd.hidden = !dd.hidden;
  });
}
if ($('#filter-active-chip')) {
  $('#filter-active-chip').addEventListener('click', () => {
    triggerSingleTouchHaptic(8);
    S.filter = 'all';
    if ($('#filter-dropdown')) $('#filter-dropdown').hidden = true;
    renderList();
  });
}
$$('#filter-dropdown .fd-item').forEach(btn => {
  btn.addEventListener('click', () => {
    triggerSingleTouchHaptic(8);
    S.filter = btn.dataset.f || 'all';
    if ($('#filter-dropdown')) $('#filter-dropdown').hidden = true;
    renderList();
  });
});
document.addEventListener('pointerdown', e => {
  const dd = $('#filter-dropdown');
  if (dd && !dd.hidden && !e.target.closest('#filter-dropdown') && !e.target.closest('#filter-btn')) {
    dd.hidden = true;
  }
}, true);

// Dedicated Search Screen results (Req 4: Only show results when the user types a search query!)

if ($('#filter-btn')) {
  $('#filter-btn').addEventListener('click', e => {
    e.stopPropagation();
    triggerSingleTouchHaptic(10);
    const dd = $('#filter-dropdown');
    if (dd) dd.hidden = !dd.hidden;
  });
}
if ($('#filter-active-chip')) {
  $('#filter-active-chip').addEventListener('click', () => {
    triggerSingleTouchHaptic(8);
    S.filter = 'all';
    if ($('#filter-dropdown')) $('#filter-dropdown').hidden = true;
    renderList();
  });
}
$$('#filter-dropdown .fd-item').forEach(btn => {
  btn.addEventListener('click', () => {
    triggerSingleTouchHaptic(8);
    S.filter = btn.dataset.f || 'all';
    if ($('#filter-dropdown')) $('#filter-dropdown').hidden = true;
    renderList();
  });
});
document.addEventListener('pointerdown', e => {
  const dd = $('#filter-dropdown');
  if (dd && !dd.hidden && !e.target.closest('#filter-dropdown') && !e.target.closest('#filter-btn')) {
    dd.hidden = true;
  }
}, true);

// Dedicated Search Screen results (Req 4: Only show results when the user types a search query!)
function renderResults() {
  const box = $('#results');
  if (!box) return;
  const q = S.q.trim().replace(/^@/, '').toLowerCase();
  const box = $('#results');
  if (!box) return;
  const q = S.q.trim().replace(/^@/, '').toLowerCase();
  box.textContent = '';
  if (!q) return; // Only show results when user actually types a query!
  if (!q) return; // Only show results when user actually types a query!
  const hay = uid => (nameOf(uid) + ' ' + ((S.users.get(uid) || {}).username || '')).toLowerCase();
  const sec = t => { const d = document.createElement('div'); d.className = 'sec'; d.textContent = t; box.appendChild(d); };
  const chats = [...S.index.keys()].filter(u => hay(u).includes(q)).sort((a, b) => ((S.index.get(b) || {}).ts || 0) - ((S.index.get(a) || {}).ts || 0));
  const friends = [...S.contacts.keys()].filter(u => !S.index.has(u) && !S.blocked.has(u) && !S.disabled.has(u) && S.users.has(u) && hay(u).includes(q));
  const f = S.found && S.found.q === q ? S.found : null;                          // exact username only
  const target = f && f.uid && f.uid !== S.me.uid ? S.users.get(f.uid) : null;
  const people = target && !S.disabled.has(target.uid) && !S.contacts.has(target.uid) && !S.index.has(target.uid) ? [target] : [];
  if (chats.length) {
    sec('CHATS');
    sec('CHATS');
    chats.forEach(uid => { const el = mkRow(uid); el.dataset.kind = 'chat'; fillRow(el, { uid, ...S.index.get(uid) }); box.appendChild(el); });
  }
  if (friends.length) { sec('FRIENDS'); friends.forEach(uid => { const u = S.users.get(uid); box.appendChild(personRow(u, '@' + (u.username || ''))); }); }
  if (people.length)  { sec('PEOPLE'); people.forEach(u => { box.appendChild(personRow(u, '@' + u.username)); ensureSent(u.uid); }); }
  if (friends.length) { sec('FRIENDS'); friends.forEach(uid => { const u = S.users.get(uid); box.appendChild(personRow(u, '@' + (u.username || ''))); }); }
  if (people.length)  { sec('PEOPLE'); people.forEach(u => { box.appendChild(personRow(u, '@' + u.username)); ensureSent(u.uid); }); }
  if (!chats.length && !friends.length && !people.length) {
    const d = document.createElement('div'); d.className = 'empty';
    d.innerHTML = !UN_RE.test(q) ? '<strong>No matches</strong>To find someone new, type their full, exact username.'
      : (!f ? '<strong>Searching…</strong>Looking for that exact username.' : '<strong>No one found</strong>There is no account with the exact username “@' + q.replace(/[<>&]/g, '') + '”.');
    box.appendChild(d);
  }
}

/* ═══ Instagram-Style Stories & Notes Bar + 15s Viewer + Comments & Viewers Page ═══ */

/* ═══ Instagram-Style Stories & Notes Bar + 15s Viewer + Comments & Viewers Page ═══ */
const STATUS_VIEW_MS = 15000;
const ST_BGS = [
  'linear-gradient(135deg,#6366f1 0%,#9333ea 50%,#4c1d95 100%)',
  'linear-gradient(135deg,#0ea5e9 0%,#2563eb 50%,#1e3a8a 100%)',
  'linear-gradient(135deg,#1e293b 0%,#0f172a 50%,#020617 100%)',
  'linear-gradient(135deg,#a855f7 0%,#ec4899 50%,#831843 100%)',
  'linear-gradient(135deg,#10b981 0%,#059669 50%,#064e3b 100%)',
  'linear-gradient(135deg,#3b82f6 0%,#8b5cf6 50%,#311068 100%)',
  'linear-gradient(135deg,#6366f1 0%,#9333ea 50%,#4c1d95 100%)',
  'linear-gradient(135deg,#0ea5e9 0%,#2563eb 50%,#1e3a8a 100%)',
  'linear-gradient(135deg,#1e293b 0%,#0f172a 50%,#020617 100%)',
  'linear-gradient(135deg,#a855f7 0%,#ec4899 50%,#831843 100%)',
  'linear-gradient(135deg,#10b981 0%,#059669 50%,#064e3b 100%)',
  'linear-gradient(135deg,#3b82f6 0%,#8b5cf6 50%,#311068 100%)',
];
function isStSeen(uid, ts) { return S.seenSt.has(uid + '|' + ts); }
function markStSeen(uid, ts) {
  const k = uid + '|' + ts;
  if (S.seenSt.has(k)) return;
  S.seenSt.add(k);
  const arr = [...S.seenSt].slice(-200);
  store.set('cognito.seenSt', JSON.stringify(arr));
  stripSig = ''; renderStrip();
}
function activeFriendsWithStatus() {
  if (!S.me) return [];
  const allPeers = new Set([...S.contacts.keys(), ...S.index.keys()]);
  return [...allPeers]
  const allPeers = new Set([...S.contacts.keys(), ...S.index.keys()]);
  return [...allPeers]
    .filter(u => {
      if (u === S.me.uid || isGroup(u) || S.blocked.has(u) || S.disabled.has(u)) return false;
      if (u === S.me.uid || isGroup(u) || S.blocked.has(u) || S.disabled.has(u)) return false;
      const st = S.statuses.get(u);
      return !!(st && st.ts && !expiredStatus(st.ts));
    })
    .sort((a, b) => {
      const sa = S.statuses.get(a), sb = S.statuses.get(b);
      return (sb.ts || 0) - (sa.ts || 0);
    });
}
function activeStatusText(uid) {
  const st = S.statuses.get(uid);
  if (!st || !st.ts || expiredStatus(st.ts) || st.type === 'image') return '';
  return (st.text || '').trim();
}
async function toggleStatusLike(targetUid) {
  if (!S.me || !targetUid) return;
  triggerSingleTouchHaptic(10);
  const myUid = S.me.uid;
  const curMeta = S.statusMeta.get(targetUid) || { views: {}, likes: {}, comments: [] };
  const liked = !!(curMeta.likes && curMeta.likes[myUid]);
  const nextLikes = { ...(curMeta.likes || {}) };
  if (liked) delete nextLikes[myUid];
  else nextLikes[myUid] = true;
  S.statusMeta.set(targetUid, { ...curMeta, likes: nextLikes });
  stripSig = ''; renderStrip();
  if ($('#dlg-st-view').open && stViewUid === targetUid) paintStatusFooter(targetUid);
  if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === targetUid) renderStatusCommentsModal(targetUid);
  if (activeProfileUid === targetUid) renderUserProfileScreen(targetUid);
  try {
    await db.ref('statusMeta/' + targetUid + '/likes/' + myUid).set(liked ? null : true);
  } catch (e) { onDenied(e); }
}
async function addStatusComment(targetUid, rawComment, alsoSendToDm = true) {
  const clean = String(rawComment || '').trim().slice(0, 280);
  if (!clean || !S.me || !targetUid) return false;
  const myUid = S.me.uid;
  const cId = db.ref('statusMeta/' + targetUid + '/comments').push().key || ('c_' + Date.now());
  const newCmt = {
    id: cId,
    uid: myUid,
    name: S.me.name || nameOf(myUid),
    text: clean,
    ts: nowMs(),
  };
  const prevLocal = localStatusComments.get(targetUid) || [];
  localStatusComments.set(targetUid, [...prevLocal.filter(x => x.id !== cId), newCmt]);
  const curMeta = S.statusMeta.get(targetUid) || { views: {}, likes: {}, comments: [] };
  const mergedCmts = [...(curMeta.comments || []).filter(x => x.id !== cId), newCmt].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  S.statusMeta.set(targetUid, { ...curMeta, comments: mergedCmts });
  stripSig = ''; renderStrip();
  if ($('#dlg-st-view').open && stViewUid === targetUid) { paintStatusFooter(targetUid); renderStatusCommentsPreview(targetUid); }
  if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === targetUid) renderStatusCommentsModal(targetUid);
  if (activeProfileUid === targetUid) renderUserProfileScreen(targetUid);

  db.ref('statusMeta/' + targetUid + '/comments/' + cId).set({
    uid: myUid,
    name: newCmt.name,
    text: clean,
    ts: TS,
  }).catch(() => {});

  if (alsoSendToDm && targetUid !== myUid && S.contacts.has(targetUid)) {
    await sendDirectMessageToUser(targetUid, clean, targetUid);
  } else {
    toast('Comment posted 💬');
  }
  return true;
}

  if (!st || !st.ts || expiredStatus(st.ts) || st.type === 'image') return '';
  return (st.text || '').trim();
}
async function toggleStatusLike(targetUid) {
  if (!S.me || !targetUid) return;
  triggerSingleTouchHaptic(10);
  const myUid = S.me.uid;
  const curMeta = S.statusMeta.get(targetUid) || { views: {}, likes: {}, comments: [] };
  const liked = !!(curMeta.likes && curMeta.likes[myUid]);
  const nextLikes = { ...(curMeta.likes || {}) };
  if (liked) delete nextLikes[myUid];
  else nextLikes[myUid] = true;
  S.statusMeta.set(targetUid, { ...curMeta, likes: nextLikes });
  stripSig = ''; renderStrip();
  if ($('#dlg-st-view').open && stViewUid === targetUid) paintStatusFooter(targetUid);
  if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === targetUid) renderStatusCommentsModal(targetUid);
  if (activeProfileUid === targetUid) renderUserProfileScreen(targetUid);
  try {
    await db.ref('statusMeta/' + targetUid + '/likes/' + myUid).set(liked ? null : true);
  } catch (e) { onDenied(e); }
}
async function addStatusComment(targetUid, rawComment, alsoSendToDm = true) {
  const clean = String(rawComment || '').trim().slice(0, 280);
  if (!clean || !S.me || !targetUid) return false;
  const myUid = S.me.uid;
  const cId = db.ref('statusMeta/' + targetUid + '/comments').push().key || ('c_' + Date.now());
  const newCmt = {
    id: cId,
    uid: myUid,
    name: S.me.name || nameOf(myUid),
    text: clean,
    ts: nowMs(),
  };
  const prevLocal = localStatusComments.get(targetUid) || [];
  localStatusComments.set(targetUid, [...prevLocal.filter(x => x.id !== cId), newCmt]);
  const curMeta = S.statusMeta.get(targetUid) || { views: {}, likes: {}, comments: [] };
  const mergedCmts = [...(curMeta.comments || []).filter(x => x.id !== cId), newCmt].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  S.statusMeta.set(targetUid, { ...curMeta, comments: mergedCmts });
  stripSig = ''; renderStrip();
  if ($('#dlg-st-view').open && stViewUid === targetUid) { paintStatusFooter(targetUid); renderStatusCommentsPreview(targetUid); }
  if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === targetUid) renderStatusCommentsModal(targetUid);
  if (activeProfileUid === targetUid) renderUserProfileScreen(targetUid);

  db.ref('statusMeta/' + targetUid + '/comments/' + cId).set({
    uid: myUid,
    name: newCmt.name,
    text: clean,
    ts: TS,
  }).catch(() => {});

  if (alsoSendToDm && targetUid !== myUid && S.contacts.has(targetUid)) {
    await sendDirectMessageToUser(targetUid, clean, targetUid);
  } else {
    toast('Comment posted 💬');
  }
  return true;
}

function renderStrip() {
  const strip = $('#strip');
  if (!strip || !S.me) return;
  strip.hidden = false;
  const myUid = S.me.uid;
  const mySt = S.statuses.get(myUid);
  if (!strip || !S.me) return;
  strip.hidden = false;
  const myUid = S.me.uid;
  const mySt = S.statuses.get(myUid);
  const hasMine = !!(mySt && mySt.ts && !expiredStatus(mySt.ts));
  const myMeta = S.statusMeta.get(myUid) || { views: {}, likes: {}, comments: [] };
  const myViewsSet = new Set([...Object.keys(myMeta.views || {}), ...Object.keys(myMeta.likes || {})]);
  myViewsSet.delete(myUid);
  const myViewsCount = myViewsSet.size;
  const myLikesCount = Object.entries(myMeta.likes || {}).filter(([k, v]) => k !== myUid && v).length;
  const myMeta = S.statusMeta.get(myUid) || { views: {}, likes: {}, comments: [] };
  const myViewsSet = new Set([...Object.keys(myMeta.views || {}), ...Object.keys(myMeta.likes || {})]);
  myViewsSet.delete(myUid);
  const myViewsCount = myViewsSet.size;
  const myLikesCount = Object.entries(myMeta.likes || {}).filter(([k, v]) => k !== myUid && v).length;
  const friends = activeFriendsWithStatus();

  const sig = (hasMine ? '1:' + mySt.ts + ':' + (mySt.text || '') + ':' + (mySt.type || '') + ':' + myViewsCount + ':' + myLikesCount : '0') + '|' +
    friends.map(u => {
      const st = S.statuses.get(u);
      const fm = S.statusMeta.get(u) || { likes: {}, comments: [] };
      const lCnt = Object.values(fm.likes || {}).filter(Boolean).length;
      const cCnt = (fm.comments || []).length;
      const iLiked = !!(fm.likes && fm.likes[myUid]);
      return u + ':' + st.ts + ':' + (st.text || '') + ':' + (isStSeen(u, st.ts) ? 1 : 0) + ':' + lCnt + ':' + cCnt + ':' + (iLiked ? 1 : 0) + ':' + nameOf(u);
    }).join(',');

  const sig = (hasMine ? '1:' + mySt.ts + ':' + (mySt.text || '') + ':' + (mySt.type || '') + ':' + myViewsCount + ':' + myLikesCount : '0') + '|' +
    friends.map(u => {
      const st = S.statuses.get(u);
      const fm = S.statusMeta.get(u) || { likes: {}, comments: [] };
      const lCnt = Object.values(fm.likes || {}).filter(Boolean).length;
      const cCnt = (fm.comments || []).length;
      const iLiked = !!(fm.likes && fm.likes[myUid]);
      return u + ':' + st.ts + ':' + (st.text || '') + ':' + (isStSeen(u, st.ts) ? 1 : 0) + ':' + lCnt + ':' + cCnt + ':' + (iLiked ? 1 : 0) + ':' + nameOf(u);
    }).join(',');
  if (sig === stripSig) return;
  stripSig = sig;
  strip.textContent = '';
  stripSig = sig;
  strip.textContent = '';

  // 1. MY STATUS CIRCLE (Instagram "Your status / note" item)
  const myCol = document.createElement('div');
  myCol.className = 'ig-story-col';
  const myStage = document.createElement('div');
  myStage.className = 'ig-circle-stage';

  const myRing = document.createElement('div');
  myRing.className = 'ig-ring' + (hasMine ? ' active-ring' : '');
  const myInner = document.createElement('div');
  myInner.className = 'ig-ring-inner';
  if (hasMine && mySt.type === 'image' && safeImgSrc(mySt.img)) {
    const im = document.createElement('img');
    im.className = 'ig-photo-thumb';
    im.src = safeImgSrc(mySt.img);
    im.alt = 'Your photo status';
    myInner.appendChild(im);
  } else {
    myInner.appendChild(avw(myUid, 57));
  }
  myRing.appendChild(myInner);
  myRing.addEventListener('click', () => {
    triggerSingleTouchHaptic(10);
    if (hasMine) openStatusView(myUid); else openStatusCreate();
  });

  const topNoteLabel = !hasMine ? 'Note…' : (mySt.type === 'image' ? '' : (mySt.text || '').trim());
  myStage.appendChild(myRing);
  if (topNoteLabel) {
    const myNotePill = document.createElement('div');
    myNotePill.className = 'ig-note-pill' + (hasMine ? '' : ' placeholder');
    myNotePill.textContent = topNoteLabel;
    myNotePill.addEventListener('click', e => {
      e.stopPropagation();
      triggerSingleTouchHaptic(8);
      openStatusCreate();
    });
    myStage.appendChild(myNotePill);
  }

  const plusBadge = document.createElement('div');
  plusBadge.className = 'ig-plus-badge';
  plusBadge.textContent = '+';
  plusBadge.addEventListener('click', e => {
    e.stopPropagation();
    triggerSingleTouchHaptic(10);
    openStatusCreate();
  });

  myStage.appendChild(plusBadge);
  const myLbl = document.createElement('div');
  myLbl.className = 'ig-story-name';
  myLbl.textContent = 'Your status';
  myCol.append(myStage, myLbl);
  strip.appendChild(myCol);
  // 1. MY STATUS CIRCLE (Instagram "Your status / note" item)
  const myCol = document.createElement('div');
  myCol.className = 'ig-story-col';
  const myStage = document.createElement('div');
  myStage.className = 'ig-circle-stage';

  const myRing = document.createElement('div');
  myRing.className = 'ig-ring' + (hasMine ? ' active-ring' : '');
  const myInner = document.createElement('div');
  myInner.className = 'ig-ring-inner';
  if (hasMine && mySt.type === 'image' && safeImgSrc(mySt.img)) {
    const im = document.createElement('img');
    im.className = 'ig-photo-thumb';
    im.src = safeImgSrc(mySt.img);
    im.alt = 'Your photo status';
    myInner.appendChild(im);
  } else {
    myInner.appendChild(avw(myUid, 57));
  }
  myRing.appendChild(myInner);
  myRing.addEventListener('click', () => {
    triggerSingleTouchHaptic(10);
    if (hasMine) openStatusView(myUid); else openStatusCreate();
  });

  const topNoteLabel = !hasMine ? 'Note…' : (mySt.type === 'image' ? '' : (mySt.text || '').trim());
  myStage.appendChild(myRing);
  if (topNoteLabel) {
    const myNotePill = document.createElement('div');
    myNotePill.className = 'ig-note-pill' + (hasMine ? '' : ' placeholder');
    myNotePill.textContent = topNoteLabel;
    myNotePill.addEventListener('click', e => {
      e.stopPropagation();
      triggerSingleTouchHaptic(8);
      openStatusCreate();
    });
    myStage.appendChild(myNotePill);
  }

  const plusBadge = document.createElement('div');
  plusBadge.className = 'ig-plus-badge';
  plusBadge.textContent = '+';
  plusBadge.addEventListener('click', e => {
    e.stopPropagation();
    triggerSingleTouchHaptic(10);
    openStatusCreate();
  });

  myStage.appendChild(plusBadge);
  const myLbl = document.createElement('div');
  myLbl.className = 'ig-story-name';
  myLbl.textContent = 'Your status';
  myCol.append(myStage, myLbl);
  strip.appendChild(myCol);

  // 2. FRIENDS' ACTIVE STATUS CIRCLES (Instagram Stories & Notes style)
  friends.forEach(stUid => {
    const st = S.statuses.get(stUid);
    if (!st) return;
    const seen = isStSeen(stUid, st.ts);

    const col = document.createElement('div');
    col.className = 'ig-story-col';
    const stage = document.createElement('div');
    stage.className = 'ig-circle-stage';

    const ring = document.createElement('div');
    ring.className = 'ig-ring' + (!seen ? ' active-ring' : '');
    const inner = document.createElement('div');
    inner.className = 'ig-ring-inner';
    if (st.type === 'image' && safeImgSrc(st.img)) {
      const im = document.createElement('img');
      im.className = 'ig-photo-thumb';
      im.src = safeImgSrc(st.img);
      im.alt = 'Photo status';
      inner.appendChild(im);
    } else {
      inner.appendChild(avw(stUid, 57));
    }
    ring.appendChild(inner);
    ring.addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      openStatusView(stUid);
    });
    stage.appendChild(ring);

    // Floating Note Bubble above Friend's Circle — ONLY for text notes (never for photo status!)
    const noteLabel = st.type === 'image' ? '' : (st.text || '').trim();
    if (noteLabel) {
      const nPill = document.createElement('div');
      nPill.className = 'ig-note-pill';
      nPill.textContent = noteLabel;
      nPill.addEventListener('click', e => {
        e.stopPropagation();
        openStatusView(stUid);
      });
      stage.appendChild(nPill);
    }

    const fName = document.createElement('div');
    fName.className = 'ig-story-name';
    fName.textContent = firstName(nameOf(stUid));

    col.append(stage, fName);
    strip.appendChild(col);
  });
}

/* ── Status Comments & Likes Dialog (#dlg-st-comments) ── */
function openStatusCommentsModal(targetUid) {
  if (!targetUid || !$('#dlg-st-comments')) return;
  commentSheetStatusUid = targetUid;
  renderStatusCommentsModal(targetUid);
  if (!$('#dlg-st-comments').open) $('#dlg-st-comments').showModal();
}
function renderStatusCommentsModal(targetUid) {
  if (!targetUid || !S.me || !$('#dlg-st-comments')) return;
  const st = S.statuses.get(targetUid);
  const meta = S.statusMeta.get(targetUid) || { views: {}, likes: {}, comments: [] };
  const isLiked = !!(meta.likes && meta.likes[S.me.uid]);
  const likerCount = Object.values(meta.likes || {}).filter(Boolean).length;
  const comments = meta.comments || [];

  $('#stcm-av').replaceChildren(avw(targetUid, 36));
  paintName($('#stcm-name'), targetUid);
  $('#stcm-sub').textContent = st ? (st.type === 'image' ? 'Photo status' : st.text) : '';
  $('#stcm-summary').textContent = likerCount + (likerCount === 1 ? ' like' : ' likes') + ' · ' + comments.length + (comments.length === 1 ? ' comment' : ' comments');
  const lBtn = $('#stcm-like');
  if (lBtn) {
    lBtn.classList.toggle('liked', isLiked);
    lBtn.textContent = isLiked ? '💜 Liked' : '💜 Like';
  }
  const list = $('#stcm-list');
  list.textContent = '';
  if (!comments.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.style.padding = '22px 12px';
    empty.textContent = 'No comments yet. Be the first to comment!';
    list.appendChild(empty);
  } else {
    comments.forEach(cmt => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:9px;align-items:flex-start;padding:8px 11px;border-radius:14px;background:var(--raised)';
      const av = avw(cmt.uid || targetUid, 32);
      av.style.cursor = 'pointer';
      av.addEventListener('click', () => {
        if (cmt.uid) { $('#dlg-st-comments').close(); openCard(cmt.uid); }
      });
      const body = document.createElement('div');
      body.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:2px';
      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px';
      const nm = document.createElement('strong');
      nm.style.fontSize = '13px';
      nm.textContent = cmt.name || nameOf(cmt.uid);
      const tm = document.createElement('span');
      tm.style.cssText = 'font-size:11px;color:var(--faint)';
      tm.textContent = cmt.ts ? seenText(cmt.ts) : '';
      top.append(nm, tm);
      const txt = document.createElement('div');
      txt.style.cssText = 'font-size:13.5px;color:var(--text);overflow-wrap:anywhere';
      txt.textContent = cmt.text;
      body.append(top, txt);
      row.append(av, body);
      list.appendChild(row);
    });
  }
}

/* ── Instagram-Style Create Status Dialog (#dlg-st-create) ── */
  // 2. FRIENDS' ACTIVE STATUS CIRCLES (Instagram Stories & Notes style)
  friends.forEach(stUid => {
    const st = S.statuses.get(stUid);
    if (!st) return;
    const seen = isStSeen(stUid, st.ts);

    const col = document.createElement('div');
    col.className = 'ig-story-col';
    const stage = document.createElement('div');
    stage.className = 'ig-circle-stage';

    const ring = document.createElement('div');
    ring.className = 'ig-ring' + (!seen ? ' active-ring' : '');
    const inner = document.createElement('div');
    inner.className = 'ig-ring-inner';
    if (st.type === 'image' && safeImgSrc(st.img)) {
      const im = document.createElement('img');
      im.className = 'ig-photo-thumb';
      im.src = safeImgSrc(st.img);
      im.alt = 'Photo status';
      inner.appendChild(im);
    } else {
      inner.appendChild(avw(stUid, 57));
    }
    ring.appendChild(inner);
    ring.addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      openStatusView(stUid);
    });
    stage.appendChild(ring);

    // Floating Note Bubble above Friend's Circle — ONLY for text notes (never for photo status!)
    const noteLabel = st.type === 'image' ? '' : (st.text || '').trim();
    if (noteLabel) {
      const nPill = document.createElement('div');
      nPill.className = 'ig-note-pill';
      nPill.textContent = noteLabel;
      nPill.addEventListener('click', e => {
        e.stopPropagation();
        openStatusView(stUid);
      });
      stage.appendChild(nPill);
    }

    const fName = document.createElement('div');
    fName.className = 'ig-story-name';
    fName.textContent = firstName(nameOf(stUid));

    col.append(stage, fName);
    strip.appendChild(col);
  });
}

/* ── Status Comments & Likes Dialog (#dlg-st-comments) ── */
function openStatusCommentsModal(targetUid) {
  if (!targetUid || !$('#dlg-st-comments')) return;
  commentSheetStatusUid = targetUid;
  renderStatusCommentsModal(targetUid);
  if (!$('#dlg-st-comments').open) $('#dlg-st-comments').showModal();
}
function renderStatusCommentsModal(targetUid) {
  if (!targetUid || !S.me || !$('#dlg-st-comments')) return;
  const st = S.statuses.get(targetUid);
  const meta = S.statusMeta.get(targetUid) || { views: {}, likes: {}, comments: [] };
  const isLiked = !!(meta.likes && meta.likes[S.me.uid]);
  const likerCount = Object.values(meta.likes || {}).filter(Boolean).length;
  const comments = meta.comments || [];

  $('#stcm-av').replaceChildren(avw(targetUid, 36));
  paintName($('#stcm-name'), targetUid);
  $('#stcm-sub').textContent = st ? (st.type === 'image' ? 'Photo status' : st.text) : '';
  $('#stcm-summary').textContent = likerCount + (likerCount === 1 ? ' like' : ' likes') + ' · ' + comments.length + (comments.length === 1 ? ' comment' : ' comments');
  const lBtn = $('#stcm-like');
  if (lBtn) {
    lBtn.classList.toggle('liked', isLiked);
    lBtn.textContent = isLiked ? '💜 Liked' : '💜 Like';
  }
  const list = $('#stcm-list');
  list.textContent = '';
  if (!comments.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.style.padding = '22px 12px';
    empty.textContent = 'No comments yet. Be the first to comment!';
    list.appendChild(empty);
  } else {
    comments.forEach(cmt => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:9px;align-items:flex-start;padding:8px 11px;border-radius:14px;background:var(--raised)';
      const av = avw(cmt.uid || targetUid, 32);
      av.style.cursor = 'pointer';
      av.addEventListener('click', () => {
        if (cmt.uid) { $('#dlg-st-comments').close(); openCard(cmt.uid); }
      });
      const body = document.createElement('div');
      body.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:2px';
      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px';
      const nm = document.createElement('strong');
      nm.style.fontSize = '13px';
      nm.textContent = cmt.name || nameOf(cmt.uid);
      const tm = document.createElement('span');
      tm.style.cssText = 'font-size:11px;color:var(--faint)';
      tm.textContent = cmt.ts ? seenText(cmt.ts) : '';
      top.append(nm, tm);
      const txt = document.createElement('div');
      txt.style.cssText = 'font-size:13.5px;color:var(--text);overflow-wrap:anywhere';
      txt.textContent = cmt.text;
      body.append(top, txt);
      row.append(av, body);
      list.appendChild(row);
    });
  }
}

/* ── Instagram-Style Create Status Dialog (#dlg-st-create) ── */
let stcMode = 'text', stcBg = 0, stcImg = null;
const stcBgsEl = $('#stc-bgs');
ST_BGS.forEach((g, idx) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'bg-sw' + (idx === 0 ? ' on' : '');
  b.style.background = g;
  b.setAttribute('aria-label', 'Background ' + (idx + 1));
  b.addEventListener('click', () => {
    stcBg = idx;
    if ($('#stc-card')) $('#stc-card').style.background = ST_BGS[stcBg];
    if ($('#stc-card')) $('#stc-card').style.background = ST_BGS[stcBg];
    $$('.bg-sw', stcBgsEl).forEach((x, i) => x.classList.toggle('on', i === stcBg));
  });
  stcBgsEl.appendChild(b);
});
function syncStcBtn() {
  const hasTxt = $('#stc-in').value.trim().length > 0;
  $('#stc-go').disabled = !hasTxt && !stcImg;
  $('#stc-go').textContent = stcImg ? 'Post Photo Status' : 'Share Note';
}
  const hasTxt = $('#stc-in').value.trim().length > 0;
  $('#stc-go').disabled = !hasTxt && !stcImg;
  $('#stc-go').textContent = stcImg ? 'Post Photo Status' : 'Share Note';
}
$('#stc-in').addEventListener('input', syncStcBtn);
if ($('#stc-photo-direct-btn')) {
  $('#stc-photo-direct-btn').addEventListener('click', () => {
    triggerSingleTouchHaptic(10);
    $('#stc-file').click();
  });
}
if ($('#stc-pick')) $('#stc-pick').addEventListener('click', () => $('#stc-file').click());
if ($('#stc-re-pick')) $('#stc-re-pick').addEventListener('click', () => $('#stc-file').click());
if ($('#stc-photo-direct-btn')) {
  $('#stc-photo-direct-btn').addEventListener('click', () => {
    triggerSingleTouchHaptic(10);
    $('#stc-file').click();
  });
}
if ($('#stc-pick')) $('#stc-pick').addEventListener('click', () => $('#stc-file').click());
if ($('#stc-re-pick')) $('#stc-re-pick').addEventListener('click', () => $('#stc-file').click());
$('#stc-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!/^image\//.test(f.type)) return toast('Choose an image file.', true);
  if (f.size > 30e6) return toast('That photo is too large (30 MB max).', true);
  try {
    const src = await loadBitmap(f);
    try {
      const comp = toJpeg(src, 1080, .75, 280000);
      stcImg = comp.url;
      stcMode = 'image';
      // Post immediately just like Kotlin postPhotoStatus!
      if (S.me) {
        const uid = S.me.uid;
        await db.ref('statusMeta/' + uid).remove().catch(() => {});
        await db.ref('statuses/' + uid).set({ uid, ts: TS, type: 'image', img: stcImg });
        if ($('#dlg-st-create').open) $('#dlg-st-create').close();
        toast('Photo status posted! 📸');
      }
      stcMode = 'image';
      // Post immediately just like Kotlin postPhotoStatus!
      if (S.me) {
        const uid = S.me.uid;
        await db.ref('statusMeta/' + uid).remove().catch(() => {});
        await db.ref('statuses/' + uid).set({ uid, ts: TS, type: 'image', img: stcImg });
        if ($('#dlg-st-create').open) $('#dlg-st-create').close();
        toast('Photo status posted! 📸');
      }
    } finally { if (src.close) src.close(); }
  } catch { toast('Couldn’t read that image.', true); }
});
function openStatusCreate() {
  if ($('#dlg-st-view').open) closeStatusView();
  if (!S.me) return;
  const myUid = S.me.uid;
  const mySt = S.statuses.get(myUid);
  const hasMine = !!(mySt && mySt.ts && !expiredStatus(mySt.ts));
  stcBg = hasMine && mySt.bg ? (parseInt(mySt.bg, 10) || 0) : 0;
  stcImg = null;
  stcMode = 'text';
  if ($('#stc-card')) $('#stc-card').style.background = ST_BGS[stcBg] || ST_BGS[0];
  $$('.bg-sw', stcBgsEl).forEach((x, i) => x.classList.toggle('on', i === stcBg));
  $('#stc-in').value = (hasMine && mySt.type === 'text') ? (mySt.text || '') : '';
  if ($('#stc-img-wrap')) $('#stc-img-wrap').hidden = true;
  if ($('#stc-clear')) $('#stc-clear').hidden = !hasMine;
  const vBar = $('#stc-viewers-bar');
  if (vBar) {
    vBar.hidden = !hasMine;
    if (hasMine) {
      const myMeta = S.statusMeta.get(myUid) || { views: {}, likes: {} };
      const vSet = new Set([...Object.keys(myMeta.views || {}), ...Object.keys(myMeta.likes || {})]);
      vSet.delete(myUid);
      const lCnt = Object.entries(myMeta.likes || {}).filter(([k, v]) => k !== myUid && v).length;
      $('#stc-viewers-lbl').textContent = 'Viewed by ' + vSet.size + ' · ' + lCnt + (lCnt === 1 ? ' like' : ' likes');
    }
  }
  syncStcBtn();
  if (!S.me) return;
  const myUid = S.me.uid;
  const mySt = S.statuses.get(myUid);
  const hasMine = !!(mySt && mySt.ts && !expiredStatus(mySt.ts));
  stcBg = hasMine && mySt.bg ? (parseInt(mySt.bg, 10) || 0) : 0;
  stcImg = null;
  stcMode = 'text';
  if ($('#stc-card')) $('#stc-card').style.background = ST_BGS[stcBg] || ST_BGS[0];
  $$('.bg-sw', stcBgsEl).forEach((x, i) => x.classList.toggle('on', i === stcBg));
  $('#stc-in').value = (hasMine && mySt.type === 'text') ? (mySt.text || '') : '';
  if ($('#stc-img-wrap')) $('#stc-img-wrap').hidden = true;
  if ($('#stc-clear')) $('#stc-clear').hidden = !hasMine;
  const vBar = $('#stc-viewers-bar');
  if (vBar) {
    vBar.hidden = !hasMine;
    if (hasMine) {
      const myMeta = S.statusMeta.get(myUid) || { views: {}, likes: {} };
      const vSet = new Set([...Object.keys(myMeta.views || {}), ...Object.keys(myMeta.likes || {})]);
      vSet.delete(myUid);
      const lCnt = Object.entries(myMeta.likes || {}).filter(([k, v]) => k !== myUid && v).length;
      $('#stc-viewers-lbl').textContent = 'Viewed by ' + vSet.size + ' · ' + lCnt + (lCnt === 1 ? ' like' : ' likes');
    }
  }
  syncStcBtn();
  $('#dlg-st-create').showModal();
  $('#stc-in').focus();
}
const closeStc = () => $('#dlg-st-create').close();
$('#stc-x').addEventListener('click', closeStc);
$('#stc-no').addEventListener('click', closeStc);
if ($('#stc-clear')) {
  $('#stc-clear').addEventListener('click', async () => {
    if (!S.me) return;
    const uid = S.me.uid;
    try {
      await db.ref('statuses/' + uid).remove();
      await db.ref('statusMeta/' + uid).remove().catch(() => {});
      S.statuses.delete(uid); S.statusMeta.delete(uid); localStatusComments.delete(uid);
      stripSig = ''; renderStrip(); paintProfile();
      $('#dlg-st-create').close();
      toast('Hovering note cleared');
    } catch (e) { onDenied(e); }
  });
}
if ($('#stc-viewers-bar')) {
  $('#stc-viewers-bar').addEventListener('click', () => {
    if (!S.me) return;
    $('#dlg-st-create').close();
    openStatusView(S.me.uid, true);
  });
}
if ($('#stc-clear')) {
  $('#stc-clear').addEventListener('click', async () => {
    if (!S.me) return;
    const uid = S.me.uid;
    try {
      await db.ref('statuses/' + uid).remove();
      await db.ref('statusMeta/' + uid).remove().catch(() => {});
      S.statuses.delete(uid); S.statusMeta.delete(uid); localStatusComments.delete(uid);
      stripSig = ''; renderStrip(); paintProfile();
      $('#dlg-st-create').close();
      toast('Hovering note cleared');
    } catch (e) { onDenied(e); }
  });
}
if ($('#stc-viewers-bar')) {
  $('#stc-viewers-bar').addEventListener('click', () => {
    if (!S.me) return;
    $('#dlg-st-create').close();
    openStatusView(S.me.uid, true);
  });
}
$('#stc-go').addEventListener('click', async () => {
  if (!S.me) return;
  const btn = $('#stc-go'); btn.disabled = true;
  const uid = S.me.uid;
  const payload = stcImg
    ? { uid, ts: TS, type: 'image', img: stcImg }
    : { uid, ts: TS, type: 'text', text: $('#stc-in').value.trim().slice(0, 60), bg: String(stcBg) };
  const payload = stcImg
    ? { uid, ts: TS, type: 'image', img: stcImg }
    : { uid, ts: TS, type: 'text', text: $('#stc-in').value.trim().slice(0, 60), bg: String(stcBg) };
  try {
    await db.ref('statusMeta/' + uid).remove().catch(() => {});
    await db.ref('statuses/' + uid).set(payload);
    localStatusComments.delete(uid);
    localStatusComments.delete(uid);
    $('#dlg-st-create').close();
    toast(stcImg ? 'Photo status posted! 📸' : 'Note posted — hovering above your name! ✨');
    toast(stcImg ? 'Photo status posted! 📸' : 'Note posted — hovering above your name! ✨');
  } catch (e) {
    onDenied(e);
    toast('Couldn’t post your status.', true);
    btn.disabled = false;
  }
});

/* ── Instagram-Style 15-Second Status Viewer (with Comments, Viewers & Likes Page) ── */
/* ── Instagram-Style 15-Second Status Viewer (with Comments, Viewers & Likes Page) ── */
let stQueue = [], stIdx = 0, stViewUid = null, stRaf = 0, stElapsed = 0, stLastTick = 0, stPaused = false;
function stopStTimer() { cancelAnimationFrame(stRaf); stRaf = 0; }
function stepStTimer(now) {
  if (!$('#dlg-st-view').open) return;
  if (!stPaused && !$('#dlg-st-views').open && (!$('#stv-drawer') || $('#stv-drawer').hidden)) {
  if (!stPaused && !$('#dlg-st-views').open && (!$('#stv-drawer') || $('#stv-drawer').hidden)) {
    stElapsed += Math.max(0, now - stLastTick);
    const pct = Math.min(100, (stElapsed / STATUS_VIEW_MS) * 100);
    const fills = $$('.stv-fill', $('#stv-prog'));
    if (fills[stIdx]) fills[stIdx].style.width = pct + '%';
    if (stElapsed >= STATUS_VIEW_MS) {
      nextStatusSlide();
      return;
    }
  }
  stLastTick = now;
  stRaf = raf(stepStTimer);
}
async function sendDirectMessageToUser(targetUid, rawText, thoughtOwnerUid) {
  if (!S.me || !targetUid) return false;
  const text = String(rawText || '').trim();
  if (!text) return false;
  const me = S.me.uid, cid = chatId(me, targetUid), base = 'chats/' + cid;
  const key = db.ref(base + '/messages').push().key;
  const stObj = S.statuses.get(thoughtOwnerUid || targetUid);
  const stPreview = stObj ? (stObj.type === 'image' ? '📷 Thought photo' : ('💭 ' + (stObj.text || 'Thought')).slice(0, 140)) : '';
  const msg = { uid: me, timestamp: TS, text };
  if (stPreview) {
    msg.replyTo = {
      key: 'thought_' + ((stObj && stObj.ts) || Date.now()),
      uid: thoughtOwnerUid || targetUid,
      text: stPreview,
    };
  }
  const preview = ('💭 ' + text).slice(0, 120);
  const up = {};
  up[base + '/messages/' + key] = msg;
  up['userChats/' + me + '/' + targetUid + '/last'] = preview;
  up['userChats/' + me + '/' + targetUid + '/ts'] = TS;
  up['userChats/' + me + '/' + targetUid + '/from'] = me;
  up['userChats/' + me + '/' + targetUid + '/unread'] = 0;
  up['userChats/' + targetUid + '/' + me + '/last'] = preview;
  up['userChats/' + targetUid + '/' + me + '/ts'] = TS;
  up['userChats/' + targetUid + '/' + me + '/from'] = me;
  up['userChats/' + targetUid + '/' + me + '/unread'] = firebase.database.ServerValue.increment(1);
  try {
    await db.ref().update(up);
    toast('Comment & reply sent to ' + firstName(nameOf(targetUid)) + ' 💬');
    toast('Comment & reply sent to ' + firstName(nameOf(targetUid)) + ' 💬');
    return true;
  } catch (e) {
    onDenied(e);
    toast('Comment saved!', false);
    return true;
  }
}
function triggerStatusHeartBurst() {
  const burst = $('#stv-heart-burst');
  if (!burst) return;
  burst.hidden = false;
  burst.classList.remove('pop');
  void burst.offsetWidth;
  burst.classList.add('pop');
  clearTimeout(burst._t);
  burst._t = setTimeout(() => { burst.hidden = true; }, 760);
}
function renderStatusDrawer(uid) {
  const drawer = $('#stv-drawer');
  if (!drawer || !S.me) return;
  const meta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const viewsObj = meta.views || {}, likesObj = meta.likes || {}, comments = meta.comments || [];
  const allUids = [...new Set([...Object.keys(viewsObj), ...Object.keys(likesObj)])].filter(u => u !== uid);
  allUids.sort((a, b) => {
    const la = likesObj[a] ? 1 : 0, lb = likesObj[b] ? 1 : 0;
    if (la !== lb) return lb - la;
    return (viewsObj[b] || 0) - (viewsObj[a] || 0);
  });
  const lCount = allUids.filter(u => likesObj[u]).length;
  if ($('#stvd-views-cnt')) $('#stvd-views-cnt').textContent = allUids.length + (allUids.length === 1 ? ' View' : ' Views');
  if ($('#stvd-likes-cnt')) $('#stvd-likes-cnt').textContent = lCount + (lCount === 1 ? ' Like' : ' Likes');
  const list = $('#stvd-list');
  if (!list) return;
  list.textContent = '';
  if (!allUids.length && !comments.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.style.padding = '32px 12px';
    empty.textContent = 'No views yet';
    list.appendChild(empty);
    return;
  }
  allUids.forEach(vUid => {
    watchUser(vUid);
    const isLiker = !!likesObj[vUid];
    const vTs = viewsObj[vUid] || 0;
    const row = document.createElement('div');
    row.className = 'stvd-row';
    const avBox = document.createElement('div');
    avBox.className = 'stvd-av-wrap';
    avBox.appendChild(avw(vUid, 42));
    if (isLiker) {
      const hb = document.createElement('span');
      hb.className = 'stvd-heart-badge';
      hb.innerHTML = '<svg class="ic"><use href="#i-heart"/></svg>';
      avBox.appendChild(hb);
    }
    const body = document.createElement('div');
    body.className = 'stvd-body';
    const nm = document.createElement('div');
    nm.className = 'rname';
    paintName(nm, vUid);
    body.appendChild(nm);
    if (vTs > 0) {
      const tm = document.createElement('div');
      tm.className = 'stvd-time';
      tm.textContent = seenText(vTs);
      body.appendChild(tm);
    }
    const msgBtn = document.createElement('button');
    msgBtn.type = 'button';
    msgBtn.className = 'icon stvd-msg-btn';
    msgBtn.setAttribute('aria-label', 'Message');
    msgBtn.innerHTML = '<svg class="ic"><use href="#i-chat"/></svg>';
    msgBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      closeStatusDrawer();
      closeStatusView();
      nav('#/u/' + encodeURIComponent(vUid));
    });
    row.addEventListener('click', () => {
      closeStatusDrawer();
      closeStatusView();
      openCard(vUid);
    });
    row.append(avBox, body, msgBtn);
    list.appendChild(row);
  });
}
function openStatusDrawer() {
  if (!stViewUid) return;
  stPaused = true;
  renderStatusDrawer(stViewUid);
  const dr = $('#stv-drawer');
  if (dr) dr.hidden = false;
}
function closeStatusDrawer() {
  const dr = $('#stv-drawer');
  if (dr) dr.hidden = true;
  stPaused = false;
  stLastTick = performance.now();
}
function renderStatusCommentsPreview(uid) {
  const box = $('#stv-comments-preview');
  if (box) box.hidden = true;
    toast('Comment saved!', false);
    return true;
  }
}
function triggerStatusHeartBurst() {
  const burst = $('#stv-heart-burst');
  if (!burst) return;
  burst.hidden = false;
  burst.classList.remove('pop');
  void burst.offsetWidth;
  burst.classList.add('pop');
  clearTimeout(burst._t);
  burst._t = setTimeout(() => { burst.hidden = true; }, 760);
}
function renderStatusDrawer(uid) {
  const drawer = $('#stv-drawer');
  if (!drawer || !S.me) return;
  const meta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const viewsObj = meta.views || {}, likesObj = meta.likes || {}, comments = meta.comments || [];
  const allUids = [...new Set([...Object.keys(viewsObj), ...Object.keys(likesObj)])].filter(u => u !== uid);
  allUids.sort((a, b) => {
    const la = likesObj[a] ? 1 : 0, lb = likesObj[b] ? 1 : 0;
    if (la !== lb) return lb - la;
    return (viewsObj[b] || 0) - (viewsObj[a] || 0);
  });
  const lCount = allUids.filter(u => likesObj[u]).length;
  if ($('#stvd-views-cnt')) $('#stvd-views-cnt').textContent = allUids.length + (allUids.length === 1 ? ' View' : ' Views');
  if ($('#stvd-likes-cnt')) $('#stvd-likes-cnt').textContent = lCount + (lCount === 1 ? ' Like' : ' Likes');
  const list = $('#stvd-list');
  if (!list) return;
  list.textContent = '';
  if (!allUids.length && !comments.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.style.padding = '32px 12px';
    empty.textContent = 'No views yet';
    list.appendChild(empty);
    return;
  }
  allUids.forEach(vUid => {
    watchUser(vUid);
    const isLiker = !!likesObj[vUid];
    const vTs = viewsObj[vUid] || 0;
    const row = document.createElement('div');
    row.className = 'stvd-row';
    const avBox = document.createElement('div');
    avBox.className = 'stvd-av-wrap';
    avBox.appendChild(avw(vUid, 42));
    if (isLiker) {
      const hb = document.createElement('span');
      hb.className = 'stvd-heart-badge';
      hb.innerHTML = '<svg class="ic"><use href="#i-heart"/></svg>';
      avBox.appendChild(hb);
    }
    const body = document.createElement('div');
    body.className = 'stvd-body';
    const nm = document.createElement('div');
    nm.className = 'rname';
    paintName(nm, vUid);
    body.appendChild(nm);
    if (vTs > 0) {
      const tm = document.createElement('div');
      tm.className = 'stvd-time';
      tm.textContent = seenText(vTs);
      body.appendChild(tm);
    }
    const msgBtn = document.createElement('button');
    msgBtn.type = 'button';
    msgBtn.className = 'icon stvd-msg-btn';
    msgBtn.setAttribute('aria-label', 'Message');
    msgBtn.innerHTML = '<svg class="ic"><use href="#i-chat"/></svg>';
    msgBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      closeStatusDrawer();
      closeStatusView();
      nav('#/u/' + encodeURIComponent(vUid));
    });
    row.addEventListener('click', () => {
      closeStatusDrawer();
      closeStatusView();
      openCard(vUid);
    });
    row.append(avBox, body, msgBtn);
    list.appendChild(row);
  });
}
function openStatusDrawer() {
  if (!stViewUid) return;
  stPaused = true;
  renderStatusDrawer(stViewUid);
  const dr = $('#stv-drawer');
  if (dr) dr.hidden = false;
}
function closeStatusDrawer() {
  const dr = $('#stv-drawer');
  if (dr) dr.hidden = true;
  stPaused = false;
  stLastTick = performance.now();
}
function renderStatusCommentsPreview(uid) {
  const box = $('#stv-comments-preview');
  if (box) box.hidden = true;
}
function paintStatusFooter(uid) {
  if (!S.me) return;
  const mine = uid === S.me.uid;
  const meta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const viewsObj = meta.views || {}, likesObj = meta.likes || {}, comments = meta.comments || [];
  const meta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const viewsObj = meta.views || {}, likesObj = meta.likes || {}, comments = meta.comments || [];
  const vUids = new Set([...Object.keys(viewsObj), ...Object.keys(likesObj)]);
  vUids.delete(uid);
  const vCount = vUids.size;
  const lCount = Object.keys(likesObj).filter(k => k !== uid && likesObj[k]).length;

  const vBtn = $('#stv-viewers-btn'), peerReplyWrap = $('#stv-peer-bar'), likeBtn = $('#stv-like'), sendBtn = $('#stv-dm-send'), dmIn = $('#stv-dm-in');
  if (vBtn) vBtn.hidden = !mine;
  const vBtn = $('#stv-viewers-btn'), peerReplyWrap = $('#stv-peer-bar'), likeBtn = $('#stv-like'), sendBtn = $('#stv-dm-send'), dmIn = $('#stv-dm-in');
  if (vBtn) vBtn.hidden = !mine;
  if (peerReplyWrap) peerReplyWrap.hidden = mine;
  if (mine) {
    const lbl = vCount + (vCount === 1 ? ' view' : ' views') +
      (lCount > 0 ? ' · ' + lCount + (lCount === 1 ? ' like' : ' likes') : '') +
      (comments.length > 0 ? ' · ' + comments.length + (comments.length === 1 ? ' reply' : ' replies') : '');
    $('#stv-viewers-cnt').textContent = lbl;
    if ($('#stv-drawer') && !$('#stv-drawer').hidden) renderStatusDrawer(uid);
  } else {
    const lbl = vCount + (vCount === 1 ? ' view' : ' views') +
      (lCount > 0 ? ' · ' + lCount + (lCount === 1 ? ' like' : ' likes') : '') +
      (comments.length > 0 ? ' · ' + comments.length + (comments.length === 1 ? ' reply' : ' replies') : '');
    $('#stv-viewers-cnt').textContent = lbl;
    if ($('#stv-drawer') && !$('#stv-drawer').hidden) renderStatusDrawer(uid);
  } else {
    const liked = !!likesObj[S.me.uid];
    const hasTxt = !!(dmIn && dmIn.value.trim().length > 0);
    if (sendBtn) sendBtn.hidden = !hasTxt;
    if (likeBtn) {
      likeBtn.hidden = hasTxt;
      likeBtn.classList.toggle('liked', liked);
    }
    const hasTxt = !!(dmIn && dmIn.value.trim().length > 0);
    if (sendBtn) sendBtn.hidden = !hasTxt;
    if (likeBtn) {
      likeBtn.hidden = hasTxt;
      likeBtn.classList.toggle('liked', liked);
    }
  }
}
function renderStatusViewers(uid) {
  const meta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const viewsObj = meta.views || {}, likesObj = meta.likes || {}, comments = meta.comments || [];
  const meta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const viewsObj = meta.views || {}, likesObj = meta.likes || {}, comments = meta.comments || [];
  const allUids = [...new Set([...Object.keys(viewsObj), ...Object.keys(likesObj)])].filter(u => u !== uid);
  allUids.sort((a, b) => {
    const la = likesObj[a] ? 1 : 0, lb = likesObj[b] ? 1 : 0;
    if (la !== lb) return lb - la;
    return (viewsObj[b] || 0) - (viewsObj[a] || 0);
  });
  const lCount = allUids.filter(u => likesObj[u]).length;
  $('#stvv-title').textContent = 'Status Activity';
  if ($('#stvv-m-views')) $('#stvv-m-views').textContent = String(allUids.length);
  if ($('#stvv-m-likes')) $('#stvv-m-likes').textContent = String(lCount);
  if ($('#stvv-m-cmts'))  $('#stvv-m-cmts').textContent  = String(comments.length);

  $('#stvv-title').textContent = 'Status Activity';
  if ($('#stvv-m-views')) $('#stvv-m-views').textContent = String(allUids.length);
  if ($('#stvv-m-likes')) $('#stvv-m-likes').textContent = String(lCount);
  if ($('#stvv-m-cmts'))  $('#stvv-m-cmts').textContent  = String(comments.length);

  const list = $('#stv-v-list'); list.textContent = '';

  if (comments.length) {
    const cSec = document.createElement('div');
    cSec.className = 'sec';
    cSec.textContent = 'COMMENTS (' + comments.length + ')';
    list.appendChild(cSec);
    comments.forEach(cmt => {
      if (cmt.uid) watchUser(cmt.uid);
      const row = document.createElement('div');
      row.className = 'row';
      row.dataset.uid = cmt.uid || '';
      const body = document.createElement('span'); body.className = 'rbody';
      const n = document.createElement('span'); n.className = 'rname';
      paintName(n, cmt.uid, cmt.name || nameOf(cmt.uid));
      const s = document.createElement('span'); s.className = 'rprev';
      s.textContent = '💬 ' + cmt.text + (cmt.ts ? ' · ' + seenText(cmt.ts) : '');
      body.append(n, s);
      row.append(avw(cmt.uid || uid, 42), body);
      if (cmt.uid && (!S.me || cmt.uid !== S.me.uid)) {
        const repBtn = document.createElement('button');
        repBtn.type = 'button'; repBtn.className = 'pbtn'; repBtn.textContent = 'Reply';
        repBtn.addEventListener('click', ev => {
          ev.stopPropagation();
          $('#dlg-st-views').close();
          closeStatusView();
          nav('#/u/' + encodeURIComponent(cmt.uid));
        });
        row.appendChild(repBtn);
      }
      list.appendChild(row);
    });
  }

  const vSec = document.createElement('div');
  vSec.className = 'sec';
  vSec.textContent = 'VIEWERS & LIKES (' + allUids.length + ')';
  list.appendChild(vSec);


  if (comments.length) {
    const cSec = document.createElement('div');
    cSec.className = 'sec';
    cSec.textContent = 'COMMENTS (' + comments.length + ')';
    list.appendChild(cSec);
    comments.forEach(cmt => {
      if (cmt.uid) watchUser(cmt.uid);
      const row = document.createElement('div');
      row.className = 'row';
      row.dataset.uid = cmt.uid || '';
      const body = document.createElement('span'); body.className = 'rbody';
      const n = document.createElement('span'); n.className = 'rname';
      paintName(n, cmt.uid, cmt.name || nameOf(cmt.uid));
      const s = document.createElement('span'); s.className = 'rprev';
      s.textContent = '💬 ' + cmt.text + (cmt.ts ? ' · ' + seenText(cmt.ts) : '');
      body.append(n, s);
      row.append(avw(cmt.uid || uid, 42), body);
      if (cmt.uid && (!S.me || cmt.uid !== S.me.uid)) {
        const repBtn = document.createElement('button');
        repBtn.type = 'button'; repBtn.className = 'pbtn'; repBtn.textContent = 'Reply';
        repBtn.addEventListener('click', ev => {
          ev.stopPropagation();
          $('#dlg-st-views').close();
          closeStatusView();
          nav('#/u/' + encodeURIComponent(cmt.uid));
        });
        row.appendChild(repBtn);
      }
      list.appendChild(row);
    });
  }

  const vSec = document.createElement('div');
  vSec.className = 'sec';
  vSec.textContent = 'VIEWERS & LIKES (' + allUids.length + ')';
  list.appendChild(vSec);

  if (!allUids.length) {
    const d = document.createElement('div'); d.className = 'empty';
    d.innerHTML = '<strong>No views yet</strong>Friends who view or like your status will show up here with the time they viewed it.';
    d.innerHTML = '<strong>No views yet</strong>Friends who view or like your status will show up here with the time they viewed it.';
    list.appendChild(d);
    return;
  }
  allUids.forEach(vUid => {
    watchUser(vUid);
    const wrap = document.createElement('div'); wrap.className = 'thought-liker-card'; wrap.dataset.uid = vUid;
    const topRow = document.createElement('div'); topRow.className = 'row'; topRow.dataset.uid = vUid;
    const body = document.createElement('span'); body.className = 'rbody';
    const n = document.createElement('span'); n.className = 'rname'; paintName(n, vUid);
    const s = document.createElement('span'); s.className = 'rprev';
    const vTs = viewsObj[vUid];
    const isLiker = !!likesObj[vUid];
    s.textContent = (isLiker ? '💜 Liked & viewed' : '👁️ Viewed') + (vTs ? ' · ' + seenText(vTs) : '');
    if (isLiker) s.style.color = '#c084fc';
    s.textContent = (isLiker ? '💜 Liked & viewed' : '👁️ Viewed') + (vTs ? ' · ' + seenText(vTs) : '');
    if (isLiker) s.style.color = '#c084fc';
    body.append(n, s);
    const openDmBtn = document.createElement('button');
    openDmBtn.type = 'button';
    openDmBtn.className = 'pbtn';
    openDmBtn.textContent = 'Message';
    openDmBtn.textContent = 'Message';
    openDmBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      $('#dlg-st-views').close();
      closeStatusView();
      nav('#/u/' + encodeURIComponent(vUid));
    });
    topRow.append(avw(vUid, 44), body, openDmBtn);

    const dmRow = document.createElement('div'); dmRow.className = 'thought-dm-inline';
    const dmIn = document.createElement('input');
    dmIn.type = 'text';
    dmIn.className = 'thought-dm-inp';
    dmIn.placeholder = 'Send direct message to ' + firstName(nameOf(vUid)) + '…';
    dmIn.maxLength = 500;
    const dmSend = document.createElement('button');
    dmSend.type = 'button';
    dmSend.className = 'thought-dm-send';
    dmSend.innerHTML = '<svg class="ic"><use href="#i-up"/></svg>';
    const submitInlineDm = async () => {
      const txt = dmIn.value.trim();
      if (!txt) return;
      dmSend.disabled = true;
      const ok = await sendDirectMessageToUser(vUid, txt, uid);
      dmSend.disabled = false;
      if (ok) {
        dmIn.value = '';
        $('#dlg-st-views').close();
        closeStatusView();
        nav('#/u/' + encodeURIComponent(vUid));
      }
    };
    dmSend.addEventListener('click', ev => { ev.stopPropagation(); submitInlineDm(); });
    dmIn.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); submitInlineDm(); } });
    dmIn.addEventListener('click', ev => ev.stopPropagation());
    dmRow.append(dmIn, dmSend);
    wrap.append(topRow, dmRow);
    list.appendChild(wrap);
  });
}
function renderStatusSlide(uid) {
  const st = S.statuses.get(uid);
  if (!st || expiredStatus(st.ts)) { nextStatusSlide(); return; }
  stViewUid = uid;
  markStSeen(uid, st.ts);
  if (S.me && uid !== S.me.uid) {
    db.ref('statusMeta/' + uid + '/views/' + S.me.uid).set(TS).catch(() => {});
  }

  // Segmented top progress bars
  const prog = $('#stv-prog'); prog.textContent = '';
  stQueue.forEach((_, i) => {
    const seg = document.createElement('div'); seg.className = 'stv-seg';
    const fill = document.createElement('div'); fill.className = 'stv-fill';
    if (i < stIdx) fill.style.width = '100%';
    seg.appendChild(fill); prog.appendChild(seg);
  });

  // Header info
  $('#stv-av').replaceChildren(avw(uid, 40));
  paintName($('#stv-name'), uid, uid === S.me.uid ? 'Your status' : nameOf(uid));
  paintName($('#stv-name'), uid, uid === S.me.uid ? 'Your status' : nameOf(uid));
  $('#stv-time').textContent = seenText(st.ts);
  $('#stv-acts').hidden = uid !== S.me.uid;
  renderStatusCommentsPreview(uid);
  renderStatusCommentsPreview(uid);
  paintStatusFooter(uid);

  // Stage content: Framed Photo Card OR Sleek Floating Instagram Note Card
  const noteCard = $('#stv-note-card'), txtEl = $('#stv-text'), noteAv = $('#stv-note-av'), noteUn = $('#stv-note-un');
  const photoFrame = $('#stv-photo-frame'), imgEl = $('#stv-img');
  if ($('#stv-drawer')) $('#stv-drawer').hidden = true;
  if ($('#stv-dm-in')) $('#stv-dm-in').value = '';
  // Stage content: Framed Photo Card OR Sleek Floating Instagram Note Card
  const noteCard = $('#stv-note-card'), txtEl = $('#stv-text'), noteAv = $('#stv-note-av'), noteUn = $('#stv-note-un');
  const photoFrame = $('#stv-photo-frame'), imgEl = $('#stv-img');
  if ($('#stv-drawer')) $('#stv-drawer').hidden = true;
  if ($('#stv-dm-in')) $('#stv-dm-in').value = '';
  if (st.type === 'image' && safeImgSrc(st.img)) {
    if (noteCard) noteCard.hidden = true;
    if (photoFrame) photoFrame.hidden = false;
    imgEl.src = safeImgSrc(st.img);
    imgEl.hidden = false;
    if (noteCard) noteCard.hidden = true;
    if (photoFrame) photoFrame.hidden = false;
    imgEl.src = safeImgSrc(st.img);
    imgEl.hidden = false;
  } else {
    const bgIdx = Math.min(ST_BGS.length - 1, Math.max(0, parseInt(st.bg || '0', 10) || 0));
    if (photoFrame) photoFrame.hidden = true;
    if (photoFrame) photoFrame.hidden = true;
    imgEl.hidden = true; imgEl.removeAttribute('src');
    if (noteCard) {
      noteCard.hidden = false;
      noteCard.style.background = ST_BGS[bgIdx];
    }
    if (noteAv) noteAv.replaceChildren(avw(uid, 64));
    txtEl.textContent = '“' + (st.text || '') + '”';
    if (noteCard) {
      noteCard.hidden = false;
      noteCard.style.background = ST_BGS[bgIdx];
    }
    if (noteAv) noteAv.replaceChildren(avw(uid, 64));
    txtEl.textContent = '“' + (st.text || '') + '”';
    txtEl.hidden = false;
    const uObj = S.users.get(uid) || {};
    if (noteUn) noteUn.textContent = '@' + (uObj.username || 'cognito');
    const uObj = S.users.get(uid) || {};
    if (noteUn) noteUn.textContent = '@' + (uObj.username || 'cognito');
  }
  paintStatusFooter(uid);
  paintStatusFooter(uid);

  // Start 15-second timer
  stopStTimer();
  stElapsed = 0; stPaused = false; stLastTick = performance.now();
  stRaf = raf(stepStTimer);
}
function openStatusView(uid, openDrawerImmediately = false) {
function openStatusView(uid, openDrawerImmediately = false) {
  const friends = activeFriendsWithStatus();
  const mySt = S.statuses.get(S.me.uid);
  const hasMine = !!(mySt && mySt.ts && !expiredStatus(mySt.ts));
  if (uid === S.me.uid) {
    if (!hasMine) { openStatusCreate(); return; }
    stQueue = [S.me.uid];
    stIdx = 0;
  } else {
    stQueue = friends.includes(uid) ? friends : [uid];
    stQueue = friends.includes(uid) ? friends : [uid];
    stIdx = Math.max(0, stQueue.indexOf(uid));
  }
  if (!$('#dlg-st-view').open) $('#dlg-st-view').showModal();
  renderStatusSlide(stQueue[stIdx]);
  if (openDrawerImmediately && uid === S.me.uid) {
    openStatusDrawer();
  }
  if (openDrawerImmediately && uid === S.me.uid) {
    openStatusDrawer();
  }
}
function nextStatusSlide() {
  stopStTimer();
  if (stIdx + 1 < stQueue.length) {
    stIdx++;
    renderStatusSlide(stQueue[stIdx]);
  } else {
    closeStatusView();
  }
}
function prevStatusSlide() {
  stopStTimer();
  if (stIdx > 0) {
    stIdx--;
    renderStatusSlide(stQueue[stIdx]);
  } else if (stViewUid) {
    renderStatusSlide(stViewUid);
  }
}
function closeStatusView() {
  stopStTimer();
  stViewUid = null; stQueue = [];
  if ($('#dlg-st-views').open) $('#dlg-st-views').close();
  if ($('#dlg-st-view').open) $('#dlg-st-view').close();
}
$('#stv-x').addEventListener('click', closeStatusView);
$('#dlg-st-view').addEventListener('close', stopStTimer);
$('#stv-del').addEventListener('click', async () => {
  if (!S.me) return;
  stopStTimer();
  try {
    const uid = S.me.uid;
    await db.ref('statuses/' + uid).remove();
    await db.ref('statusMeta/' + uid).remove().catch(() => {});
    S.statuses.delete(uid); S.statusMeta.delete(uid); localStatusComments.delete(uid);
    S.statuses.delete(uid); S.statusMeta.delete(uid); localStatusComments.delete(uid);
    closeStatusView();
    stripSig = ''; schedule();
    stripSig = ''; schedule();
  } catch (e) {
    onDenied(e);
    toast('Couldn’t delete your status.', true);
  }
});
$('#stv-like').addEventListener('click', async e => {
  e.stopPropagation();
  if (!S.me || !stViewUid || stViewUid === S.me.uid) return;
  const curMeta = S.statusMeta.get(stViewUid) || { likes: {} };
  if (!(curMeta.likes && curMeta.likes[S.me.uid])) triggerStatusHeartBurst();
  await toggleStatusLike(stViewUid);
  const curMeta = S.statusMeta.get(stViewUid) || { likes: {} };
  if (!(curMeta.likes && curMeta.likes[S.me.uid])) triggerStatusHeartBurst();
  await toggleStatusLike(stViewUid);
});
$('#stv-viewers-btn').addEventListener('click', e => {
  e.stopPropagation();
  if (!stViewUid) return;
  openStatusDrawer();
});
if ($('#stvd-close')) $('#stvd-close').addEventListener('click', e => { e.stopPropagation(); closeStatusDrawer(); });
if ($('#stv-drawer')) {
  $('#stv-drawer').addEventListener('click', e => {
    if (e.target.id === 'stv-drawer') closeStatusDrawer();
  });
}
if ($('#stv-av')) {
  $('#stv-av').style.cursor = 'pointer';
  $('#stv-av').addEventListener('click', e => {
    e.stopPropagation();
    if (stViewUid && (!S.me || stViewUid !== S.me.uid)) {
      const u = stViewUid;
      closeStatusView();
      openCard(u);
    }
  });
}
  openStatusDrawer();
});
if ($('#stvd-close')) $('#stvd-close').addEventListener('click', e => { e.stopPropagation(); closeStatusDrawer(); });
if ($('#stv-drawer')) {
  $('#stv-drawer').addEventListener('click', e => {
    if (e.target.id === 'stv-drawer') closeStatusDrawer();
  });
}
if ($('#stv-av')) {
  $('#stv-av').style.cursor = 'pointer';
  $('#stv-av').addEventListener('click', e => {
    e.stopPropagation();
    if (stViewUid && (!S.me || stViewUid !== S.me.uid)) {
      const u = stViewUid;
      closeStatusView();
      openCard(u);
    }
  });
}
const stvDmIn = $('#stv-dm-in'), stvDmSend = $('#stv-dm-send');
if (stvDmIn && stvDmSend) {
  stvDmIn.addEventListener('focus', () => { stPaused = true; });
  stvDmIn.addEventListener('blur', () => { if (!stvDmIn.value.trim()) { stPaused = false; stLastTick = performance.now(); } });
  stvDmIn.addEventListener('input', () => {
    stPaused = stvDmIn.value.trim().length > 0;
    if (stViewUid) paintStatusFooter(stViewUid);
  });
  stvDmIn.addEventListener('blur', () => { if (!stvDmIn.value.trim()) { stPaused = false; stLastTick = performance.now(); } });
  stvDmIn.addEventListener('input', () => {
    stPaused = stvDmIn.value.trim().length > 0;
    if (stViewUid) paintStatusFooter(stViewUid);
  });
  const sendPeerThoughtReply = async () => {
    if (!stViewUid || stViewUid === (S.me && S.me.uid)) return;
    const txt = stvDmIn.value.trim();
    if (!txt) return;
    const target = stViewUid;
    stvDmSend.disabled = true;
    const ok = await addStatusComment(target, txt, true);
    const ok = await addStatusComment(target, txt, true);
    stvDmSend.disabled = false;
    stvDmIn.value = '';
    if (ok) closeStatusView();
    stvDmIn.value = '';
    if (ok) closeStatusView();
  };
  stvDmSend.addEventListener('click', e => { e.stopPropagation(); sendPeerThoughtReply(); });
  stvDmIn.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); sendPeerThoughtReply(); }
  });
}
$('#stvv-x').addEventListener('click', () => $('#dlg-st-views').close());
$('#dlg-st-views').addEventListener('close', () => { stPaused = false; stLastTick = performance.now(); });
$('#stv-v-list').addEventListener('click', e => {
  const r = e.target.closest('.row');
  if (r && r.dataset.uid) { $('#dlg-st-views').close(); closeStatusView(); openCard(r.dataset.uid); }
  if (r && r.dataset.uid) { $('#dlg-st-views').close(); closeStatusView(); openCard(r.dataset.uid); }
});
if ($('#stcm-x')) $('#stcm-x').addEventListener('click', () => $('#dlg-st-comments').close());
if ($('#stcm-like')) $('#stcm-like').addEventListener('click', () => { if (commentSheetStatusUid) toggleStatusLike(commentSheetStatusUid); });
if ($('#stcm-send')) {
  const submitModalComment = async () => {
    const inp = $('#stcm-in');
    const txt = inp ? inp.value.trim() : '';
    if (!txt || !commentSheetStatusUid) return;
    inp.value = '';
    await addStatusComment(commentSheetStatusUid, txt, commentSheetStatusUid !== (S.me && S.me.uid));
  };
  $('#stcm-send').addEventListener('click', submitModalComment);
  if ($('#stcm-in')) {
    $('#stcm-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitModalComment(); } });
  }
}
let stHoldAt = 0, stLastTapAt = 0;
if ($('#stcm-x')) $('#stcm-x').addEventListener('click', () => $('#dlg-st-comments').close());
if ($('#stcm-like')) $('#stcm-like').addEventListener('click', () => { if (commentSheetStatusUid) toggleStatusLike(commentSheetStatusUid); });
if ($('#stcm-send')) {
  const submitModalComment = async () => {
    const inp = $('#stcm-in');
    const txt = inp ? inp.value.trim() : '';
    if (!txt || !commentSheetStatusUid) return;
    inp.value = '';
    await addStatusComment(commentSheetStatusUid, txt, commentSheetStatusUid !== (S.me && S.me.uid));
  };
  $('#stcm-send').addEventListener('click', submitModalComment);
  if ($('#stcm-in')) {
    $('#stcm-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitModalComment(); } });
  }
}
let stHoldAt = 0, stLastTapAt = 0;
$('#stv-stage').addEventListener('pointerdown', () => { stPaused = true; stHoldAt = Date.now(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => $('#stv-stage').addEventListener(ev, () => { stPaused = false; stLastTick = performance.now(); }));
$('#stv-stage').addEventListener('click', e => {
  if (e.target.closest('a')) return;
  if (Date.now() - stHoldAt > 350) return;          // was a hold-to-pause, not a tap
  const now = Date.now();
  if (now - stLastTapAt < 280 && stViewUid && S.me && stViewUid !== S.me.uid) {
    stLastTapAt = 0;
    triggerSingleTouchHaptic(14);
    triggerStatusHeartBurst();
    const curMeta = S.statusMeta.get(stViewUid) || { likes: {} };
    if (!(curMeta.likes && curMeta.likes[S.me.uid])) toggleStatusLike(stViewUid);
    return;
  }
  stLastTapAt = now;
  const now = Date.now();
  if (now - stLastTapAt < 280 && stViewUid && S.me && stViewUid !== S.me.uid) {
    stLastTapAt = 0;
    triggerSingleTouchHaptic(14);
    triggerStatusHeartBurst();
    const curMeta = S.statusMeta.get(stViewUid) || { likes: {} };
    if (!(curMeta.likes && curMeta.likes[S.me.uid])) toggleStatusLike(stViewUid);
    return;
  }
  stLastTapAt = now;
  const rect = $('#stv-stage').getBoundingClientRect();
  if (e.clientX - rect.left < rect.width * 0.3) prevStatusSlide();
  else nextStatusSlide();
});

/* ═══ Home Page Chat Row Actions (Right-Click on PC / Long-Press on Android) ═══ */
let rowMenuUid = null, rowLp = null, rowSwipe = null, rowLpAt = 0;
const cancelRowLP = () => {
  if (rowLp) {
    if (rowLp.r) rowLp.r.classList.remove('holding');
    clearTimeout(rowLp.t); rowLp = null;
  }
};
async function togglePinChat(uid) {
  if (!S.me || !uid) return;
  const ix = S.index.get(uid) || {};
  const next = ix.pinned ? null : TS;
  try {
    await db.ref('userChats/' + S.me.uid + '/' + uid + '/pinned').set(next);
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
    if (activeGroupProfileGid === uid) renderGroupProfileScreen(uid);
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
    if (activeGroupProfileGid === uid) renderGroupProfileScreen(uid);
    toast(next ? 'Chat pinned to top 📌' : 'Chat unpinned');
  } catch (e) { onDenied(e); toast('Couldn’t update pin.', true); }
}
function openRowChatMenu(uid) {
  if (!uid || !S.me) return;
  rowMenuUid = uid;
  const nm = nameOf(uid), grp = isGroup(uid), ix = S.index.get(uid) || {};
  $('#rc-title').textContent = nm;
  $('#rc-pin').textContent = ix.pinned ? 'Unpin from top' : 'Pin to top';
  $('#rc-profile').textContent = grp ? 'Group info & members' : 'View profile page';
  $('#rc-sub').textContent = grp ? 'Pin this group chat to the top or view group info & members.' : 'Pin this conversation to the top or open full profile page.';
  if ($('#rc-del')) {
    $('#rc-del').textContent = grp ? (isGroupAdmin(uid) ? 'Delete group' : 'Leave group') : 'Delete chat';
  }
  $('#rc-pin').textContent = ix.pinned ? 'Unpin from top' : 'Pin to top';
  $('#rc-profile').textContent = grp ? 'Group info & members' : 'View profile page';
  $('#rc-sub').textContent = grp ? 'Pin this group chat to the top or view group info & members.' : 'Pin this conversation to the top or open full profile page.';
  if ($('#rc-del')) {
    $('#rc-del').textContent = grp ? (isGroupAdmin(uid) ? 'Delete group' : 'Leave group') : 'Delete chat';
  }
  $('#dlg-row-chat').showModal();
}
async function confirmAndDeleteChat(uid) {
  if (!S.me || !uid) return;
  if (isGroup(uid)) {
    await handleGroupLeaveOrDelete(uid);
    return;
  }
  const nm = nameOf(uid);
  if (await ask('Delete chat with ' + nm + '?', 'This will permanently delete this conversation for both you and ' + firstName(nm) + '.', 'Delete chat')) {
    await deleteChatForBoth(uid);
  }
}
function beginRowGesture(r, cx, cy) {
  r.classList.add('holding');
  cancelRowLP();
  rowLp = {
    x: cx, y: cy, r,
    t: setTimeout(() => {
      r.classList.remove('holding');
      rowLp = null; rowSwipe = null; rowLpAt = Date.now();
      if (navigator.vibrate) navigator.vibrate(8);
      openRowChatMenu(r.dataset.uid);
    }, 420),
  };
  rowSwipe = { r, uid: r.dataset.uid, x: cx, y: cy, active: false, mode: '' };
}
function moveRowGesture(cx, cy, ev) {
  if (rowLp && Math.hypot(cx - rowLp.x, cy - rowLp.y) > 10) cancelRowLP();
  if (!rowSwipe) return;
  const dx = cx - rowSwipe.x, dy = cy - rowSwipe.y, adx = Math.abs(dx), ady = Math.abs(dy);
  if (!rowSwipe.active) {
    if (adx > 12 && ady < adx * 0.75) {
      rowSwipe.active = true;
      cancelRowLP();
      rowSwipe.r.classList.add('swiping');
    } else if (ady > 16) {
      rowSwipe = null;
      return;
    }
  }
  if (rowSwipe && rowSwipe.active) {
    if (ev && ev.cancelable) ev.preventDefault();
    const shift = (dx >= 0 ? 1 : -1) * Math.min(86, adx * 0.72);
    rowSwipe.r.style.transform = 'translateX(' + shift + 'px)';
    const nextMode = dx >= 48 ? 'del' : (dx <= -48 ? 'open' : '');
    if (nextMode !== rowSwipe.mode) {
      rowSwipe.mode = nextMode;
      rowSwipe.r.classList.toggle('dm-swipe-del', nextMode === 'del');
      rowSwipe.r.classList.toggle('dm-swipe-open', nextMode === 'open');
      if (nextMode && navigator.vibrate) navigator.vibrate(10);
    }
  }
}
function endRowGesture(trigger) {
  cancelRowLP();
  if (!rowSwipe) return;
  const { r, uid, active, mode } = rowSwipe;
  rowSwipe = null;
  r.classList.remove('swiping', 'dm-swipe-del', 'dm-swipe-open');
  r.style.transform = '';
  if (active) {
    rowLpAt = Date.now();
    if (trigger && mode === 'open') {
      nav('#/u/' + encodeURIComponent(uid));
    } else if (trigger && mode === 'del') {
      confirmAndDeleteChat(uid);
    }
  }
}
function bindChatRowHold(container, isResults) {
  const getChatRow = target => {
    if (target.closest('.pact')) return null;
    const r = target.closest('.row');
    if (!r || (isResults && r.dataset.kind !== 'chat')) return null;
    return r;
  };
  container.addEventListener('contextmenu', e => {
    const r = getChatRow(e.target);
    if (!r) return;
    e.preventDefault(); e.stopPropagation();
    openRowChatMenu(r.dataset.uid);
  });
  container.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    const r = getChatRow(e.target);
    if (r) beginRowGesture(r, e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  container.addEventListener('touchmove', e => {
    if (!e.touches.length) return;
    moveRowGesture(e.touches[0].clientX, e.touches[0].clientY, e);
  }, { passive: false });
  container.addEventListener('touchend', () => endRowGesture(true), { passive: true });
  container.addEventListener('touchcancel', () => endRowGesture(false), { passive: true });
  container.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const r = getChatRow(e.target);
    if (r) beginRowGesture(r, e.clientX, e.clientY);
  });
  container.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    moveRowGesture(e.clientX, e.clientY, e);
  });
  container.addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch') endRowGesture(true);
  }, { passive: true });
  container.addEventListener('pointercancel', () => endRowGesture(false), { passive: true });
  container.addEventListener('scroll', () => endRowGesture(false), { passive: true });
}
bindChatRowHold($('#list'), false);
bindChatRowHold($('#results'), true);

async function deleteChatForBoth(uid) {
  if (!S.me || !uid) return;
  const me = S.me.uid, cid = chatId(me, uid), base = 'chats/' + cid;
  if (S.cur && S.cur.uid === uid) {
    if (mobile() && location.hash.startsWith('#/u/')) back();
    else closeChat();
  }
  const up = {};
  up[base] = null;
  up['userChats/' + me + '/' + uid] = null;
  up['userChats/' + uid + '/' + me] = null;
  try {
    await db.ref().update(up);
    S.index.delete(uid);
    purged.delete(base);
    schedule(); paintTitle();
  } catch (e) {
    onDenied(e);
    toast('Couldn’t delete the chat.', true);
  }
}
$('#rc-x').addEventListener('click', () => $('#dlg-row-chat').close());
$('#rc-no').addEventListener('click', () => $('#dlg-row-chat').close());
$('#rc-pin').addEventListener('click', () => { const u = rowMenuUid; $('#dlg-row-chat').close(); if (u) togglePinChat(u); });
$('#rc-profile').addEventListener('click', () => {
  const u = rowMenuUid; $('#dlg-row-chat').close();
  if (!u) return;
  if (isGroup(u)) openGroupInfo(u); else openCard(u);
});
if ($('#rc-del')) {
  $('#rc-del').addEventListener('click', () => {
    const u = rowMenuUid; $('#dlg-row-chat').close();
    if (u) confirmAndDeleteChat(u);
  });
}
if ($('#rc-del')) {
  $('#rc-del').addEventListener('click', () => {
    const u = rowMenuUid; $('#dlg-row-chat').close();
    if (u) confirmAndDeleteChat(u);
  });
}

$('#list').addEventListener('click', e => {
  if (Date.now() - rowLpAt < 700) return;
  const r = e.target.closest('.row');
  if (r) nav('#/u/' + encodeURIComponent(r.dataset.uid));
});
$('#q').addEventListener('input', e => {
  S.q = e.target.value;
  if ($('#q-clear')) $('#q-clear').hidden = !S.q.length;
  lookupUser(); renderResults();
  lookupUser(); renderResults();
});
if ($('#q-clear')) {
  $('#q-clear').addEventListener('click', () => {
    $('#q').value = ''; S.q = ''; $('#q-clear').hidden = true;
    lookupUser(); renderResults();
    lookupUser(); renderResults();
  });
}
if ($('#fr-q-clear')) {
  $('#fr-q').addEventListener('input', e => {
    if ($('#fr-q-clear')) $('#fr-q-clear').hidden = !e.target.value.length;
  });
  $('#fr-q-clear').addEventListener('click', () => {
    $('#fr-q').value = ''; S.fq = ''; $('#fr-q-clear').hidden = true;
    paintPeople();
  });
}
$('#results').addEventListener('click', e => {
  if (Date.now() - rowLpAt < 700 || e.target.closest('.pact')) return;
  const r = e.target.closest('.row'); if (!r) return;
  if (r.dataset.kind === 'chat') nav('#/u/' + encodeURIComponent(r.dataset.uid)); else openCard(r.dataset.uid);
});

/* ═══ Find people · friend requests ═════════════════════════ */
const sentBusy = new Set();
function relOf(uid) {
  if (S.blocked.has(uid)) return 'blocked';
  if (S.contacts.has(uid)) return 'contact';
  if (S.incoming.has(uid)) return 'incoming';
  const st = S.sent.get(uid);
  return st ? 'sent:' + st : 'none';
}
function ensureSent(uid) {                      // did I already send this person a request?
  if (!S.me || S.sent.has(uid) || sentBusy.has(uid) || S.contacts.has(uid) || S.incoming.has(uid)) return;
  sentBusy.add(uid);
  db.ref('requests/' + uid + '/' + S.me.uid).once('value')
    .then(s => { const v = s.val(); S.sent.set(uid, v ? v.status : null); })
    .catch(() => S.sent.set(uid, null))
    .then(() => { sentBusy.delete(uid); refreshActions(uid); if (S.cur && S.cur.uid === uid) paintComposer(); });
}
function actionBtns(uid, big) {
  const rel = relOf(uid), out = [];
  const mk = (label, cls, fn) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pbtn ' + cls + (big ? ' lg' : ''); b.textContent = label;
    if (!fn) b.disabled = true;
    else b.addEventListener('click', ev => { ev.stopPropagation(); b.disabled = true; fn(uid); });
    return b;
  };
  if (rel === 'blocked') out.push(mk('Unblock', 'line', unblockUser));
  else if (rel === 'contact') { out.push(mk('Message', '', openChatWith)); if (big) out.push(mk('Remove friend', 'warnline', removeFriend)); }
  else if (rel === 'incoming') { out.push(mk('Accept', '', acceptReq)); out.push(mk('Decline', 'line', declineReq)); }
  else if (rel.startsWith('sent')) {            // a declined request looks the same to the sender
    out.push(mk('Requested', 'ghost', null));
    if (big && rel === 'sent:pending') out.push(mk('Cancel request', 'line', cancelRequest));
  } else out.push(mk('Add', '', sendRequest));
  return out;
}
function paintActions(box, uid, big) { box.replaceChildren(...actionBtns(uid, big)); }
function refreshActions(uid) {
  $$('.pact').forEach(b => { if (!uid || b.dataset.uid === uid) paintActions(b, b.dataset.uid, b.dataset.big === '1'); });
}
function openChatWith(uid) {
  if ($('#dlg-card').open) $('#dlg-card').close();
  nav('#/u/' + encodeURIComponent(uid));
}
async function sendRequest(uid, mutualFromConnect = false) {
  if (!uid || !S.me || uid === S.me.uid) return;
  watchUser(uid);
  if (S.contacts.has(uid)) {
    toast('Already connected with ' + firstName(nameOf(uid)) + '!');
    refreshActions(uid); if (S.cur && S.cur.uid === uid) paintComposer();
    return;
  }
  const me = S.me.uid;
  const myU = S.users.get(me) || {};
  if (mutualFromConnect) {
    S.incoming.set(uid, { ts: nowMs(), status: 'pending' });
    S.sent.set(uid, 'pending');
    db.ref('nfcTap/' + me).update({
      uid: me,
      username: myU.username || '',
      name: S.me.name || myU.name || '',
      targetUid: uid,
      ts: TS
    }).catch(() => {});
    try { await db.ref('requests/' + uid + '/' + me).remove(); } catch {}
    db.ref('requests/' + uid + '/' + me).set({ ts: TS, status: 'pending' }).catch(() => {});
    db.ref('requests/' + me + '/' + uid).set({ ts: TS, status: 'pending' }).catch(() => {});
    toast('Request sent to both you & ' + firstName(nameOf(uid)) + '!');
    paintReqs(); paintPeople(); refreshActions(uid);
    return;
  }
  if (S.incoming.has(uid)) {
    await acceptReq(uid);
    toast('Connected with ' + firstName(nameOf(uid)) + '!');
    return;
  }
  try {
    await db.ref('requests/' + uid + '/' + me).remove().catch(() => {});
    await db.ref('requests/' + uid + '/' + me).set({ ts: TS, status: 'pending' });
    S.sent.set(uid, 'pending');
    toast('Friend request sent to ' + firstName(nameOf(uid)) + '!');
  } catch {
    db.ref('nfcTap/' + me).update({
      uid: me,
      username: myU.username || '',
      name: S.me.name || myU.name || '',
      targetUid: uid,
      ts: TS
    }).catch(() => {});
    S.sent.set(uid, 'pending');
    toast('Friend request sent to ' + firstName(nameOf(uid)) + '!');
  }
async function sendRequest(uid, mutualFromConnect = false) {
  if (!uid || !S.me || uid === S.me.uid) return;
  watchUser(uid);
  if (S.contacts.has(uid)) {
    toast('Already connected with ' + firstName(nameOf(uid)) + '!');
    refreshActions(uid); if (S.cur && S.cur.uid === uid) paintComposer();
    return;
  }
  const me = S.me.uid;
  const myU = S.users.get(me) || {};
  if (mutualFromConnect) {
    S.incoming.set(uid, { ts: nowMs(), status: 'pending' });
    S.sent.set(uid, 'pending');
    db.ref('nfcTap/' + me).update({
      uid: me,
      username: myU.username || '',
      name: S.me.name || myU.name || '',
      targetUid: uid,
      ts: TS
    }).catch(() => {});
    try { await db.ref('requests/' + uid + '/' + me).remove(); } catch {}
    db.ref('requests/' + uid + '/' + me).set({ ts: TS, status: 'pending' }).catch(() => {});
    db.ref('requests/' + me + '/' + uid).set({ ts: TS, status: 'pending' }).catch(() => {});
    toast('Request sent to both you & ' + firstName(nameOf(uid)) + '!');
    paintReqs(); paintPeople(); refreshActions(uid);
    return;
  }
  if (S.incoming.has(uid)) {
    await acceptReq(uid);
    toast('Connected with ' + firstName(nameOf(uid)) + '!');
    return;
  }
  try {
    await db.ref('requests/' + uid + '/' + me).remove().catch(() => {});
    await db.ref('requests/' + uid + '/' + me).set({ ts: TS, status: 'pending' });
    S.sent.set(uid, 'pending');
    toast('Friend request sent to ' + firstName(nameOf(uid)) + '!');
  } catch {
    db.ref('nfcTap/' + me).update({
      uid: me,
      username: myU.username || '',
      name: S.me.name || myU.name || '',
      targetUid: uid,
      ts: TS
    }).catch(() => {});
    S.sent.set(uid, 'pending');
    toast('Friend request sent to ' + firstName(nameOf(uid)) + '!');
  }
  refreshActions(uid); if (S.cur && S.cur.uid === uid) paintComposer();
}
async function cancelRequest(uid) {
  try { await db.ref('requests/' + uid + '/' + S.me.uid).remove(); S.sent.set(uid, null); }
  catch (e) { onDenied(e); toast('Couldn’t cancel the request.', true); }
  refreshActions(uid); if (S.cur && S.cur.uid === uid) paintComposer();
}
async function acceptReq(uid) {
  const me = S.me.uid, up = {};
  watchUser(uid);
  watchUser(uid);
  S.accepting.add(uid);
  S.incoming.delete(uid); S.sent.set(uid, null); S.contacts.set(uid, nowMs());
  S.incoming.delete(uid); S.sent.set(uid, null); S.contacts.set(uid, nowMs());
  up['contacts/' + me + '/' + uid] = TS; up['contacts/' + uid + '/' + me] = TS; up['requests/' + me + '/' + uid] = null;
  try {
    await db.ref().update(up);
    db.ref('requests/' + uid + '/' + me).remove().catch(() => {});
  }
  try {
    await db.ref().update(up);
    db.ref('requests/' + uid + '/' + me).remove().catch(() => {});
  }
  catch (e) { S.accepting.delete(uid); onDenied(e); toast('Couldn’t accept the request.', true); }
  paintReqs(); paintPeople(); refreshActions(uid);
  paintReqs(); paintPeople(); refreshActions(uid);
}
async function declineReq(uid) {
  S.incoming.delete(uid);
  try { await db.ref('requests/' + S.me.uid + '/' + uid).remove(); }
async function declineReq(uid) {
  S.incoming.delete(uid);
  try { await db.ref('requests/' + S.me.uid + '/' + uid).remove(); }
  catch (e) { onDenied(e); toast('Couldn’t decline the request.', true); }
  paintReqs(); paintPeople(); refreshActions(uid);
  paintReqs(); paintPeople(); refreshActions(uid);
}

async function removeFriend(uid) {
  if (!(await ask('Remove ' + nameOf(uid) + ' from your friends?', 'You won’t be able to message each other until you add each other again.', 'Remove'))) { refreshActions(uid); return; }
  const me = S.me.uid, up = {};
  S.contacts.delete(uid);
  up['contacts/' + me + '/' + uid] = null; up['contacts/' + uid + '/' + me] = null; up['requests/' + me + '/' + uid] = null;
  try {
    await db.ref().update(up);
    db.ref('requests/' + uid + '/' + me).remove().catch(() => {});
  } catch (e) { onDenied(e); toast('Couldn’t remove them.', true); }
  paintPeople(); refreshActions(uid);
  S.contacts.delete(uid);
  up['contacts/' + me + '/' + uid] = null; up['contacts/' + uid + '/' + me] = null; up['requests/' + me + '/' + uid] = null;
  try {
    await db.ref().update(up);
    db.ref('requests/' + uid + '/' + me).remove().catch(() => {});
  } catch (e) { onDenied(e); toast('Couldn’t remove them.', true); }
  paintPeople(); refreshActions(uid);
}
function personRow(u, sub) {
  const r = document.createElement('div'); r.className = 'row'; r.dataset.uid = u.uid;
  const body = document.createElement('span'); body.className = 'rbody';
  const n = document.createElement('span'); n.className = 'rname'; paintName(n, u.uid);
  const s = document.createElement('span'); s.className = 'rprev'; s.textContent = sub;
  body.append(n, s);
  const act = document.createElement('span'); act.className = 'pact'; act.dataset.uid = u.uid;
  paintActions(act, u.uid, false);
  r.append(avw(u.uid, 52), body, act);
  return r;
}
/* ═══ Group Chats: Create Group, Add/Remove Members, Delete Group (Admin) ═══ */
let gcPhoto = null, curInfoGid = null;
function openGroupCreate() {
  if (!S.me) return;
  gcPhoto = null;
  $('#gc-av-prev').textContent = 'GP';
  $('#gc-name').value = '';
  $('#gc-bio').value = '';
  setMsg('#gc-err', '');
  const box = $('#gc-members'); box.textContent = '';
  const friends = [...S.contacts.keys()].map(id => S.users.get(id)).filter(u => u && !S.blocked.has(u.uid) && !S.disabled.has(u.uid))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  if (!friends.length) {
    const d = document.createElement('div'); d.className = 'empty'; d.style.padding = '20px';
    d.textContent = 'You can create the group now and add people by @username anytime.';
    box.appendChild(d);
  } else {
    friends.forEach(u => {
      const lbl = document.createElement('label'); lbl.className = 'grp-m-row';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = u.uid;
      const body = document.createElement('span'); body.className = 'rbody';
      const n = document.createElement('span'); n.className = 'rname'; n.style.fontSize = '14.5px'; paintName(n, u.uid);
      const s = document.createElement('span'); s.className = 'rprev'; s.style.fontSize = '12.5px'; s.textContent = '@' + (u.username || '');
      body.append(n, s);
      lbl.append(cb, avw(u.uid, 38), body);
      box.appendChild(lbl);
    });
  }
  $('#dlg-grp-create').showModal();
  $('#gc-name').focus();
}
$('#people-grp-btn').addEventListener('click', openGroupCreate);
$('#gc-x').addEventListener('click', () => $('#dlg-grp-create').close());
$('#gc-no').addEventListener('click', () => $('#dlg-grp-create').close());
$('#gc-av-btn').addEventListener('click', () => $('#gc-file').click());
$('#gc-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    gcPhoto = await toAvatar(f, 256);
    const av = $('#gc-av-prev'); av.textContent = '';
    const im = new Image(); im.src = gcPhoto; av.appendChild(im);
  } catch { toast('Couldn’t read that image.', true); }
});
$('#gc-go').addEventListener('click', async () => {
  if (!S.me) return;
  const name = $('#gc-name').value.trim(), bio = $('#gc-bio').value.trim();
  if (name.length < 2) { setMsg('#gc-err', 'Enter a group name (at least 2 characters).', 'bad'); return; }
  const btn = $('#gc-go'); btn.disabled = true; setMsg('#gc-err', '');
  const gid = 'g_' + db.ref('groups').push().key;
  const me = S.me.uid;
  const members = { [me]: 'admin' };
  $$('#gc-members input:checked').forEach(cb => { members[cb.value] = 'member'; });
  const gData = { name, owner: me, createdAt: TS, members };
  if (bio) gData.bio = bio;
  if (gcPhoto) gData.photo = gcPhoto;
  const sysKey = db.ref('chats/' + gid + '/messages').push().key;
  const preview = S.me.name + ' created group “' + name + '”';
  try {
    // 1. Write group metadata first so Firebase rules know the group members exist
    await db.ref('groups/' + gid).set(gData);
    // 2. Write initial system message & userChats entries for all members
    const up = {};
    up['chats/' + gid + '/messages/' + sysKey] = { uid: me, timestamp: TS, text: preview, sys: true };
    Object.keys(members).forEach(muid => {
      up['userChats/' + muid + '/' + gid] = { last: preview, ts: TS, from: me, senderName: firstName(S.me.name), unread: muid === me ? 0 : 1 };
    });
    await db.ref().update(up);
    watchGroup(gid);
    $('#dlg-grp-create').close();
    nav('#/u/' + encodeURIComponent(gid));
  } catch (e) {
    onDenied(e);
    setMsg('#gc-err', 'Couldn’t create group. Make sure the latest database.rules.json is published.', 'bad');
  } finally {
    btn.disabled = false;
  }
});

function isGroupAdmin(gid) {
  if (!S.me) return false;
  const g = S.groups.get(gid);
  if (!g) return S.isAdmin;
  return g.owner === S.me.uid || (g.members && g.members[S.me.uid] === 'admin') || S.isAdmin;
}
let giNameDirty = false, giBioDirty = false;
function renderGroupInfo(gid) {
  const g = S.groups.get(gid); if (!g || !S.me) return;
  curInfoGid = gid;
  const admin = isGroupAdmin(gid), members = g.members || {}, mUids = Object.keys(members);
  $('#gi-av').replaceChildren(avw(gid, 88));
  $('#gi-av-cam').hidden = !admin;
  $('#gi-photo-acts').hidden = !admin;
  $('#gi-photo-rm').hidden = !admin || !g.photo;
  $('#gi-edit-fields').hidden = !admin;
  $('#gi-add-open').hidden = !admin;
  $('#gi-name').textContent = g.name || 'Group Chat';
  const bioEl = $('#gi-bio');
  bioEl.textContent = g.bio || 'No group bio yet';
  $('#gi-count').textContent = mUids.length + (mUids.length === 1 ? ' member' : ' members');
  const hdrCnt = $('#gi-mem-hdr-cnt');
  if (hdrCnt) hdrCnt.textContent = '(' + mUids.length + ')';
  if (!giNameDirty && document.activeElement !== $('#gi-name-in')) {
    $('#gi-name-in').value = g.name || '';
    $('#gi-name-save').hidden = true;
  }
  if (!giBioDirty && document.activeElement !== $('#gi-bio-in')) {
    $('#gi-bio-in').value = g.bio || '';
    $('#gi-bio-save').hidden = true;
  }

  // Populate friend chips inside #dlg-grp-add
  const chips = $('#gi-friend-chips'); chips.textContent = '';
  if (admin) {
    const candidates = [...S.contacts.keys()].filter(u => !members[u] && !S.blocked.has(u) && !S.disabled.has(u));
    if (!candidates.length) {
      const sp = document.createElement('span'); sp.style.color = 'var(--muted)'; sp.style.fontSize = '13px';
      sp.textContent = 'All your friends are already in this group, or type a @username above.';
      chips.appendChild(sp);
    } else {
      candidates.forEach(u => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'pbtn line';
        b.style.height = '32px'; b.style.padding = '0 12px'; b.style.fontSize = '13px';
        b.textContent = '+ ' + nameOf(u);
        b.addEventListener('click', () => addPersonToGroup(gid, u));
        chips.appendChild(b);
      });
    }
  }

  const mBox = $('#gi-members'); mBox.textContent = '';
  mUids.sort((a, b) => (members[a] === 'admin' ? -1 : 1) - (members[b] === 'admin' ? -1 : 1) || nameOf(a).localeCompare(nameOf(b))).forEach(muid => {
    watchUser(muid);
    const row = document.createElement('div'); row.className = 'grp-m-row';
    const body = document.createElement('span'); body.className = 'rbody';
    const n = document.createElement('span'); n.className = 'rname'; n.style.fontSize = '14.5px'; paintName(n, muid);
    const uObj = S.users.get(muid) || {};
    const s = document.createElement('span'); s.className = 'rprev'; s.style.fontSize = '12.5px';
    s.textContent = (uObj.username ? '@' + uObj.username : '') + (isOnline(muid) ? ' · Online' : '');
    body.append(n, s);
    row.append(avw(muid, 38), body);
    if (members[muid] === 'admin' || g.owner === muid) {
      const pill = document.createElement('span'); pill.className = 'grp-role-pill';
      pill.textContent = g.owner === muid ? 'Owner' : 'Admin';
      row.appendChild(pill);
    }
    if (admin && muid !== S.me.uid && muid !== g.owner) {
      const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'pbtn warnline';
      rm.style.height = '28px'; rm.style.padding = '0 10px'; rm.style.fontSize = '12px';
      rm.textContent = 'Remove';
      rm.addEventListener('click', e => { e.stopPropagation(); removePersonFromGroup(gid, muid); });
      row.appendChild(rm);
    }
    row.addEventListener('click', () => { if (muid !== S.me.uid) { $('#dlg-grp-info').close(); openCard(muid); } });
    mBox.appendChild(row);
  });

  $('#gi-leave').hidden = g.owner === S.me.uid || !members[S.me.uid];
  $('#gi-del').hidden = !admin;
}
function closeGroupProfileScreen() {
  activeGroupProfileGid = null;
  const screen = $('#v-group-profile');
  if (screen) screen.hidden = true;
}
function closeGroupProfileScreen() {
  activeGroupProfileGid = null;
  const screen = $('#v-group-profile');
  if (screen) screen.hidden = true;
}
function openGroupInfo(gid) {
  if (!isGroup(gid) || !S.me) return;
  if (!isGroup(gid) || !S.me) return;
  giNameDirty = false; giBioDirty = false;
  curInfoGid = gid;
  activeGroupProfileGid = gid;
  closePicker();
  closeChatDropdown();
  closeUserProfileScreen();
  curInfoGid = gid;
  activeGroupProfileGid = gid;
  closePicker();
  closeChatDropdown();
  closeUserProfileScreen();
  watchGroup(gid);
  const screen = $('#v-group-profile');
  if (screen) screen.hidden = false;
  renderGroupProfileScreen(gid);
}
function renderGroupProfileScreen(gid) {
  if (!gid || activeGroupProfileGid !== gid || !S.me) return;
  const screen = $('#v-group-profile');
  if (!screen || screen.hidden) return;
  const g = S.groups.get(gid);
  if (!g) return;
  curInfoGid = gid;
  const admin = isGroupAdmin(gid);
  const members = g.members || {};
  const mUids = Object.keys(members);
  const isPinned = !!((S.index.get(gid) || {}).pinned);
  const is24h = (chatTtlModes.get(gid) || (S.cur && S.cur.uid === gid ? S.cur.ttlMode : 'permanent')) === '24h';

  if ($('#gp-add-top')) $('#gp-add-top').hidden = !admin;
  const avWrap = $('#gp-av-wrap');
  if (avWrap) {
    avWrap.textContent = '';
    const avEl = avw(gid, 110);
    avEl.addEventListener('click', () => {
      if (admin) $('#gi-file').click();
      else openPhoto(gid);
    });
    avWrap.appendChild(avEl);
    if (admin) {
      const camBtn = document.createElement('button');
      camBtn.type = 'button';
      camBtn.className = 'gp-cam-badge';
      camBtn.setAttribute('aria-label', 'Change group photo');
      camBtn.innerHTML = '<svg class="ic" style="width:15px;height:15px"><use href="#i-cam"/></svg>';
      camBtn.addEventListener('click', ev => { ev.stopPropagation(); $('#gi-file').click(); });
      avWrap.appendChild(camBtn);
    }
  }
  if ($('#gp-photo-acts')) $('#gp-photo-acts').hidden = !admin;
  if ($('#gp-photo-rm')) $('#gp-photo-rm').hidden = !admin || !g.photo;
  if ($('#gp-name')) $('#gp-name').textContent = g.name || 'Group Chat';
  if ($('#gp-badge-pill')) $('#gp-badge-pill').textContent = 'GROUP · ' + mUids.length + (mUids.length === 1 ? ' member' : ' members');

  // Quick Tiles
  const pinTile = $('#gp-tile-pin'), ttlTile = $('#gp-tile-ttl'), fourthTile = $('#gp-tile-fourth');
  if (pinTile) {
    pinTile.classList.toggle('active', isPinned);
    const sp = pinTile.querySelector('span');
    if (sp) sp.textContent = isPinned ? 'pinned' : 'pin';
  }
  if (ttlTile) {
    ttlTile.classList.toggle('active', is24h);
    const sp = ttlTile.querySelector('span');
    if (sp) sp.textContent = is24h ? '24h on' : '24h off';
  }
  if (fourthTile) {
    fourthTile.innerHTML = '<svg class="ic"><use href="' + (admin ? '#i-group-add' : '#i-image') + '"/></svg><span>' + (admin ? 'add' : 'photo') + '</span>';
  }

  // Admin Group Name Edit Card
  const nameCard = $('#gp-admin-name-card');
  if (nameCard) {
    nameCard.hidden = !admin;
    const nIn = $('#gp-name-in'), nSave = $('#gp-name-save');
    if (nIn && !giNameDirty && document.activeElement !== nIn) {
      nIn.value = g.name || '';
      if (nSave) nSave.hidden = true;
    }
  }

  // Options switches
  if ($('#gp-opt-pin-cb')) $('#gp-opt-pin-cb').checked = isPinned;
  if ($('#gp-opt-ttl-cb')) $('#gp-opt-ttl-cb').checked = is24h;
  if ($('#gp-opt-ttl-sub')) {
    $('#gp-opt-ttl-sub').textContent = is24h ? '24 hr timer · Auto-deletes after 24h' : 'Off · Messages stay permanently';
  }

  // Members list
  if ($('#gp-mem-hdr')) $('#gp-mem-hdr').textContent = 'MEMBERS (' + mUids.length + ')';
  if ($('#gp-add-inline')) $('#gp-add-inline').hidden = !admin;
  const mList = $('#gp-members-list');
  if (mList) {
    mList.textContent = '';
    const sorted = [...mUids].sort((a, b) => {
      const ra = (g.owner === a || members[a] === 'admin') ? 0 : 1;
      const rb = (g.owner === b || members[b] === 'admin') ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return nameOf(a).localeCompare(nameOf(b));
    });
    sorted.forEach(muid => {
      watchUser(muid);
      const row = document.createElement('div');
      row.className = 'grp-m-row';
      const body = document.createElement('span');
      body.className = 'rbody';
      const n = document.createElement('span');
      n.className = 'rname';
      n.style.fontSize = '15px';
      paintName(n, muid);
      const uObj = S.users.get(muid) || {};
      const on = isOnline(muid);
      const subTxt = (uObj.username ? '@' + uObj.username : '') + (on ? ' · Online' : '');
      body.appendChild(n);
      if (subTxt) {
        const s = document.createElement('span');
        s.className = 'rprev';
        s.style.fontSize = '12.5px';
        if (on) s.style.color = 'var(--online)';
        s.textContent = subTxt;
        body.appendChild(s);
      }
      row.append(avw(muid, 40), body);
      if (g.owner === muid || members[muid] === 'admin') {
        const pill = document.createElement('span');
        pill.className = 'grp-role-pill';
        pill.textContent = g.owner === muid ? 'Owner' : 'Admin';
        row.appendChild(pill);
      }
      if (admin && muid !== S.me.uid && muid !== g.owner) {
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'pbtn warnline';
        rm.style.cssText = 'height:28px;padding:0 10px;font-size:11.5px';
        rm.textContent = 'Remove';
        rm.addEventListener('click', ev => { ev.stopPropagation(); removePersonFromGroup(gid, muid); });
        row.appendChild(rm);
      }
      row.addEventListener('click', () => {
        if (muid !== S.me.uid) {
          closeGroupProfileScreen();
          openCard(muid);
        }
      });
      mList.appendChild(row);
    });
  }

  // Populate friend chips inside #dlg-grp-add
  const chips = $('#gi-friend-chips');
  if (chips && admin) {
    chips.textContent = '';
    const candidates = [...S.contacts.keys()].filter(u => !members[u] && !S.blocked.has(u) && !S.disabled.has(u));
    if (!candidates.length) {
      const sp = document.createElement('span'); sp.style.color = 'var(--muted)'; sp.style.fontSize = '13px';
      sp.textContent = 'All your friends are already in this group, or type a @username above.';
      chips.appendChild(sp);
    } else {
      candidates.forEach(u => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'pbtn line';
        b.style.cssText = 'height:32px;padding:0 12px;font-size:13px';
        b.textContent = '+ ' + nameOf(u);
        b.addEventListener('click', () => addPersonToGroup(gid, u));
        chips.appendChild(b);
      });
    }
  }

  if ($('#gp-leave-del-lbl')) {
    $('#gp-leave-del-lbl').textContent = admin ? 'Delete Group' : 'Leave Group';
  }
  const screen = $('#v-group-profile');
  if (screen) screen.hidden = false;
  renderGroupProfileScreen(gid);
}
function renderGroupProfileScreen(gid) {
  if (!gid || activeGroupProfileGid !== gid || !S.me) return;
  const screen = $('#v-group-profile');
  if (!screen || screen.hidden) return;
  const g = S.groups.get(gid);
  if (!g) return;
  curInfoGid = gid;
  const admin = isGroupAdmin(gid);
  const members = g.members || {};
  const mUids = Object.keys(members);
  const isPinned = !!((S.index.get(gid) || {}).pinned);
  const is24h = (chatTtlModes.get(gid) || (S.cur && S.cur.uid === gid ? S.cur.ttlMode : 'permanent')) === '24h';

  if ($('#gp-add-top')) $('#gp-add-top').hidden = !admin;
  const avWrap = $('#gp-av-wrap');
  if (avWrap) {
    avWrap.textContent = '';
    const avEl = avw(gid, 110);
    avEl.addEventListener('click', () => {
      if (admin) $('#gi-file').click();
      else openPhoto(gid);
    });
    avWrap.appendChild(avEl);
    if (admin) {
      const camBtn = document.createElement('button');
      camBtn.type = 'button';
      camBtn.className = 'gp-cam-badge';
      camBtn.setAttribute('aria-label', 'Change group photo');
      camBtn.innerHTML = '<svg class="ic" style="width:15px;height:15px"><use href="#i-cam"/></svg>';
      camBtn.addEventListener('click', ev => { ev.stopPropagation(); $('#gi-file').click(); });
      avWrap.appendChild(camBtn);
    }
  }
  if ($('#gp-photo-acts')) $('#gp-photo-acts').hidden = !admin;
  if ($('#gp-photo-rm')) $('#gp-photo-rm').hidden = !admin || !g.photo;
  if ($('#gp-name')) $('#gp-name').textContent = g.name || 'Group Chat';
  if ($('#gp-badge-pill')) $('#gp-badge-pill').textContent = 'GROUP · ' + mUids.length + (mUids.length === 1 ? ' member' : ' members');

  // Quick Tiles
  const pinTile = $('#gp-tile-pin'), ttlTile = $('#gp-tile-ttl'), fourthTile = $('#gp-tile-fourth');
  if (pinTile) {
    pinTile.classList.toggle('active', isPinned);
    const sp = pinTile.querySelector('span');
    if (sp) sp.textContent = isPinned ? 'pinned' : 'pin';
  }
  if (ttlTile) {
    ttlTile.classList.toggle('active', is24h);
    const sp = ttlTile.querySelector('span');
    if (sp) sp.textContent = is24h ? '24h on' : '24h off';
  }
  if (fourthTile) {
    fourthTile.innerHTML = '<svg class="ic"><use href="' + (admin ? '#i-group-add' : '#i-image') + '"/></svg><span>' + (admin ? 'add' : 'photo') + '</span>';
  }

  // Admin Group Name Edit Card
  const nameCard = $('#gp-admin-name-card');
  if (nameCard) {
    nameCard.hidden = !admin;
    const nIn = $('#gp-name-in'), nSave = $('#gp-name-save');
    if (nIn && !giNameDirty && document.activeElement !== nIn) {
      nIn.value = g.name || '';
      if (nSave) nSave.hidden = true;
    }
  }

  // Options switches
  if ($('#gp-opt-pin-cb')) $('#gp-opt-pin-cb').checked = isPinned;
  if ($('#gp-opt-ttl-cb')) $('#gp-opt-ttl-cb').checked = is24h;
  if ($('#gp-opt-ttl-sub')) {
    $('#gp-opt-ttl-sub').textContent = is24h ? '24 hr timer · Auto-deletes after 24h' : 'Off · Messages stay permanently';
  }

  // Members list
  if ($('#gp-mem-hdr')) $('#gp-mem-hdr').textContent = 'MEMBERS (' + mUids.length + ')';
  if ($('#gp-add-inline')) $('#gp-add-inline').hidden = !admin;
  const mList = $('#gp-members-list');
  if (mList) {
    mList.textContent = '';
    const sorted = [...mUids].sort((a, b) => {
      const ra = (g.owner === a || members[a] === 'admin') ? 0 : 1;
      const rb = (g.owner === b || members[b] === 'admin') ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return nameOf(a).localeCompare(nameOf(b));
    });
    sorted.forEach(muid => {
      watchUser(muid);
      const row = document.createElement('div');
      row.className = 'grp-m-row';
      const body = document.createElement('span');
      body.className = 'rbody';
      const n = document.createElement('span');
      n.className = 'rname';
      n.style.fontSize = '15px';
      paintName(n, muid);
      const uObj = S.users.get(muid) || {};
      const on = isOnline(muid);
      const subTxt = (uObj.username ? '@' + uObj.username : '') + (on ? ' · Online' : '');
      body.appendChild(n);
      if (subTxt) {
        const s = document.createElement('span');
        s.className = 'rprev';
        s.style.fontSize = '12.5px';
        if (on) s.style.color = 'var(--online)';
        s.textContent = subTxt;
        body.appendChild(s);
      }
      row.append(avw(muid, 40), body);
      if (g.owner === muid || members[muid] === 'admin') {
        const pill = document.createElement('span');
        pill.className = 'grp-role-pill';
        pill.textContent = g.owner === muid ? 'Owner' : 'Admin';
        row.appendChild(pill);
      }
      if (admin && muid !== S.me.uid && muid !== g.owner) {
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'pbtn warnline';
        rm.style.cssText = 'height:28px;padding:0 10px;font-size:11.5px';
        rm.textContent = 'Remove';
        rm.addEventListener('click', ev => { ev.stopPropagation(); removePersonFromGroup(gid, muid); });
        row.appendChild(rm);
      }
      row.addEventListener('click', () => {
        if (muid !== S.me.uid) {
          closeGroupProfileScreen();
          openCard(muid);
        }
      });
      mList.appendChild(row);
    });
  }

  // Populate friend chips inside #dlg-grp-add
  const chips = $('#gi-friend-chips');
  if (chips && admin) {
    chips.textContent = '';
    const candidates = [...S.contacts.keys()].filter(u => !members[u] && !S.blocked.has(u) && !S.disabled.has(u));
    if (!candidates.length) {
      const sp = document.createElement('span'); sp.style.color = 'var(--muted)'; sp.style.fontSize = '13px';
      sp.textContent = 'All your friends are already in this group, or type a @username above.';
      chips.appendChild(sp);
    } else {
      candidates.forEach(u => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'pbtn line';
        b.style.cssText = 'height:32px;padding:0 12px;font-size:13px';
        b.textContent = '+ ' + nameOf(u);
        b.addEventListener('click', () => addPersonToGroup(gid, u));
        chips.appendChild(b);
      });
    }
  }

  if ($('#gp-leave-del-lbl')) {
    $('#gp-leave-del-lbl').textContent = admin ? 'Delete Group' : 'Leave Group';
  }
}
$('#gi-x').addEventListener('click', () => $('#dlg-grp-info').close());
$('#gi-add-open').addEventListener('click', () => {
  if (!curInfoGid || !isGroupAdmin(curInfoGid)) return;
  $('#gi-add-un').value = '';
  renderGroupInfo(curInfoGid);
  $('#dlg-grp-add').showModal();
  $('#gi-add-un').focus();
});
$('#gia-x').addEventListener('click', () => $('#dlg-grp-add').close());
$('#gi-av-btn').addEventListener('click', () => { if (curInfoGid && isGroupAdmin(curInfoGid)) $('#gi-file').click(); });
$('#gi-photo-change').addEventListener('click', () => { if (curInfoGid && isGroupAdmin(curInfoGid)) $('#gi-file').click(); });
$('#gi-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f || !curInfoGid || !S.me) return;
  if (!/^image\//.test(f.type)) { toast('Choose an image file.', true); return; }
  try {
    const data = await toAvatar(f, 256);
    await db.ref('groups/' + curInfoGid + '/photo').set(data);
    const g = S.groups.get(curInfoGid);
    if (g) g.photo = data;
    refreshAvatars(curInfoGid);
    renderGroupInfo(curInfoGid);
    if (activeGroupProfileGid === curInfoGid) renderGroupProfileScreen(curInfoGid);
    if (activeGroupProfileGid === curInfoGid) renderGroupProfileScreen(curInfoGid);
    toast('Group photo updated');
  } catch (err) { onDenied(err); toast('Couldn’t update group photo.', true); }
});
$('#gi-photo-rm').addEventListener('click', async () => {
  if (!curInfoGid || !S.me) return;
  try {
    await db.ref('groups/' + curInfoGid + '/photo').remove();
    const g = S.groups.get(curInfoGid);
    if (g) delete g.photo;
    refreshAvatars(curInfoGid);
    renderGroupInfo(curInfoGid);
    if (activeGroupProfileGid === curInfoGid) renderGroupProfileScreen(curInfoGid);
    if (activeGroupProfileGid === curInfoGid) renderGroupProfileScreen(curInfoGid);
    toast('Group photo removed');
  } catch (err) { onDenied(err); toast('Couldn’t remove group photo.', true); }
});
$('#gi-name-in').addEventListener('input', () => {
  giNameDirty = true;
  const g = S.groups.get(curInfoGid) || {};
  const v = $('#gi-name-in').value.trim();
  $('#gi-name-save').hidden = v.length < 2 || v === (g.name || '');
});
async function saveGroupName() {
  if (!curInfoGid || !S.me) return;
  const name = $('#gi-name-in').value.trim().slice(0, 50);
  if (name.length < 2) { toast('Group name must be at least 2 characters.', true); return; }
  try {
    await db.ref('groups/' + curInfoGid + '/name').set(name);
    const g = S.groups.get(curInfoGid);
    if (g) g.name = name;
    giNameDirty = false;
    $('#gi-name-save').hidden = true;
    renderGroupInfo(curInfoGid);
    if (S.cur && S.cur.uid === curInfoGid) paintHeader();
    schedule();
    toast('Group name saved');
  } catch (err) { onDenied(err); toast('Couldn’t update group name.', true); }
}
$('#gi-name-save').addEventListener('click', saveGroupName);
$('#gi-name-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveGroupName(); } });
$('#gi-bio-in').addEventListener('input', () => {
  giBioDirty = true;
  const g = S.groups.get(curInfoGid) || {};
  const v = $('#gi-bio-in').value.trim();
  $('#gi-bio-save').hidden = v === (g.bio || '');
});
async function saveGroupBio() {
  if (!curInfoGid || !S.me) return;
  const bio = $('#gi-bio-in').value.trim().slice(0, 160);
  try {
    await db.ref('groups/' + curInfoGid + '/bio').set(bio ? bio : null);
    const g = S.groups.get(curInfoGid);
    if (g) { if (bio) g.bio = bio; else delete g.bio; }
    giBioDirty = false;
    $('#gi-bio-save').hidden = true;
    renderGroupInfo(curInfoGid);
    if (S.cur && S.cur.uid === curInfoGid) paintStatus();
    toast('Group bio saved');
  } catch (err) { onDenied(err); toast('Couldn’t save group bio.', true); }
}
$('#gi-bio-save').addEventListener('click', saveGroupBio);
$('#gi-bio-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveGroupBio(); } });
async function addPersonToGroup(gid, targetUid) {
  const g = S.groups.get(gid); if (!g || !S.me || !targetUid) return;
  if (g.members && g.members[targetUid]) { toast('Already in this group.'); return; }
  try {
    await db.ref('groups/' + gid + '/members/' + targetUid).set('member');
    const sysKey = db.ref('chats/' + gid + '/messages').push().key;
    const txt = firstName(S.me.name) + ' added ' + nameOf(targetUid);
    const up = {};
    up['chats/' + gid + '/messages/' + sysKey] = { uid: S.me.uid, timestamp: TS, text: txt, sys: true };
    up['userChats/' + targetUid + '/' + gid] = { last: txt, ts: TS, from: S.me.uid, senderName: firstName(S.me.name), unread: 1 };
    await db.ref().update(up);
    toast(nameOf(targetUid) + ' added to group');
  } catch (e) { onDenied(e); toast('Couldn’t add member.', true); }
}
$('#gi-add-btn').addEventListener('click', async () => {
  const raw = $('#gi-add-un').value.trim().replace(/^@/, '').toLowerCase();
  if (!raw || !curInfoGid) return;
  if (!UN_RE.test(raw)) { toast('Enter a valid @username.', true); return; }
  try {
    const uid = (await db.ref('usernames/' + raw).once('value')).val();
    if (!uid) { toast('No user found with @' + raw, true); return; }
    $('#gi-add-un').value = '';
    watchUser(uid);
    await addPersonToGroup(curInfoGid, uid);
  } catch (e) { onDenied(e); toast('Couldn’t look up username.', true); }
});
async function removePersonFromGroup(gid, targetUid) {
  const g = S.groups.get(gid); if (!g || !S.me) return;
  try {
    const up = {};
    up['groups/' + gid + '/members/' + targetUid] = null;
    up['userChats/' + targetUid + '/' + gid] = null;
    await db.ref().update(up);
    toast('Removed ' + nameOf(targetUid));
  } catch (e) { onDenied(e); toast('Couldn’t remove member.', true); }
}
async function handleGroupLeaveOrDelete(gid) {
  const g = S.groups.get(gid); if (!g || !S.me) return;
  const admin = isGroupAdmin(gid);
  if (admin) {
    if (!(await ask('Delete group “' + g.name + '”?', 'This permanently deletes the group and its messages for all members.', 'Delete Group'))) return;
    const up = {};
    Object.keys(g.members || {}).forEach(muid => { up['userChats/' + muid + '/' + gid] = null; });
    up['chats/' + gid] = null;
    up['groups/' + gid] = null;
    try {
      await db.ref().update(up);
      S.groups.delete(gid); S.index.delete(gid);
      if ($('#dlg-grp-info').open) $('#dlg-grp-info').close();
      if (S.cur && S.cur.uid === gid) { if (mobile()) back(); else closeChat(); }
      schedule();
    } catch (e) { onDenied(e); toast('Couldn’t delete group.', true); }
  } else {
    if (!(await ask('Leave “' + g.name + '”?', 'You won’t receive new messages from this group unless an admin adds you back.', 'Leave Group'))) return;
    try {
      const up = {};
      up['groups/' + gid + '/members/' + S.me.uid] = null;
      up['userChats/' + S.me.uid + '/' + gid] = null;
      await db.ref().update(up);
      S.index.delete(gid);
      if ($('#dlg-grp-info').open) $('#dlg-grp-info').close();
      if (S.cur && S.cur.uid === gid) { if (mobile()) back(); else closeChat(); }
      schedule();
    } catch (e) { onDenied(e); toast('Couldn’t leave group.', true); }
  }
}
$('#gi-leave').addEventListener('click', () => { if (curInfoGid) handleGroupLeaveOrDelete(curInfoGid); });
$('#gi-del').addEventListener('click', () => { if (curInfoGid) handleGroupLeaveOrDelete(curInfoGid); });
if ($('#gp-back')) $('#gp-back').addEventListener('click', () => { triggerSingleTouchHaptic(8); closeGroupProfileScreen(); });
if ($('#gp-add-top')) $('#gp-add-top').addEventListener('click', () => {
  if (!activeGroupProfileGid || !isGroupAdmin(activeGroupProfileGid)) return;
  $('#gi-add-un').value = '';
  renderGroupProfileScreen(activeGroupProfileGid);
  $('#dlg-grp-add').showModal();
});
if ($('#gp-add-inline')) $('#gp-add-inline').addEventListener('click', () => {
  if (!activeGroupProfileGid || !isGroupAdmin(activeGroupProfileGid)) return;
  $('#gi-add-un').value = '';
  renderGroupProfileScreen(activeGroupProfileGid);
  $('#dlg-grp-add').showModal();
});
if ($('#gp-photo-change')) $('#gp-photo-change').addEventListener('click', () => { if (activeGroupProfileGid && isGroupAdmin(activeGroupProfileGid)) $('#gi-file').click(); });
if ($('#gp-photo-rm')) $('#gp-photo-rm').addEventListener('click', () => { if (activeGroupProfileGid && isGroupAdmin(activeGroupProfileGid)) $('#gi-photo-rm').click(); });
if ($('#gp-tile-msg')) $('#gp-tile-msg').addEventListener('click', () => { const g = activeGroupProfileGid; closeGroupProfileScreen(); if (g) nav('#/u/' + encodeURIComponent(g)); });
if ($('#gp-tile-pin')) $('#gp-tile-pin').addEventListener('click', () => { if (activeGroupProfileGid) togglePinChat(activeGroupProfileGid); });
if ($('#gp-tile-ttl')) $('#gp-tile-ttl').addEventListener('click', () => { if (activeGroupProfileGid) toggleChatTtlModeForPeer(activeGroupProfileGid); });
if ($('#gp-tile-fourth')) $('#gp-tile-fourth').addEventListener('click', () => {
  if (!activeGroupProfileGid) return;
  if (isGroupAdmin(activeGroupProfileGid)) {
    $('#gi-add-un').value = '';
    renderGroupProfileScreen(activeGroupProfileGid);
    $('#dlg-grp-add').showModal();
  } else {
    openPhoto(activeGroupProfileGid);
  }
});
if ($('#gp-name-in')) {
  $('#gp-name-in').addEventListener('input', () => {
    giNameDirty = true;
    const g = S.groups.get(activeGroupProfileGid) || {};
    const v = $('#gp-name-in').value.trim();
    if ($('#gp-name-save')) $('#gp-name-save').hidden = v.length < 2 || v === (g.name || '');
  });
  $('#gp-name-in').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); if ($('#gp-name-save') && !$('#gp-name-save').hidden) $('#gp-name-save').click(); }
  });
}
if ($('#gp-name-save')) {
  $('#gp-name-save').addEventListener('click', async () => {
    if (!activeGroupProfileGid || !S.me) return;
    const name = $('#gp-name-in').value.trim().slice(0, 50);
    if (name.length < 2) return;
    try {
      await db.ref('groups/' + activeGroupProfileGid + '/name').set(name);
      const g = S.groups.get(activeGroupProfileGid);
      if (g) g.name = name;
      giNameDirty = false;
      $('#gp-name-save').hidden = true;
      renderGroupProfileScreen(activeGroupProfileGid);
      if (S.cur && S.cur.uid === activeGroupProfileGid) paintHeader();
      schedule();
      toast('Group name saved');
    } catch (e) { onDenied(e); toast('Couldn’t update group name.', true); }
  });
}
if ($('#gp-opt-pin-row')) $('#gp-opt-pin-row').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  if (activeGroupProfileGid) togglePinChat(activeGroupProfileGid);
});
if ($('#gp-opt-pin-cb')) $('#gp-opt-pin-cb').addEventListener('change', () => { if (activeGroupProfileGid) togglePinChat(activeGroupProfileGid); });
if ($('#gp-opt-ttl-row')) $('#gp-opt-ttl-row').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  if (activeGroupProfileGid) toggleChatTtlModeForPeer(activeGroupProfileGid);
});
if ($('#gp-opt-ttl-cb')) $('#gp-opt-ttl-cb').addEventListener('change', () => { if (activeGroupProfileGid) toggleChatTtlModeForPeer(activeGroupProfileGid); });
if ($('#gp-leave-del-row')) $('#gp-leave-del-row').addEventListener('click', async () => {
  if (activeGroupProfileGid) {
    const gid = activeGroupProfileGid;
    await handleGroupLeaveOrDelete(gid);
    if (!S.groups.has(gid) || !S.index.has(gid)) closeGroupProfileScreen();
  }
});

/* ── Req 1: Full Separate Apple Messages-Style UserProfileScreen (#v-user-profile) ── */
if ($('#gp-back')) $('#gp-back').addEventListener('click', () => { triggerSingleTouchHaptic(8); closeGroupProfileScreen(); });
if ($('#gp-add-top')) $('#gp-add-top').addEventListener('click', () => {
  if (!activeGroupProfileGid || !isGroupAdmin(activeGroupProfileGid)) return;
  $('#gi-add-un').value = '';
  renderGroupProfileScreen(activeGroupProfileGid);
  $('#dlg-grp-add').showModal();
});
if ($('#gp-add-inline')) $('#gp-add-inline').addEventListener('click', () => {
  if (!activeGroupProfileGid || !isGroupAdmin(activeGroupProfileGid)) return;
  $('#gi-add-un').value = '';
  renderGroupProfileScreen(activeGroupProfileGid);
  $('#dlg-grp-add').showModal();
});
if ($('#gp-photo-change')) $('#gp-photo-change').addEventListener('click', () => { if (activeGroupProfileGid && isGroupAdmin(activeGroupProfileGid)) $('#gi-file').click(); });
if ($('#gp-photo-rm')) $('#gp-photo-rm').addEventListener('click', () => { if (activeGroupProfileGid && isGroupAdmin(activeGroupProfileGid)) $('#gi-photo-rm').click(); });
if ($('#gp-tile-msg')) $('#gp-tile-msg').addEventListener('click', () => { const g = activeGroupProfileGid; closeGroupProfileScreen(); if (g) nav('#/u/' + encodeURIComponent(g)); });
if ($('#gp-tile-pin')) $('#gp-tile-pin').addEventListener('click', () => { if (activeGroupProfileGid) togglePinChat(activeGroupProfileGid); });
if ($('#gp-tile-ttl')) $('#gp-tile-ttl').addEventListener('click', () => { if (activeGroupProfileGid) toggleChatTtlModeForPeer(activeGroupProfileGid); });
if ($('#gp-tile-fourth')) $('#gp-tile-fourth').addEventListener('click', () => {
  if (!activeGroupProfileGid) return;
  if (isGroupAdmin(activeGroupProfileGid)) {
    $('#gi-add-un').value = '';
    renderGroupProfileScreen(activeGroupProfileGid);
    $('#dlg-grp-add').showModal();
  } else {
    openPhoto(activeGroupProfileGid);
  }
});
if ($('#gp-name-in')) {
  $('#gp-name-in').addEventListener('input', () => {
    giNameDirty = true;
    const g = S.groups.get(activeGroupProfileGid) || {};
    const v = $('#gp-name-in').value.trim();
    if ($('#gp-name-save')) $('#gp-name-save').hidden = v.length < 2 || v === (g.name || '');
  });
  $('#gp-name-in').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); if ($('#gp-name-save') && !$('#gp-name-save').hidden) $('#gp-name-save').click(); }
  });
}
if ($('#gp-name-save')) {
  $('#gp-name-save').addEventListener('click', async () => {
    if (!activeGroupProfileGid || !S.me) return;
    const name = $('#gp-name-in').value.trim().slice(0, 50);
    if (name.length < 2) return;
    try {
      await db.ref('groups/' + activeGroupProfileGid + '/name').set(name);
      const g = S.groups.get(activeGroupProfileGid);
      if (g) g.name = name;
      giNameDirty = false;
      $('#gp-name-save').hidden = true;
      renderGroupProfileScreen(activeGroupProfileGid);
      if (S.cur && S.cur.uid === activeGroupProfileGid) paintHeader();
      schedule();
      toast('Group name saved');
    } catch (e) { onDenied(e); toast('Couldn’t update group name.', true); }
  });
}
if ($('#gp-opt-pin-row')) $('#gp-opt-pin-row').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  if (activeGroupProfileGid) togglePinChat(activeGroupProfileGid);
});
if ($('#gp-opt-pin-cb')) $('#gp-opt-pin-cb').addEventListener('change', () => { if (activeGroupProfileGid) togglePinChat(activeGroupProfileGid); });
if ($('#gp-opt-ttl-row')) $('#gp-opt-ttl-row').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  if (activeGroupProfileGid) toggleChatTtlModeForPeer(activeGroupProfileGid);
});
if ($('#gp-opt-ttl-cb')) $('#gp-opt-ttl-cb').addEventListener('change', () => { if (activeGroupProfileGid) toggleChatTtlModeForPeer(activeGroupProfileGid); });
if ($('#gp-leave-del-row')) $('#gp-leave-del-row').addEventListener('click', async () => {
  if (activeGroupProfileGid) {
    const gid = activeGroupProfileGid;
    await handleGroupLeaveOrDelete(gid);
    if (!S.groups.has(gid) || !S.index.has(gid)) closeGroupProfileScreen();
  }
});

/* ── Req 1: Full Separate Apple Messages-Style UserProfileScreen (#v-user-profile) ── */
function seenLine(p) { return p ? (p.online ? 'Online' : (p.lastSeen ? 'Last seen ' + seenText(p.lastSeen) : '')) : ''; }
function closeUserProfileScreen() {
  activeProfileUid = null;
  activeProfileHeartGlow = false;
  const screen = $('#v-user-profile');
  if (screen) screen.hidden = true;
}
function openCard(uid, heartGlow = false) {
  if (!uid || !S.me) return;
  if (isGroup(uid)) { openGroupInfo(uid); return; }
  closePicker();
  closeChatDropdown();
  closeGroupProfileScreen();
  activeProfileUid = uid;
  activeProfileHeartGlow = !!heartGlow;
  watchUser(uid);
  watchPresence(uid);
  watchStatus(uid);
  ensureSent(uid);
  if (!S.contacts.has(uid)) {
    db.ref('presencePub/' + uid).once('value').then(s => {
      if (s.val()) S.presencePub.set(uid, s.val());
      if (activeProfileUid === uid) renderUserProfileScreen(uid);
    }).catch(() => {});
  }
  const screen = $('#v-user-profile');
  if (screen) screen.hidden = false;
  renderUserProfileScreen(uid);
}
function renderUserProfileScreen(uid) {
  if (!uid || activeProfileUid !== uid || !S.me) return;
  const screen = $('#v-user-profile');
  if (!screen || screen.hidden) return;
  const u = S.users.get(uid) || { uid };
function closeUserProfileScreen() {
  activeProfileUid = null;
  activeProfileHeartGlow = false;
  const screen = $('#v-user-profile');
  if (screen) screen.hidden = true;
}
function openCard(uid, heartGlow = false) {
  if (!uid || !S.me) return;
  if (isGroup(uid)) { openGroupInfo(uid); return; }
  closePicker();
  closeChatDropdown();
  closeGroupProfileScreen();
  activeProfileUid = uid;
  activeProfileHeartGlow = !!heartGlow;
  watchUser(uid);
  watchPresence(uid);
  watchStatus(uid);
  ensureSent(uid);
  if (!S.contacts.has(uid)) {
    db.ref('presencePub/' + uid).once('value').then(s => {
      if (s.val()) S.presencePub.set(uid, s.val());
      if (activeProfileUid === uid) renderUserProfileScreen(uid);
    }).catch(() => {});
  }
  const screen = $('#v-user-profile');
  if (screen) screen.hidden = false;
  renderUserProfileScreen(uid);
}
function renderUserProfileScreen(uid) {
  if (!uid || activeProfileUid !== uid || !S.me) return;
  const screen = $('#v-user-profile');
  if (!screen || screen.hidden) return;
  const u = S.users.get(uid) || { uid };
  const stTxt = activeStatusText(uid);
  const stObj = S.statuses.get(uid);
  const hasActiveSt = !!(stObj && stObj.ts && !expiredStatus(stObj.ts));
  const stMeta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const inDm = !!(S.cur && S.cur.uid === uid && (S.cur.partnerInChat || S.cur.typing));
  const pres = S.contacts.has(uid) ? S.presence.get(uid) : (S.presence.get(uid) || S.presencePub.get(uid));
  const online = !!(inDm || (pres && pres.online));
  const rel = relOf(uid);
  const isBlocked = S.blocked.has(uid);
  const isPinned = !!((S.index.get(uid) || {}).pinned);
  const cid = chatId(S.me.uid, uid);
  const is24h = (chatTtlModes.get(cid) || (S.cur && S.cur.uid === uid ? S.cur.ttlMode : 'permanent')) === '24h';

  const avWrap = $('#up-av-wrap');
  if (avWrap) {
    avWrap.textContent = '';
    avWrap.classList.toggle('online-glow', online && !activeProfileHeartGlow);
    avWrap.classList.toggle('heart-glow', !!activeProfileHeartGlow);
    avWrap.classList.toggle('has-note', !!stTxt);
    if (stTxt) {
      const hb = document.createElement('button');
      hb.type = 'button';
      hb.className = 'prof-st-bubble lg-bubble';
      hb.textContent = stTxt.replace(/^💭\s*/, '').trim();
      hb.addEventListener('click', ev => {
        ev.stopPropagation();
        if (hasActiveSt) openStatusView(uid);
      });
      avWrap.appendChild(hb);
    }
    const avEl = avw(uid, 110);
    avEl.addEventListener('click', () => openPhoto(uid));
    avWrap.appendChild(avEl);
  }

  paintName($('#up-name'), uid);
  $('#up-un').textContent = '@' + (u.username || 'member');

  // Show ONLY "Online" when online, OR "Last seen ..." when offline (never both together!)
  const seenPill = $('#up-seen-pill');
  if (seenPill) {
    seenPill.textContent = '';
    const labelTxt = online
      ? 'Online'
      : (pres && pres.lastSeen ? 'Last seen ' + seenText(pres.lastSeen) : '');
    seenPill.hidden = !labelTxt;
    seenPill.classList.toggle('online', online);
    if (labelTxt) {
      if (online) {
        const dot = document.createElement('span');
        dot.className = 'up-seen-dot';
        seenPill.appendChild(dot);
      }
      seenPill.appendChild(document.createTextNode(labelTxt));
    }
  }

  // Quick Tiles
  const pinTile = $('#up-tile-pin'), ttlTile = $('#up-tile-ttl');
  if (pinTile) {
    pinTile.classList.toggle('active', isPinned);
    const sp = pinTile.querySelector('span');
    if (sp) sp.textContent = isPinned ? 'pinned' : 'pin';
  }
  if (ttlTile) {
    ttlTile.classList.toggle('active', is24h);
    const sp = ttlTile.querySelector('span');
    if (sp) sp.textContent = is24h ? '24h on' : '24h off';
  }

  // Active Status Card
  const stCard = $('#up-status-card');
  if (stCard) {
    stCard.hidden = !hasActiveSt;
    if (hasActiveSt) {
      $('#up-status-time').textContent = seenText(stObj.ts);
      $('#up-status-txt').textContent = stObj.type === 'image' ? 'Shared a status photo · Tap to view' : stObj.text;
      const isLiked = !!(stMeta.likes && stMeta.likes[S.me.uid]);
      const likesCnt = Object.values(stMeta.likes || {}).filter(Boolean).length;
      const likePill = $('#up-status-like');
      if (likePill) {
        likePill.classList.toggle('liked', isLiked);
        likePill.textContent = '💜 ' + (likesCnt > 0 ? likesCnt : (isLiked ? 'Liked' : 'Like'));
      }
      const cList = $('#up-cmt-list');
      if (cList) {
        cList.textContent = '';
        const recent = (stMeta.comments || []).slice(-3);
        cList.hidden = !recent.length;
        recent.forEach(c => {
          const d = document.createElement('div');
          d.textContent = (c.name || nameOf(c.uid)) + ': ' + c.text;
          cList.appendChild(d);
        });
      }
    }
  }

  // Connection Actions Card
  const connBox = $('#up-conn-btns');
  if (connBox) {
    connBox.textContent = '';
    const mkBtn = (lbl, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pbtn ' + cls;
      b.textContent = lbl;
      if (!fn) b.disabled = true;
      else b.addEventListener('click', () => fn(uid));
      return b;
    };
    if (rel === 'blocked') {
      connBox.appendChild(mkBtn('Unblock ' + firstName(nameOf(uid)), 'line', unblockUser));
    } else if (rel === 'contact') {
      connBox.appendChild(mkBtn('Send Message', '', uId => { closeUserProfileScreen(); nav('#/u/' + encodeURIComponent(uId)); }));
      connBox.appendChild(mkBtn('Remove Friend', 'warnline', removeFriend));
    } else if (rel === 'incoming') {
      connBox.appendChild(mkBtn('Accept', '', acceptReq));
      connBox.appendChild(mkBtn('Decline', 'line', declineReq));
    } else if (rel.startsWith('sent')) {
      connBox.appendChild(mkBtn('Request Sent', 'ghost', null));
      if (rel === 'sent:pending') connBox.appendChild(mkBtn('Cancel Request', 'line', cancelRequest));
    } else {
      connBox.appendChild(mkBtn('Add Friend', '', sendRequest));
    }
  }

  // Chat Options Switches
  if ($('#up-opt-pin-cb')) $('#up-opt-pin-cb').checked = isPinned;
  if ($('#up-opt-ttl-cb')) $('#up-opt-ttl-cb').checked = is24h;
  if ($('#up-opt-ttl-sub')) {
    $('#up-opt-ttl-sub').textContent = is24h ? '24 hr timer · Auto-deletes after 24h' : 'Off · Messages stay permanently';
  }

  // Danger Card
  const blkLbl = $('#up-opt-block-lbl');
  if (blkLbl) {
    blkLbl.textContent = (isBlocked ? 'Unblock ' : 'Block ') + firstName(nameOf(uid));
    blkLbl.style.color = isBlocked ? 'var(--accent-text)' : 'var(--danger)';
  }
}

if ($('#up-back')) $('#up-back').addEventListener('click', () => { triggerSingleTouchHaptic(8); closeUserProfileScreen(); });
if ($('#up-tile-msg')) $('#up-tile-msg').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) nav('#/u/' + encodeURIComponent(u)); });
if ($('#up-tile-pin')) $('#up-tile-pin').addEventListener('click', () => { if (activeProfileUid) togglePinChat(activeProfileUid); });
if ($('#up-tile-ttl')) $('#up-tile-ttl').addEventListener('click', () => { if (activeProfileUid) toggleChatTtlModeForPeer(activeProfileUid); });
if ($('#up-tile-photo')) $('#up-tile-photo').addEventListener('click', () => { if (activeProfileUid) openPhoto(activeProfileUid); });
if ($('#up-status-box')) $('#up-status-box').addEventListener('click', e => {
  if (e.target.closest('#up-status-like')) return;
  if (activeProfileUid && S.statuses.has(activeProfileUid)) openStatusView(activeProfileUid);
});
if ($('#up-status-like')) $('#up-status-like').addEventListener('click', e => {
  e.stopPropagation();
  if (activeProfileUid) toggleStatusLike(activeProfileUid);
});
if ($('#up-cmt-send')) {
  const sendUpCmt = async () => {
    const inp = $('#up-cmt-in');
    const txt = inp ? inp.value.trim() : '';
    if (!txt || !activeProfileUid) return;
    inp.value = '';
    await addStatusComment(activeProfileUid, txt, true);
  };
  $('#up-cmt-send').addEventListener('click', sendUpCmt);
  if ($('#up-cmt-in')) $('#up-cmt-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendUpCmt(); } });
}
if ($('#up-opt-pin-row')) $('#up-opt-pin-row').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  if (activeProfileUid) togglePinChat(activeProfileUid);
});
if ($('#up-opt-pin-cb')) $('#up-opt-pin-cb').addEventListener('change', () => { if (activeProfileUid) togglePinChat(activeProfileUid); });
if ($('#up-opt-ttl-row')) $('#up-opt-ttl-row').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  if (activeProfileUid) toggleChatTtlModeForPeer(activeProfileUid);
});
if ($('#up-opt-ttl-cb')) $('#up-opt-ttl-cb').addEventListener('change', () => { if (activeProfileUid) toggleChatTtlModeForPeer(activeProfileUid); });
if ($('#up-opt-del-row')) $('#up-opt-del-row').addEventListener('click', async () => {
  const u = activeProfileUid; if (!u) return;
  if (await ask('Delete chat with ' + nameOf(u) + '?', 'This will permanently clear all messages in this chat for both you and ' + firstName(nameOf(u)) + '.', 'Delete chat')) {
    await deleteChatForBoth(u);
    closeUserProfileScreen();
  }
});
if ($('#up-opt-block-row')) $('#up-opt-block-row').addEventListener('click', async () => {
  const u = activeProfileUid; if (!u) return;
  if (S.blocked.has(u)) { await unblockUser(u); renderUserProfileScreen(u); return; }
  if (await ask('Block ' + nameOf(u) + '?', 'They won’t be able to message you or send you requests, and they won’t see your photo, last seen or online status.', 'Block')) {
    await blockUser(u);
    renderUserProfileScreen(u);
  }
});
  const stObj = S.statuses.get(uid);
  const hasActiveSt = !!(stObj && stObj.ts && !expiredStatus(stObj.ts));
  const stMeta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const inDm = !!(S.cur && S.cur.uid === uid && (S.cur.partnerInChat || S.cur.typing));
  const pres = S.contacts.has(uid) ? S.presence.get(uid) : (S.presence.get(uid) || S.presencePub.get(uid));
  const online = !!(inDm || (pres && pres.online));
  const rel = relOf(uid);
  const isBlocked = S.blocked.has(uid);
  const isPinned = !!((S.index.get(uid) || {}).pinned);
  const cid = chatId(S.me.uid, uid);
  const is24h = (chatTtlModes.get(cid) || (S.cur && S.cur.uid === uid ? S.cur.ttlMode : 'permanent')) === '24h';

  const avWrap = $('#up-av-wrap');
  if (avWrap) {
    avWrap.textContent = '';
    avWrap.classList.toggle('online-glow', online && !activeProfileHeartGlow);
    avWrap.classList.toggle('heart-glow', !!activeProfileHeartGlow);
    avWrap.classList.toggle('has-note', !!stTxt);
    if (stTxt) {
      const hb = document.createElement('button');
      hb.type = 'button';
      hb.className = 'prof-st-bubble lg-bubble';
      hb.textContent = stTxt.replace(/^💭\s*/, '').trim();
      hb.addEventListener('click', ev => {
        ev.stopPropagation();
        if (hasActiveSt) openStatusView(uid);
      });
      avWrap.appendChild(hb);
    }
    const avEl = avw(uid, 110);
    avEl.addEventListener('click', () => openPhoto(uid));
    avWrap.appendChild(avEl);
  }

  paintName($('#up-name'), uid);
  $('#up-un').textContent = '@' + (u.username || 'member');

  // Show ONLY "Online" when online, OR "Last seen ..." when offline (never both together!)
  const seenPill = $('#up-seen-pill');
  if (seenPill) {
    seenPill.textContent = '';
    const labelTxt = online
      ? 'Online'
      : (pres && pres.lastSeen ? 'Last seen ' + seenText(pres.lastSeen) : '');
    seenPill.hidden = !labelTxt;
    seenPill.classList.toggle('online', online);
    if (labelTxt) {
      if (online) {
        const dot = document.createElement('span');
        dot.className = 'up-seen-dot';
        seenPill.appendChild(dot);
      }
      seenPill.appendChild(document.createTextNode(labelTxt));
    }
  }

  // Quick Tiles
  const pinTile = $('#up-tile-pin'), ttlTile = $('#up-tile-ttl');
  if (pinTile) {
    pinTile.classList.toggle('active', isPinned);
    const sp = pinTile.querySelector('span');
    if (sp) sp.textContent = isPinned ? 'pinned' : 'pin';
  }
  if (ttlTile) {
    ttlTile.classList.toggle('active', is24h);
    const sp = ttlTile.querySelector('span');
    if (sp) sp.textContent = is24h ? '24h on' : '24h off';
  }

  // Active Status Card
  const stCard = $('#up-status-card');
  if (stCard) {
    stCard.hidden = !hasActiveSt;
    if (hasActiveSt) {
      $('#up-status-time').textContent = seenText(stObj.ts);
      $('#up-status-txt').textContent = stObj.type === 'image' ? 'Shared a status photo · Tap to view' : stObj.text;
      const isLiked = !!(stMeta.likes && stMeta.likes[S.me.uid]);
      const likesCnt = Object.values(stMeta.likes || {}).filter(Boolean).length;
      const likePill = $('#up-status-like');
      if (likePill) {
        likePill.classList.toggle('liked', isLiked);
        likePill.textContent = '💜 ' + (likesCnt > 0 ? likesCnt : (isLiked ? 'Liked' : 'Like'));
      }
      const cList = $('#up-cmt-list');
      if (cList) {
        cList.textContent = '';
        const recent = (stMeta.comments || []).slice(-3);
        cList.hidden = !recent.length;
        recent.forEach(c => {
          const d = document.createElement('div');
          d.textContent = (c.name || nameOf(c.uid)) + ': ' + c.text;
          cList.appendChild(d);
        });
      }
    }
  }

  // Connection Actions Card
  const connBox = $('#up-conn-btns');
  if (connBox) {
    connBox.textContent = '';
    const mkBtn = (lbl, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pbtn ' + cls;
      b.textContent = lbl;
      if (!fn) b.disabled = true;
      else b.addEventListener('click', () => fn(uid));
      return b;
    };
    if (rel === 'blocked') {
      connBox.appendChild(mkBtn('Unblock ' + firstName(nameOf(uid)), 'line', unblockUser));
    } else if (rel === 'contact') {
      connBox.appendChild(mkBtn('Send Message', '', uId => { closeUserProfileScreen(); nav('#/u/' + encodeURIComponent(uId)); }));
      connBox.appendChild(mkBtn('Remove Friend', 'warnline', removeFriend));
    } else if (rel === 'incoming') {
      connBox.appendChild(mkBtn('Accept', '', acceptReq));
      connBox.appendChild(mkBtn('Decline', 'line', declineReq));
    } else if (rel.startsWith('sent')) {
      connBox.appendChild(mkBtn('Request Sent', 'ghost', null));
      if (rel === 'sent:pending') connBox.appendChild(mkBtn('Cancel Request', 'line', cancelRequest));
    } else {
      connBox.appendChild(mkBtn('Add Friend', '', sendRequest));
    }
  }

  // Chat Options Switches
  if ($('#up-opt-pin-cb')) $('#up-opt-pin-cb').checked = isPinned;
  if ($('#up-opt-ttl-cb')) $('#up-opt-ttl-cb').checked = is24h;
  if ($('#up-opt-ttl-sub')) {
    $('#up-opt-ttl-sub').textContent = is24h ? '24 hr timer · Auto-deletes after 24h' : 'Off · Messages stay permanently';
  }

  // Danger Card
  const blkLbl = $('#up-opt-block-lbl');
  if (blkLbl) {
    blkLbl.textContent = (isBlocked ? 'Unblock ' : 'Block ') + firstName(nameOf(uid));
    blkLbl.style.color = isBlocked ? 'var(--accent-text)' : 'var(--danger)';
  }
}

if ($('#up-back')) $('#up-back').addEventListener('click', () => { triggerSingleTouchHaptic(8); closeUserProfileScreen(); });
if ($('#up-tile-msg')) $('#up-tile-msg').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) nav('#/u/' + encodeURIComponent(u)); });
if ($('#up-tile-pin')) $('#up-tile-pin').addEventListener('click', () => { if (activeProfileUid) togglePinChat(activeProfileUid); });
if ($('#up-tile-ttl')) $('#up-tile-ttl').addEventListener('click', () => { if (activeProfileUid) toggleChatTtlModeForPeer(activeProfileUid); });
if ($('#up-tile-photo')) $('#up-tile-photo').addEventListener('click', () => { if (activeProfileUid) openPhoto(activeProfileUid); });
if ($('#up-status-box')) $('#up-status-box').addEventListener('click', e => {
  if (e.target.closest('#up-status-like')) return;
  if (activeProfileUid && S.statuses.has(activeProfileUid)) openStatusView(activeProfileUid);
});
if ($('#up-status-like')) $('#up-status-like').addEventListener('click', e => {
  e.stopPropagation();
  if (activeProfileUid) toggleStatusLike(activeProfileUid);
});
if ($('#up-cmt-send')) {
  const sendUpCmt = async () => {
    const inp = $('#up-cmt-in');
    const txt = inp ? inp.value.trim() : '';
    if (!txt || !activeProfileUid) return;
    inp.value = '';
    await addStatusComment(activeProfileUid, txt, true);
  };
  $('#up-cmt-send').addEventListener('click', sendUpCmt);
  if ($('#up-cmt-in')) $('#up-cmt-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendUpCmt(); } });
}
if ($('#up-opt-pin-row')) $('#up-opt-pin-row').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  if (activeProfileUid) togglePinChat(activeProfileUid);
});
if ($('#up-opt-pin-cb')) $('#up-opt-pin-cb').addEventListener('change', () => { if (activeProfileUid) togglePinChat(activeProfileUid); });
if ($('#up-opt-ttl-row')) $('#up-opt-ttl-row').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  if (activeProfileUid) toggleChatTtlModeForPeer(activeProfileUid);
});
if ($('#up-opt-ttl-cb')) $('#up-opt-ttl-cb').addEventListener('change', () => { if (activeProfileUid) toggleChatTtlModeForPeer(activeProfileUid); });
if ($('#up-opt-del-row')) $('#up-opt-del-row').addEventListener('click', async () => {
  const u = activeProfileUid; if (!u) return;
  if (await ask('Delete chat with ' + nameOf(u) + '?', 'This will permanently clear all messages in this chat for both you and ' + firstName(nameOf(u)) + '.', 'Delete chat')) {
    await deleteChatForBoth(u);
    closeUserProfileScreen();
  }
});
if ($('#up-opt-block-row')) $('#up-opt-block-row').addEventListener('click', async () => {
  const u = activeProfileUid; if (!u) return;
  if (S.blocked.has(u)) { await unblockUser(u); renderUserProfileScreen(u); return; }
  if (await ask('Block ' + nameOf(u) + '?', 'They won’t be able to message you or send you requests, and they won’t see your photo, last seen or online status.', 'Block')) {
    await blockUser(u);
    renderUserProfileScreen(u);
  }
});
$('#card-x').addEventListener('click', () => $('#dlg-card').close());
$('#dlg-card').addEventListener('click', e => { if (e.target.id === 'dlg-card') $('#dlg-card').close(); });

/* People tab: friend search + friend requests + friends */
function paintPeople() {
  if (!S.me) return;
  const q = (S.fq || '').trim().replace(/^@/, '').toLowerCase();
  const match = u => !q || ((u.name || '') + ' ' + (u.username || '') + ' ' + activeStatusText(u.uid)).toLowerCase().includes(q);
  const reqEntries = [...S.incoming.entries()]
    .map(([uid, meta]) => ({ u: S.users.get(uid) || { uid }, meta }))
    .filter(({ u }) => match(u))
    .sort((a, b) => (b.meta.ts || 0) - (a.meta.ts || 0));
  $('#req-block').hidden = !reqEntries.length;
  $('#rq-n').textContent = reqEntries.length ? '(' + reqEntries.length + ')' : '';
  const rl = $('#req-list'); rl.textContent = '';
  reqEntries.forEach(({ u }) => {
    const stTxt = activeStatusText(u.uid);
    rl.appendChild(personRow(u, '@' + (u.username || 'unknown') + (stTxt ? ' · ' + stTxt : '')));
    rl.appendChild(personRow(u, '@' + (u.username || 'unknown') + (stTxt ? ' · ' + stTxt : '')));
  });

  const fl = $('#fr-list'); fl.textContent = '';
  const allFriends = [...S.contacts.keys()].map(id => { watchUser(id); return S.users.get(id) || { uid: id, name: 'Member', username: '' }; }).filter(u => u && !S.blocked.has(u.uid) && !S.disabled.has(u.uid));
  const allFriends = [...S.contacts.keys()].map(id => { watchUser(id); return S.users.get(id) || { uid: id, name: 'Member', username: '' }; }).filter(u => u && !S.blocked.has(u.uid) && !S.disabled.has(u.uid));
  const friends = allFriends.filter(match)
    .sort((a, b) => (isOnline(b.uid) - isOnline(a.uid)) || (a.name || '').localeCompare(b.name || ''));
  $('#fr-n').textContent = allFriends.length ? '(' + (q ? friends.length + '/' + allFriends.length : allFriends.length) + ')' : '';
  const empty = $('#fr-empty');
  empty.hidden = friends.length > 0;
  if (!friends.length) {
    empty.innerHTML = q
      ? '<strong>No matching friends</strong>No contacts match “' + q.replace(/[<>&]/g, '') + '”.'
      : '<strong>No friends yet</strong>Search for a username on the Chats tab to send a request.';
  }
  friends.forEach(u => {
    const stTxt = activeStatusText(u.uid);
    const sub = '@' + (u.username || '') + (isOnline(u.uid) ? ' · Online' : '') + (stTxt ? ' · ' + stTxt : '');
    const sub = '@' + (u.username || '') + (isOnline(u.uid) ? ' · Online' : '') + (stTxt ? ' · ' + stTxt : '');
    fl.appendChild(personRow(u, sub));
  });
  paintBadges();
}
$('#fr-q').addEventListener('input', e => { S.fq = e.target.value; paintPeople(); });
$('#v-people').addEventListener('click', e => {
  if (e.target.closest('.pact')) return;
  const r = e.target.closest('.row'); if (r) openCard(r.dataset.uid);
});
function paintReqs() { if (S.tab === 'people') paintPeople(); paintBadges(); }
function paintBadges() {
  let n = 0; S.index.forEach((v, u) => { if (!isViewing(u) && !expired(v.ts)) n += v.unread || 0; });
  const set = (sel, k) => { const b = $(sel); b.hidden = !k; b.textContent = k > 99 ? '99+' : String(k); };
  set('#tb-chats', n); set('#tb-people', S.incoming.size);
}
function incomingReq(uid) {
  chime();
  if (document.hidden || !document.hasFocus()) {
    notifyRaw(nameOf(uid), 'Sent you a friend request', 'cognito-r-' + uid, null);
  } else {
    showInAppBanner(uid, nameOf(uid), 'Sent you a friend request 👋');
  }
}

/* ═══ Profile photo viewer ═══════════════════════════════════ */
function openPhoto(uid) {
  const u = S.users.get(uid) || {}, body = $('#ph-body'), size = Math.min(300, innerWidth - 96);
  const name = document.createElement('div'); name.className = 'ph-name'; paintName(name, uid);
  const un = document.createElement('div'); un.className = 'ph-un'; un.textContent = u.username ? '@' + u.username : '';
  body.replaceChildren(avw(uid, size), name, un);
  $('#dlg-photo').showModal();
}
document.addEventListener('click', e => {
  const cAv = e.target.closest('#c-av .avw');
  if (cAv && S.cur) {
    if (isGroup(S.cur.uid)) openGroupInfo(S.cur.uid);
    else openCard(S.cur.uid, !!msgsEl.querySelector('.msg.heart-spotlight'));
    return;
  }
  const a = e.target.closest('.pcard .avw');
  const cAv = e.target.closest('#c-av .avw');
  if (cAv && S.cur) {
    if (isGroup(S.cur.uid)) openGroupInfo(S.cur.uid);
    else openCard(S.cur.uid, !!msgsEl.querySelector('.msg.heart-spotlight'));
    return;
  }
  const a = e.target.closest('.pcard .avw');
  if (a) openPhoto(a.dataset.uid);
});
$('#ph-x').addEventListener('click', () => $('#dlg-photo').close());
$('#dlg-photo').addEventListener('click', e => { if (e.target.id === 'dlg-photo') $('#dlg-photo').close(); });

/* ═══ Silent Login Location (Instagram-Style IP Lookup, No Popup) & FCM Web Push ═══ */
function detectDeviceSummary() {
  const ua = navigator.userAgent || '';
  let os = 'Web';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Win/i.test(ua)) os = 'Windows';
  else if (/Mac/i.test(ua)) os = 'Mac';
  else if (/Linux/i.test(ua)) os = 'Linux';
  let br = 'Browser';
  if (/Edg\//i.test(ua)) br = 'Edge';
  else if (/Chrome\//i.test(ua)) br = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) br = 'Safari';
  else if (/Firefox\//i.test(ua)) br = 'Firefox';
  return os + ' · ' + br;
}
async function fetchSilentIpLocation() {
  const tryFetch = async (url, parseFn) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4500);
    try {
      const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
      if (!r.ok) return null;
      const j = await r.json();
      return parseFn(j);
    } catch { return null; }
    finally { clearTimeout(t); }
  };
  let info = await tryFetch('https://ipwho.is/', j => {
    if (!j || j.success === false) return null;
    const loc = [j.city, j.region, j.country].filter(Boolean).join(', ');
    return loc ? { loc, ip: j.ip || '' } : null;
  });
  if (!info) {
    info = await tryFetch('https://ipapi.co/json/', j => {
      if (!j || j.error) return null;
      const loc = [j.city, j.region, j.country_name].filter(Boolean).join(', ');
      return loc ? { loc, ip: j.ip || '' } : null;
    });
  }
  if (!info) {
    info = await tryFetch('https://freeipapi.com/api/json', j => {
      if (!j) return null;
      const loc = [j.cityName, j.regionName, j.countryName].filter(Boolean).join(', ');
      return loc ? { loc, ip: j.ipAddress || '' } : null;
    });
  }
  return info || { loc: '', ip: '' };
}
async function recordLoginLocation(uid) {
  if (!uid) return;
  try {
    const tz = (Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().timeZone) || '';
    const dev = detectDeviceSummary();
    const { loc, ip } = await fetchSilentIpLocation();
    if (!S.me || S.me.uid !== uid) return;
    const locLabel = loc || (tz ? tz.replace(/_/g, ' ') : 'Location unavailable');
    const meta = { loc: locLabel.slice(0, 150), ip: (ip || '').slice(0, 60), tz: tz.slice(0, 75), dev: dev.slice(0, 110), ts: TS };
    S.userMeta.set(uid, { ...meta, ts: Date.now() });
    db.ref('userMeta/' + uid).set(meta).catch(() => {});
  } catch {}
}
async function loadUserLocationForAdmin(uid) {
  if (!uid || !S.isAdmin) return;
  try {
    const snap = await db.ref('userMeta/' + uid).once('value');
    if (snap.val()) {
      S.userMeta.set(uid, snap.val());
      if ($('#dlg-bg').open) refreshAdmin();
    }
  } catch {}
}

let fcmBound = false;
async function syncFcmToken() {
  if (!S.me || !prefs.notif || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    if (!firebase.messaging || !firebase.messaging.isSupported()) return;
    const messaging = firebase.messaging();
    if (!fcmBound) {
      fcmBound = true;
      messaging.onMessage(payload => {
        const n = (payload && (payload.notification || payload.data)) || {};
        const title = n.title || APP_NAME;
        const body = n.body || 'New message received';
        const peerUid = (payload && payload.data && payload.data.uid) || null;
        if (peerUid && isViewing(peerUid) && document.hasFocus()) return;
        chime();
        if (document.hidden || !document.hasFocus()) notifyRaw(title, body, 'cognito-fcm', peerUid);
        else showInAppBanner(peerUid, title, body);
      });
    }
    const reg = swReg || (navigator.serviceWorker && await navigator.serviceWorker.ready.catch(() => null));
    const opts = { vapidKey: FCM_VAPID_KEY };
    if (reg) opts.serviceWorkerRegistration = reg;
    const token = await messaging.getToken(opts).catch(() => null);
    if (token && S.me) {
      db.ref('fcmTokens/' + S.me.uid).set({
        token,
        updatedAt: TS,
        ua: (navigator.userAgent || '').slice(0, 150)
      }).catch(() => {});
    }
  } catch {}
}

/* ═══ Verified badges, Login Location & User Deletion (admins only) ═══ */
let adminUid = null;
function showAdminList() {
  adminUid = null;
  $('#bg-list').hidden = false; $('#bg-wrap').hidden = false; $('#bg-card').hidden = true;
  $('#bg-back').hidden = true; $('#bg-title').textContent = 'Manage users';
}
function refreshAdmin() { renderBadges(); if (adminUid) paintAdminCard(); }
function renderBadges() {                       // everyone, tap a person to manage them
  const q = $('#bg-q').value.trim().replace(/^@/, '').toLowerCase(), list = $('#bg-list');
  list.textContent = '';
  const users = [...S.users.values()].filter(u => !q || ((u.name || '') + ' ' + (u.username || '')).toLowerCase().includes(q))
    .sort((a, b) => (!!b.verified - !!a.verified) || (a.name || '').localeCompare(b.name || ''));
  if (!users.length) { const d = document.createElement('div'); d.className = 'empty'; d.textContent = 'No one found.'; list.appendChild(d); return; }
  users.forEach(u => {
    if (!S.userMeta.has(u.uid)) loadUserLocationForAdmin(u.uid);
    const meta = S.userMeta.get(u.uid);
    const r = document.createElement('div'); r.className = 'row'; r.dataset.uid = u.uid;
    const body = document.createElement('span'); body.className = 'rbody';
    const n = document.createElement('span'); n.className = 'rname'; paintName(n, u.uid);
    const s = document.createElement('span'); s.className = 'rprev';
    s.textContent = (u.username ? '@' + u.username : 'no username yet') +
      (meta && meta.loc ? ' · ' + meta.loc : '') +
      (meta && meta.loc ? ' · ' + meta.loc : '') +
      (S.disabled.has(u.uid) ? ' · login disabled' : '') +
      (S.passes.has(u.uid) ? ' · can change username' : '');
    body.append(n, s); r.append(avw(u.uid, 44), body); list.appendChild(r);
  });
}
function paintAdminCard() {
  const uid = adminUid; if (!uid) return;
  const u = S.users.get(uid) || {}, off = S.disabled.has(uid), card = $('#bg-card');
  const meta = S.userMeta.get(uid);
  card.textContent = '';
  const nm = document.createElement('div'); nm.className = 'nm'; paintName(nm, uid);
  const un = document.createElement('div'); un.className = 'un' + (off ? ' off' : '');
  un.textContent = (off ? 'Login disabled' : '@' + (u.username || '')) + (S.passes.has(uid) ? ' · username change allowed' : '');

  const locBox = document.createElement('div');
  locBox.className = 'admin-loc-box';
  if (meta && (meta.loc || meta.dev || meta.ip)) {
    const line1 = document.createElement('strong');
    line1.textContent = 'Last login: ' + (meta.loc || 'Unknown location');
    line1.textContent = 'Last login: ' + (meta.loc || 'Unknown location');
    locBox.appendChild(line1);
    const details = [meta.ip ? 'IP: ' + meta.ip : '', meta.dev || '', meta.tz || ''].filter(Boolean).join(' · ');
    if (details) {
      const line2 = document.createElement('span');
      line2.textContent = details;
      locBox.appendChild(line2);
    }
    if (meta.ts) {
      const line3 = document.createElement('span');
      line3.textContent = 'Logged in ' + seenText(meta.ts);
      line3.textContent = 'Logged in ' + seenText(meta.ts);
      locBox.appendChild(line3);
    }
  } else {
    locBox.textContent = 'Last login location will appear after this user next opens Cognito.';
    locBox.textContent = 'Last login location will appear after this user next opens Cognito.';
  }

  const act = document.createElement('div'); act.className = 'cardact';
  const mk = (label, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pbtn lg ' + cls; b.textContent = label; b.addEventListener('click', () => { b.disabled = true; fn(uid); }); return b; };
  act.appendChild(mk(u.verified ? 'Remove badge' : 'Give verified badge', u.verified ? 'line' : '', toggleVerified));
  act.appendChild(mk(S.passes.has(uid) ? 'Revoke username change' : 'Allow username change', 'line', togglePass));
  if (!S.me || uid !== S.me.uid) {
    act.appendChild(mk(off ? 'Enable login' : 'Disable login', 'warnline', toggleDisabled));
    act.appendChild(mk('Delete account', 'warn', adminDeleteUser));
  }
  card.append(avw(uid, 96), nm, un, locBox, act);
}
function openAdminCard(uid) {
  adminUid = uid;
  $('#bg-list').hidden = true; $('#bg-wrap').hidden = true; $('#bg-card').hidden = false;
  $('#bg-back').hidden = false; $('#bg-title').textContent = 'Manage user';
  loadUserLocationForAdmin(uid);
  paintAdminCard();
}
async function togglePass(uid) {                // lets one person change their username before the 15 days are over
  try { await db.ref('usernamePass/' + uid).set(S.passes.has(uid) ? null : true); }
  catch (e) { onDenied(e); toast('Couldn’t change that.', true); }
  refreshAdmin();
}
async function toggleVerified(uid) {
  const was = !!(S.users.get(uid) || {}).verified;
  try { await db.ref('users/' + uid + '/verified').set(was ? null : true); }
  catch (e) { onDenied(e); toast('Couldn’t update the badge.', true); }
  refreshAdmin();
}
async function toggleDisabled(uid) {
  const off = S.disabled.has(uid);
  if (!off && !(await ask('Disable ' + nameOf(uid) + '’s login?', 'They’ll be signed out right away and can’t use the app until you enable them again. You can undo this at any time.', 'Disable login'))) { refreshAdmin(); return; }
  try { await db.ref('disabled/' + uid).set(off ? null : true); }
  catch (e) { onDenied(e); toast('Couldn’t change that. Admins can’t be disabled.', true); }
  refreshAdmin();
}
async function adminDeleteUser(uid) {
  if (!uid || (S.me && uid === S.me.uid)) return;
  const u = S.users.get(uid) || {};
  const nm = nameOf(uid);
  if (!(await ask('Delete ' + nm + '’s account?', 'This permanently deletes their profile, @username, photo, status, and chats, and permanently blocks their account from signing in again.', 'Delete account'))) {
    refreshAdmin();
    return;
  }
  try {
    // 1. Always lock out their UID immediately via disabled/{uid}: true
    await db.ref('disabled/' + uid).set(true);
    S.disabled.add(uid);
    // 2. Wipe all profile & account data across the database
    const up = {
      ['users/' + uid]: null,
      ['photos/' + uid]: null,
      ['presence/' + uid]: null,
      ['presencePub/' + uid]: null,
      ['statuses/' + uid]: null,
      ['statusMeta/' + uid]: null,
      ['usernamePass/' + uid]: null,
      ['userMeta/' + uid]: null,
      ['fcmTokens/' + uid]: null,
      ['userChats/' + uid]: null,
      ['requests/' + uid]: null,
      ['contacts/' + uid]: null,
      ['blocks/' + uid]: null,
      ['settings/' + uid]: null,
    };
    if (u.username) up['usernames/' + u.username] = null;
    if (S.me) {
      up['contacts/' + S.me.uid + '/' + uid] = null;
      up['userChats/' + S.me.uid + '/' + uid] = null;
    }
    try {
      await db.ref().update(up);
    } catch {
      // Fallback if the latest database.rules.json hasn't been published yet: remove each permitted node individually
      await Promise.all(Object.keys(up).map(p => db.ref(p).remove().catch(() => {})));
    }
    S.users.delete(uid); S.photos.delete(uid); S.presence.delete(uid);
    S.statuses.delete(uid); S.statusMeta.delete(uid); S.userMeta.delete(uid);
    toast(nm + '’s account has been deleted and blocked.');
    showAdminList();
    renderBadges();
    schedule();
  } catch (e) {
    onDenied(e);
    toast('Couldn’t delete that user. Make sure they aren’t an admin and publish the latest database.rules.json.', true);
    refreshAdmin();
  }
}
$('#pf-bg').addEventListener('click', () => { $('#bg-q').value = ''; showAdminList(); renderBadges(); $('#dlg-bg').showModal(); });
$('#bg-x').addEventListener('click', () => $('#dlg-bg').close());
$('#bg-back').addEventListener('click', () => { showAdminList(); renderBadges(); });
$('#bg-q').addEventListener('input', renderBadges);
$('#bg-list').addEventListener('click', e => { const r = e.target.closest('.row'); if (r) openAdminCard(r.dataset.uid); });
$('#dlg-bg').addEventListener('close', showAdminList);

/* ═══ Conversation ════════════════════════════════════════════ */
const msgsEl = $('#msgs'), moreWrap = $('#more-wrap');
const stuck = () => msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 120;
const toBottom = () => {
  msgsEl.style.scrollBehavior = 'auto';
  msgsEl.scrollTop = msgsEl.scrollHeight;
};
const icebreakerEl = $('#empty-icebreaker');
function clearRows() {
  while (msgsEl.lastChild && msgsEl.lastChild !== moreWrap && msgsEl.lastChild !== icebreakerEl) {
    msgsEl.lastChild.remove();
  }
}
function syncIcebreaker() {
  if (!icebreakerEl) return;
  const c = S.cur;
  if (!c || !c.ready) { icebreakerEl.hidden = true; return; }
  const visibleCount = c.msgs.filter(m => !c.hidden.has(m.key) && !expired(m.timestamp, c.cid)).length;
  if (visibleCount > 0) { icebreakerEl.hidden = true; return; }
  icebreakerEl.hidden = false;
  if (icebreakerEl.dataset.uid !== c.uid) {
    icebreakerEl.dataset.uid = c.uid;
    icebreakerEl.innerHTML = '';
    const sp = document.createElement('div'); sp.style.fontSize = '28px'; sp.textContent = '✨';
    const h3 = document.createElement('h3'); h3.textContent = 'Say hello to ' + firstName(nameOf(c.uid)) + '!';
    const p = document.createElement('p'); p.textContent = 'Tap a quick icebreaker below or send a purple heart 💜 and hold it together.';
    const row = document.createElement('div'); row.className = 'icebreaker-chips';
    ['💜', 'Hey! 👋', 'What’s up? ✨'].forEach(chipTxt => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'icebreaker-chip';
      btn.textContent = chipTxt;
      btn.addEventListener('click', () => {
        triggerSingleTouchHaptic(12);
        sendQuickText(chipTxt);
      });
      row.appendChild(btn);
    });
    icebreakerEl.append(sp, h3, p, row);
  }
}
const icebreakerEl = $('#empty-icebreaker');
function clearRows() {
  while (msgsEl.lastChild && msgsEl.lastChild !== moreWrap && msgsEl.lastChild !== icebreakerEl) {
    msgsEl.lastChild.remove();
  }
}
function syncIcebreaker() {
  if (!icebreakerEl) return;
  const c = S.cur;
  if (!c || !c.ready) { icebreakerEl.hidden = true; return; }
  const visibleCount = c.msgs.filter(m => !c.hidden.has(m.key) && !expired(m.timestamp, c.cid)).length;
  if (visibleCount > 0) { icebreakerEl.hidden = true; return; }
  icebreakerEl.hidden = false;
  if (icebreakerEl.dataset.uid !== c.uid) {
    icebreakerEl.dataset.uid = c.uid;
    icebreakerEl.innerHTML = '';
    const sp = document.createElement('div'); sp.style.fontSize = '28px'; sp.textContent = '✨';
    const h3 = document.createElement('h3'); h3.textContent = 'Say hello to ' + firstName(nameOf(c.uid)) + '!';
    const p = document.createElement('p'); p.textContent = 'Tap a quick icebreaker below or send a purple heart 💜 and hold it together.';
    const row = document.createElement('div'); row.className = 'icebreaker-chips';
    ['💜', 'Hey! 👋', 'What’s up? ✨'].forEach(chipTxt => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'icebreaker-chip';
      btn.textContent = chipTxt;
      btn.addEventListener('click', () => {
        triggerSingleTouchHaptic(12);
        sendQuickText(chipTxt);
      });
      row.appendChild(btn);
    });
    icebreakerEl.append(sp, h3, p, row);
  }
}

function openChat(uid) {
  if (S.cur && S.cur.uid === uid) { markRead(); return; }
  closeChat();
  const cid = chatId(S.me.uid, uid);
  const base = 'chats/' + cid;
  const c = S.cur = {
    uid, cid, base, ttlMode: chatTtlModes.get(cid) || 'permanent', msgs: [], keys: new Set(), els: new Map(), reacts: {}, queue: [], hidden: new Set(),
    pending: new Set(), failed: new Map(), ready: false, hasMore: false, loadingMore: false,
    partnerRead: 0, partnerInChat: false, lastReadKey: null, typing: false, typingSent: false, tt: 0, raf: 0, offs: [],
    replyingTo: null, editingKey: null,
    tref: db.ref(base + '/typing/' + S.me.uid),
    aref: db.ref(base + '/active/' + S.me.uid),
  };
  if (!document.hidden) {
    c.aref.onDisconnect().remove().catch(() => {});
    c.aref.set(true).catch(() => {});
  }
  $('#chat-empty').hidden = true; $('#conv').hidden = false;
  clearRows(); moreWrap.hidden = true; if (icebreakerEl) icebreakerEl.hidden = true; $('#jump').hidden = true; clearCtxBar();
  clearRows(); moreWrap.hidden = true; if (icebreakerEl) icebreakerEl.hidden = true; $('#jump').hidden = true; clearCtxBar();
  paintHeader();
  $('#in').value = ''; autosize();

  // Req 3: Immediately hydrate cached messages from Phone Memory / LocalStorage (0ms wait!)
  const cachedMsgs = loadChatMessagesFromPhoneMemorySync(cid);
  if (cachedMsgs.length) {
    cachedMsgs.forEach(m => {
      if (!c.keys.has(m.key)) {
        c.keys.add(m.key);
        c.queue.push({ ...m, _live: false });
      }
    });
    flush();
    msgsEl.style.opacity = '1';
    toBottom();
  } else {
    msgsEl.style.opacity = '1';
  }

  // Req 3: Immediately hydrate cached messages from Phone Memory / LocalStorage (0ms wait!)
  const cachedMsgs = loadChatMessagesFromPhoneMemorySync(cid);
  if (cachedMsgs.length) {
    cachedMsgs.forEach(m => {
      if (!c.keys.has(m.key)) {
        c.keys.add(m.key);
        c.queue.push({ ...m, _live: false });
      }
    });
    flush();
    msgsEl.style.opacity = '1';
    toBottom();
  } else {
    msgsEl.style.opacity = '1';
  }

  const on = (ref, evt, fn) => { ref.on(evt, fn, onDenied); c.offs.push(() => ref.off(evt, fn)); };

  const q = db.ref(base + '/messages').orderByChild('timestamp').limitToLast(PAGE);
  on(q, 'child_added', s => {
    if (s.key && (s.key.startsWith('cs_') || s.key.startsWith('csv_'))) return;
    if (s.key && (s.key.startsWith('cs_') || s.key.startsWith('csv_'))) return;
    const m = s.val(); if (!m || c.keys.has(s.key)) return;
    c.keys.add(s.key); m.key = s.key;
    if (typeof m.timestamp !== 'number') m.timestamp = Date.now();
    if (expired(m.timestamp, c.cid)) return;
    if (expired(m.timestamp, c.cid)) return;
    m._live = c.ready;
    c.queue.push(m);
    if (c.ready) scheduleFlush();
  });
  on(q, 'child_changed', s => {
    const m = s.val(), old = c.msgs.find(x => x.key === s.key);
    if (!m || !old) return;
    if (m.del && !old.del) {                      // deleted for everyone → turn it into a tombstone
      ['text', 'th', 'iw', 'ih', 'replyTo', 'edited'].forEach(k => delete old[k]); old.del = true;
      imgCache.delete(c.base + '/' + s.key); rerender(); saveChatMessagesToPhoneMemory(c.cid, c.msgs); return;
      imgCache.delete(c.base + '/' + s.key); rerender(); saveChatMessagesToPhoneMemory(c.cid, c.msgs); return;
    }
    if (m.edited && (m.text !== old.text || !old.edited)) {
      old.text = m.text; old.edited = true;
      rerender(); saveChatMessagesToPhoneMemory(c.cid, c.msgs); return;
      rerender(); saveChatMessagesToPhoneMemory(c.cid, c.msgs); return;
    }
    if (old.timestamp === m.timestamp) return;    // server confirmed its timestamp
    old.timestamp = m.timestamp;
    const row = c.els.get(s.key);
    if (row) { row.dataset.ts = m.timestamp; row.querySelector('time').textContent = fmtTime(m.timestamp); tickState(row); }
    saveChatMessagesToPhoneMemory(c.cid, c.msgs);
    saveChatMessagesToPhoneMemory(c.cid, c.msgs);
  });
  on(q, 'child_removed', s => {
    if (!c.keys.has(s.key)) return;
    c.keys.delete(s.key);
    c.msgs = c.msgs.filter(x => x.key !== s.key);
    imgCache.delete(c.base + '/' + s.key);
    if (c.ready) { rerender(); syncIcebreaker(); saveChatMessagesToPhoneMemory(c.cid, c.msgs); }
    if (c.ready) { rerender(); syncIcebreaker(); saveChatMessagesToPhoneMemory(c.cid, c.msgs); }
  });
  q.once('value').then(s => {
    if (S.cur !== c) return;
    c.hasMore = s.numChildren() >= PAGE;
    moreWrap.hidden = !c.hasMore;
    flush();
    c.ready = true;
    syncIcebreaker();
    saveChatMessagesToPhoneMemory(c.cid, c.msgs);
    syncIcebreaker();
    saveChatMessagesToPhoneMemory(c.cid, c.msgs);
    toBottom();
    msgsEl.style.opacity = '1';
    raf(() => { if (S.cur === c) toBottom(); });
    markRead();
    purgeChat(c.base); scheduleHousekeeping();
  }).catch(e => { c.ready = true; syncIcebreaker(); msgsEl.style.opacity = '1'; onDenied(e); });
  }).catch(e => { c.ready = true; syncIcebreaker(); msgsEl.style.opacity = '1'; onDenied(e); });

  // reactions (per-message deltas + mutual heart-hold sync h_<key>), partner typing, partner read-time
  const rr = db.ref(base + '/reactions');
  const rset = s => {
    c.reacts[s.key] = s.val();
    if (s.key.startsWith('h_')) syncHeartHoldState(s.key.slice(2));
    else paintReacts(s.key);
  };
  on(rr, 'child_added', rset); on(rr, 'child_changed', rset);
  on(rr, 'child_removed', s => {
    delete c.reacts[s.key];
    if (s.key.startsWith('h_')) syncHeartHoldState(s.key.slice(2));
    else paintReacts(s.key);
  });
  on(db.ref(base + '/typing/' + uid), 'value', s => { c.typing = !!s.val(); paintStatus(); });
  if (!isGroup(uid)) {
    on(db.ref(base + '/active/' + uid), 'value', s => {
      c.partnerInChat = !!s.val();
      refreshAvatars(uid);
      paintStatus();
    });
  }
  on(db.ref(base + '/read/' + uid), 'value', s => {
    c.partnerRead = s.val() || 0;
    refreshAllDeliveryStates();
  });

  // "delete for me": messages I've hidden in this chat
  on(db.ref(base + '/hidden/' + S.me.uid), 'child_added', s => { if (c.hidden.has(s.key)) return; c.hidden.add(s.key); if (c.ready) rerender(); });

  // Per-chat disappearing mode ('permanent' default vs '24h')
  syncTtlBannerText(cid);
  on(db.ref(base + '/ttlMode'), 'value', s => {
    const mode = s.val() === '24h' ? '24h' : 'permanent';
    c.ttlMode = mode;
    chatTtlModes.set(cid, mode);
    syncTtlBannerText(cid);
    if (mode === '24h') { dropExpired(); purgeChat(c.base, false); scheduleHousekeeping(); }
  });

  // Pinned message inside chat
  on(db.ref(base + '/pinned'), 'value', s => {
    c.pinnedMsg = s.val() || null;
    const pb = $('#pin-bar');
    if (c.pinnedMsg && c.pinnedMsg.text) {
      $('#pin-bar-txt').textContent = formatMessagePreview(c.pinnedMsg.text);
      $('#pin-bar-txt').textContent = formatMessagePreview(c.pinnedMsg.text);
      pb.hidden = false;
    } else {
      pb.hidden = true;
    }
  });

  if (isGroup(uid)) watchGroup(uid);
  schedule(); paintComposer();
  if (!mobile()) $('#in').focus();
}
$('#pin-bar').addEventListener('click', e => {
  if (e.target.closest('#pin-bar-x')) return;
  const c = S.cur; if (!c || !c.pinnedMsg) return;
  const row = c.els.get(c.pinnedMsg.key);
  if (row) {
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash');
  } else toast('Pinned message is further up in history.');
});
$('#pin-bar-x').addEventListener('click', e => {
  e.stopPropagation();
  const c = S.cur; if (!c) return;
  db.ref(c.base + '/pinned').remove().catch(onDenied);
});
$('#c-who').addEventListener('click', () => {
  const c = S.cur; if (!c) return;
  if (isGroup(c.uid)) openGroupInfo(c.uid); else openCard(c.uid, !!msgsEl.querySelector('.msg.heart-spotlight'));
  if (isGroup(c.uid)) openGroupInfo(c.uid); else openCard(c.uid, !!msgsEl.querySelector('.msg.heart-spotlight'));
});

// Messaging needs an accepted connection. Otherwise show the right call-to-action instead of the composer.
function paintComposer() {
  const c = S.cur; if (!c) return;
  if (!S.ready) { $('#composer').hidden = true; $('#notice').hidden = true; return; }
  const t = $('#notice-t'), b = $('#notice-b'), name = nameOf(c.uid);
  const show = (text, label, fn) => {
    $('#composer').hidden = true; $('#notice').hidden = false; t.textContent = text;
    b.hidden = !label; b.disabled = false; b.onclick = null;
    if (label) { b.textContent = label; b.onclick = () => { b.disabled = true; fn(); }; }
  };
  if (isGroup(c.uid)) {
    const g = S.groups.get(c.uid);
    if (!g) return show('Loading group…', '', null);
    if (g.members && g.members[S.me.uid]) { $('#composer').hidden = false; $('#notice').hidden = true; return; }
    return show('You are no longer a member of this group.', '', null);
  }
  if (S.blocked.has(c.uid))  return show('You blocked ' + firstName(name) + '.', 'Unblock', () => unblockUser(c.uid));
  if (S.disabled.has(c.uid)) return show('This account is no longer available.', '', null);
  if (S.contacts.has(c.uid)) { $('#composer').hidden = false; $('#notice').hidden = true; return; }
  const rel = relOf(c.uid);
  ensureSent(c.uid);
  if (rel === 'incoming')          return show(name + ' sent you a request.', 'Accept', () => acceptReq(c.uid));
  if (rel.startsWith('sent'))      return show('Request sent. You can chat once ' + firstName(name) + ' accepts.', '', null);
  show('Add ' + firstName(name) + ' to start chatting.', 'Add', () => sendRequest(c.uid));
}

function closeChat() {
  const c = S.cur; if (!c) return;
  const prevUid = c.uid;
  endHeartHold(true);
  const conv = $('#conv'); if (conv) conv.classList.remove('heart-dim-active', 'heart-sync-climax');
  stopTyping(c);
  if (c.aref) {
    c.aref.onDisconnect().cancel().catch(() => {});
    c.aref.remove().catch(() => {});
  }
  c.offs.forEach(f => { try { f(); } catch {} });
  cancelAnimationFrame(c.raf);
  S.cur = null;
  clearCtxBar(); clearRows(); $('#conv').hidden = true; $('#chat-empty').hidden = false;
  refreshAvatars(prevUid);
  closePicker(); schedule();
}

function syncTypingRow() {
  const c = S.cur;
  let tr = $('#typing-row', msgsEl);
  if (!c || !c.typing) {
    if (tr) tr.remove();
    return;
  }
  const nearBottom = stuck();
  if (!tr) {
    tr = document.createElement('div');
    tr.id = 'typing-row';
    const tb = document.createElement('div');
    tb.className = 'typing-bub';
    tb.innerHTML = '<span class="tdot"></span><span class="tdot"></span><span class="tdot"></span>';
    tr.appendChild(tb);
  }
  msgsEl.appendChild(tr);
  if (nearBottom) toBottom();
}
function paintHeader() {
  const c = S.cur; if (!c) return;
  paintName($('#c-name'), c.uid);
  const slot = $('#c-av');
  const curAv = slot.querySelector('.avw');
  if (!curAv || curAv.dataset.uid !== c.uid) slot.replaceChildren(avw(c.uid, 50));
  let hb = slot.querySelector('.prof-st-bubble');
  const stTxt = !isGroup(c.uid) ? activeStatusText(c.uid) : '';
  slot.classList.toggle('has-note', !!stTxt);
  slot.classList.toggle('has-note', !!stTxt);
  if (stTxt) {
    if (!hb) {
      hb = document.createElement('button');
      hb.type = 'button';
      hb.className = 'prof-st-bubble';
      hb.addEventListener('click', e => { e.stopPropagation(); if (S.cur) { if (isGroup(S.cur.uid)) openGroupInfo(S.cur.uid); else if (S.statuses.has(S.cur.uid)) openStatusView(S.cur.uid); else openCard(S.cur.uid); } });
      slot.prepend(hb);
    }
    hb.textContent = stTxt;
  } else if (hb) {
    hb.remove();
  }
  paintStatus();
}
function paintStatus() {
  const c = S.cur; if (!c) return;
  const el = $('#c-status'), whoEl = $('#c-who');
  const el = $('#c-status'), whoEl = $('#c-who');
  syncTypingRow();
  const cAv = $('#c-av');
  // Stationary Name Tag Pill — ONLY the name is shown (nothing below the name!)
  if (el) { el.textContent = ''; el.hidden = true; }
  // Stationary Name Tag Pill — ONLY the name is shown (nothing below the name!)
  if (el) { el.textContent = ''; el.hidden = true; }
  if (isGroup(c.uid)) {
    if (cAv) cAv.classList.remove('online-glow', 'indm-glow');
    if (whoEl) whoEl.classList.remove('online-pill', 'indm-pill');
    if (activeGroupProfileGid === c.uid) renderGroupProfileScreen(c.uid);
    if (whoEl) whoEl.classList.remove('online-pill', 'indm-pill');
    if (activeGroupProfileGid === c.uid) renderGroupProfileScreen(c.uid);
    return;
  }
  const p = S.presence.get(c.uid) || S.presencePub.get(c.uid) || {};
  const p = S.presence.get(c.uid) || S.presencePub.get(c.uid) || {};
  const inDm = !!(c.partnerInChat || c.typing);
  const online = !!(isEffectiveOnline(c.uid, p) || inDm);
  const online = !!(isEffectiveOnline(c.uid, p) || inDm);
  if (cAv) {
    cAv.classList.toggle('online-glow', online);
    cAv.classList.remove('indm-glow');
    cAv.classList.toggle('online-glow', online);
    cAv.classList.remove('indm-glow');
  }
  if (whoEl) {
    whoEl.classList.toggle('online-pill', online);
    whoEl.classList.remove('indm-pill');
  }
  if (activeProfileUid === c.uid) renderUserProfileScreen(c.uid);
  if (whoEl) {
    whoEl.classList.toggle('online-pill', online);
    whoEl.classList.remove('indm-pill');
  }
  if (activeProfileUid === c.uid) renderUserProfileScreen(c.uid);
}

/* ── rendering messages ── */
const lastVisible = c => { for (let i = c.msgs.length - 1; i >= 0; i--) if (!c.hidden.has(c.msgs[i].key)) return c.msgs[i]; return null; };
function rerender() {                           // rebuild the rows (after a delete), keeping the scroll position
  const c = S.cur; if (!c) return;
  const dist = msgsEl.scrollHeight - msgsEl.scrollTop, bottom = stuck();
  clearRows(); c.els.clear();
  const frag = document.createDocumentFragment(); let prev = null;
  c.msgs.forEach(m => { if (c.hidden.has(m.key)) return; build(m, prev, frag); prev = m; });
  msgsEl.appendChild(frag);
  syncIcebreaker();
  syncIcebreaker();
  if (bottom) toBottom(); else msgsEl.scrollTop = msgsEl.scrollHeight - dist;
}
function scheduleFlush() { const c = S.cur; if (c && !c.raf) c.raf = raf(() => { c.raf = 0; flush(); }); }
function flush() {
  const c = S.cur; if (!c || !c.queue.length) return;
  const items = c.queue.splice(0).sort((a, b) => a.timestamp - b.timestamp || (a.key < b.key ? -1 : 1));
  const stick = !c.ready || stuck() || items.some(m => m.uid === S.me.uid);
  const frag = document.createDocumentFragment();
  items.forEach(m => { const prev = lastVisible(c); c.msgs.push(m); if (!c.hidden.has(m.key)) build(m, prev, frag); });
  msgsEl.appendChild(frag);
  syncIcebreaker();
  syncIcebreaker();
  syncTypingRow();
  if (c.ready) saveChatMessagesToPhoneMemory(c.cid, c.msgs);
  if (stick) {
    toBottom();
    setTimeout(() => { if (S.cur === c && stick) toBottom(); }, 45);
  }
  if (c.ready) saveChatMessagesToPhoneMemory(c.cid, c.msgs);
  if (stick) {
    toBottom();
    setTimeout(() => { if (S.cur === c && stick) toBottom(); }, 45);
  }
  if (c.ready) markRead();
  scheduleHousekeeping();
}
const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?'")\]])/gi;
function linkify(el, text) {
  let last = 0, m; URL_RE.lastIndex = 0;
  while ((m = URL_RE.exec(text))) {
    if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
    const rawUrl = /^www\./i.test(m[1]) ? 'https://' + m[1] : m[1];
    let validHref = '';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') validHref = parsed.href;
    } catch {}
    if (validHref) {
      const a = document.createElement('a');
      a.href = validHref;
      a.target = '_blank'; a.rel = 'noopener noreferrer nofollow'; a.referrerPolicy = 'no-referrer';
      a.textContent = m[1];
      el.appendChild(a);
    } else {
      el.appendChild(document.createTextNode(m[1]));
    }
    last = m.index + m[1].length;
  }
  if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
}
function build(m, prev, parent) {
  const c = S.cur;
  const sameDay = prev && dayKey(prev.timestamp) === dayKey(m.timestamp);
  if (!sameDay) { const d = document.createElement('div'); d.className = 'day'; d.textContent = dayLabel(m.timestamp); parent.appendChild(d); }
  if (m.sys) {
    const sEl = document.createElement('div'); sEl.className = 'day'; sEl.style.fontWeight = '500';
    sEl.textContent = m.text || '';
    parent.appendChild(sEl);
    c.els.set(m.key, sEl);
    return;
  }
  const mine = m.uid === S.me.uid, grp = isGroup(c.uid);
  if (grp && !mine) watchUser(m.uid);
  const seq = !!prev && !prev.sys && sameDay && prev.uid === m.uid && m.timestamp - prev.timestamp < 180000;
  const row = document.createElement('div');
  row.className = 'msg ' + (mine ? 'mine' : 'theirs') + (seq ? ' seq' : '') + (m._live ? ' live-in' : '');
  row.dataset.key = m.key; row.dataset.ts = m.timestamp;
  const b = document.createElement('div'); b.className = 'bub';
  if (m.del) {                                      // deleted for everyone
    row.classList.add('gone'); b.classList.add('gone'); b.textContent = '🚫 This message was deleted';
  } else {
    /* sender name is rendered above incoming bubble in .msg-col-wrap */
    if (m.replyTo && m.replyTo.key) {
      const qr = document.createElement('div'); qr.className = 'qreply'; qr.dataset.rkey = m.replyTo.key;
      const qw = document.createElement('span'); qw.className = 'qr-who';
      qw.textContent = m.replyTo.uid === S.me.uid ? 'You' : nameOf(m.replyTo.uid);
      const qt = document.createElement('span'); qt.className = 'qr-txt';
      qt.textContent = formatMessagePreview(m.replyTo.text, true);
      qt.textContent = formatMessagePreview(m.replyTo.text, true);
      qr.append(qw, qt); b.appendChild(qr);
    }
    const pollPayload = !m.del && isPollMessage(m.text) ? parsePollPayload(m.text) : null;
    const callPayload = !m.del && isCallMessage(m.text) ? parseCallPayload(m.text) : null;
    const is1xPhoto = !m.del && isOneTimePhotoMessage(m.text, m.th);
    if (pollPayload) {
      b.classList.add('poll-bub');
      row.dataset.poll = '1';
      buildPollCardDOM(b, m, pollPayload);
    } else if (callPayload) {
      row.dataset.call = '1';
      const callWrap = document.createElement('div');
      callWrap.style.cssText = 'display:flex;align-items:center;gap:10px;padding:4px 2px;cursor:pointer;';
      const icBox = document.createElement('span');
      icBox.style.cssText = 'width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,0.14);display:grid;place-items:center;font-size:16px;';
      icBox.textContent = callPayload.callType === 'video' ? '📹' : '📞';
      const txtCol = document.createElement('div');
      txtCol.style.cssText = 'display:flex;flex-direction:column;gap:1px;';
      const t1 = document.createElement('strong');
      t1.style.fontSize = '14px';
      t1.textContent = callPayload.callType === 'video' ? 'Video Call' : 'Voice Call';
      const t2 = document.createElement('span');
      t2.style.cssText = 'font-size:12px;opacity:0.78;';
      t2.textContent = formatMessagePreview(m.text);
      txtCol.append(t1, t2);
      callWrap.append(icBox, txtCol);
      callWrap.addEventListener('click', ev => {
        ev.stopPropagation();
        if (window.__cognitoStartCall && S.cur && !isGroup(S.cur.uid)) {
          window.__cognitoStartCall(S.cur.uid, callPayload.callType);
        }
      });
      b.appendChild(callWrap);
    } else if (is1xPhoto) {
      row.dataset.onetime = '1';
      const opened = isOneTimePhotoOpened(m.key, c.reacts[m.key]);
      const pill = document.createElement('div');
      pill.className = 'one-time-pill' + (opened ? ' opened' : '');
      pill.innerHTML = '<span class="one-time-badge">1×</span><span style="font-weight:700;font-size:14px">' + (opened ? 'Opened' : 'Photo · Tap to view once') + '</span>';
      pill.addEventListener('click', ev => {
        ev.stopPropagation();
        if (isOneTimePhotoOpened(m.key, c.reacts[m.key])) {
          toast('This one-time photo has already been viewed.');
          return;
        }
        openImage(m.key, true);
      });
      b.appendChild(pill);
    } else if (safeImgSrc(m.th)) {                         // photo message: small preview now, full photo on tap
    const pollPayload = !m.del && isPollMessage(m.text) ? parsePollPayload(m.text) : null;
    const callPayload = !m.del && isCallMessage(m.text) ? parseCallPayload(m.text) : null;
    const is1xPhoto = !m.del && isOneTimePhotoMessage(m.text, m.th);
    if (pollPayload) {
      b.classList.add('poll-bub');
      row.dataset.poll = '1';
      buildPollCardDOM(b, m, pollPayload);
    } else if (callPayload) {
      row.dataset.call = '1';
      const callWrap = document.createElement('div');
      callWrap.style.cssText = 'display:flex;align-items:center;gap:10px;padding:4px 2px;cursor:pointer;';
      const icBox = document.createElement('span');
      icBox.style.cssText = 'width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,0.14);display:grid;place-items:center;font-size:16px;';
      icBox.textContent = callPayload.callType === 'video' ? '📹' : '📞';
      const txtCol = document.createElement('div');
      txtCol.style.cssText = 'display:flex;flex-direction:column;gap:1px;';
      const t1 = document.createElement('strong');
      t1.style.fontSize = '14px';
      t1.textContent = callPayload.callType === 'video' ? 'Video Call' : 'Voice Call';
      const t2 = document.createElement('span');
      t2.style.cssText = 'font-size:12px;opacity:0.78;';
      t2.textContent = formatMessagePreview(m.text);
      txtCol.append(t1, t2);
      callWrap.append(icBox, txtCol);
      callWrap.addEventListener('click', ev => {
        ev.stopPropagation();
        if (window.__cognitoStartCall && S.cur && !isGroup(S.cur.uid)) {
          window.__cognitoStartCall(S.cur.uid, callPayload.callType);
        }
      });
      b.appendChild(callWrap);
    } else if (is1xPhoto) {
      row.dataset.onetime = '1';
      const opened = isOneTimePhotoOpened(m.key, c.reacts[m.key]);
      const pill = document.createElement('div');
      pill.className = 'one-time-pill' + (opened ? ' opened' : '');
      pill.innerHTML = '<span class="one-time-badge">1×</span><span style="font-weight:700;font-size:14px">' + (opened ? 'Opened' : 'Photo · Tap to view once') + '</span>';
      pill.addEventListener('click', ev => {
        ev.stopPropagation();
        if (isOneTimePhotoOpened(m.key, c.reacts[m.key])) {
          toast('This one-time photo has already been viewed.');
          return;
        }
        openImage(m.key, true);
      });
      b.appendChild(pill);
    } else if (safeImgSrc(m.th)) {                         // photo message: small preview now, full photo on tap
      b.classList.add('img');
      const im = document.createElement('img'); im.className = 'mimg'; im.alt = 'Photo'; im.decoding = 'async'; im.src = safeImgSrc(m.th);
      if (m.iw && m.ih) im.style.aspectRatio = m.iw + ' / ' + m.ih;
      b.appendChild(im);
      if (m.text) { const cap = document.createElement('div'); cap.className = 'cap'; linkify(cap, m.text); b.appendChild(cap); }
    } else {
      if (isHeartEmojiMsg(m.text)) {
        b.classList.add('heart-msg');
        row.dataset.heart = '1';
        const displayHeart = String(m.text || '💜')
          .replace(/❤️/g, '💜')
          .replace(/❤/g, '💜')
          .replace(/♥️/g, '💜')
          .replace(/♥/g, '💜');
        const bigEmo = document.createElement('span');
        bigEmo.className = 'heart-big-emo';
        bigEmo.textContent = displayHeart;
        b.appendChild(bigEmo);
      } else {
        linkify(b, m.text || '');
      }
    }
  }
  // Req 12: Double-tap purple heart burst animation & reaction on any non-heart, non-poll message bubble
  if (!m.del && row.dataset.heart !== '1' && row.dataset.poll !== '1') {
    let lastTapAt = 0;
    const triggerDoubleTapHeart = () => {
      triggerSingleTouchHaptic(16);
      const burst = document.createElement('span');
      burst.className = 'dbl-heart-burst';
      burst.textContent = '💜';
      b.style.position = 'relative';
      b.appendChild(burst);
      setTimeout(() => burst.remove(), 860);
      toggleReact(m.key, '💜');
    };
    b.addEventListener('dblclick', e => {
      e.preventDefault();
      e.stopPropagation();
      triggerDoubleTapHeart();
    });
    b.addEventListener('touchend', e => {
      const now = Date.now();
      if (now - lastTapAt < 280 && now - lastTapAt > 30) {
        e.preventDefault();
        lastTapAt = 0;
        triggerDoubleTapHeart();
      } else {
        lastTapAt = now;
      }
    }, { passive: false });
        const displayHeart = String(m.text || '💜')
          .replace(/❤️/g, '💜')
          .replace(/❤/g, '💜')
          .replace(/♥️/g, '💜')
          .replace(/♥/g, '💜');
        const bigEmo = document.createElement('span');
        bigEmo.className = 'heart-big-emo';
        bigEmo.textContent = displayHeart;
        b.appendChild(bigEmo);
      } else {
        linkify(b, m.text || '');
      }
    }
  }
  // Req 12: Double-tap purple heart burst animation & reaction on any non-heart, non-poll message bubble
  if (!m.del && row.dataset.heart !== '1' && row.dataset.poll !== '1') {
    let lastTapAt = 0;
    const triggerDoubleTapHeart = () => {
      triggerSingleTouchHaptic(16);
      const burst = document.createElement('span');
      burst.className = 'dbl-heart-burst';
      burst.textContent = '💜';
      b.style.position = 'relative';
      b.appendChild(burst);
      setTimeout(() => burst.remove(), 860);
      toggleReact(m.key, '💜');
    };
    b.addEventListener('dblclick', e => {
      e.preventDefault();
      e.stopPropagation();
      triggerDoubleTapHeart();
    });
    b.addEventListener('touchend', e => {
      const now = Date.now();
      if (now - lastTapAt < 280 && now - lastTapAt > 30) {
        e.preventDefault();
        lastTapAt = 0;
        triggerDoubleTapHeart();
      } else {
        lastTapAt = now;
      }
    }, { passive: false });
  }
  const meta = document.createElement('span'); meta.className = 'meta';
  if (row.dataset.poll === '1') meta.hidden = true;
  if (row.dataset.poll === '1') meta.hidden = true;
  if (m.edited && !m.del) { const ed = document.createElement('em'); ed.className = 'ed-tag'; ed.textContent = 'edited'; meta.appendChild(ed); }
  const t = document.createElement('time');
  t.textContent = row.dataset.heart === '1' ? ('Hold 💜 · ' + fmtTime(m.timestamp)) : fmtTime(m.timestamp);
  meta.appendChild(t);
  const t = document.createElement('time');
  t.textContent = row.dataset.heart === '1' ? ('Hold 💜 · ' + fmtTime(m.timestamp)) : fmtTime(m.timestamp);
  meta.appendChild(t);
  b.appendChild(meta);
  const rc = document.createElement('div'); rc.className = 'reacts'; rc.hidden = true;
  if (!mine) {
    const col = document.createElement('div'); col.className = 'msg-col-wrap';
    if (grp && !seq) {
      const sn = document.createElement('span'); sn.className = 'msg-sender-top';
      sn.textContent = nameOf(m.uid);
      col.appendChild(sn);
    }
    col.appendChild(b);
    row.append(col, rc);
  } else {
    const k = document.createElement('div'); k.className = 'tick apple-delivery';
    row.append(b, rc, k);
  }
  parent.appendChild(row);
  c.els.set(m.key, row);
  refreshAllDeliveryStates(); paintReacts(m.key);
  if (row.dataset.heart === '1') syncHeartHoldState(m.key);
}
function tickState(row, isLatestMine) {
  const k = row.querySelector('.tick'), c = S.cur; if (!k || !c) return;
  const key = row.dataset.key;
  if (isLatestMine === undefined) {
    let lastMineKey = null;
    for (let i = c.msgs.length - 1; i >= 0; i--) {
      const m = c.msgs[i];
      if (!c.hidden.has(m.key) && !m.sys && !m.del && m.uid === S.me.uid) {
        lastMineKey = m.key;
        break;
      }
    }
    isLatestMine = (key === lastMineKey);
  }
  let st = 'sent';
  if (c.failed.has(key)) st = 'fail';
  else if (c.pending.has(key)) st = 'pend';
  else if (c.partnerRead && +row.dataset.ts <= c.partnerRead) st = 'seen';
  const showLabel = st === 'fail' || st === 'pend' || isLatestMine;
  const label = st === 'fail'
    ? 'Not Delivered · Tap to retry'
    : st === 'pend'
      ? 'Sending…'
      : (isLatestMine ? (st === 'seen' ? 'Seen ✨' : 'Delivered') : '');
      : (isLatestMine ? (st === 'seen' ? 'Seen ✨' : 'Delivered') : '');
  const stateSig = st + '|' + (showLabel ? '1' : '0') + '|' + label;
  if (k.dataset.sig !== stateSig) {
    k.dataset.sig = stateSig;
    k.dataset.s = st;
    k.textContent = label;
    k.hidden = !showLabel;
    k.title = st === 'fail' ? 'Not Delivered — tap to retry' : '';
  }
}
function refreshAllDeliveryStates() {
  const c = S.cur; if (!c || !S.me) return;
  let lastMineKey = null;
  for (let i = c.msgs.length - 1; i >= 0; i--) {
    const m = c.msgs[i];
    if (!c.hidden.has(m.key) && !m.sys && !m.del && m.uid === S.me.uid) {
      lastMineKey = m.key;
      break;
    }
  }
  c.els.forEach((row, key) => {
    if (row.classList && row.classList.contains('mine')) {
      tickState(row, key === lastMineKey);
    }
  });
}
function buildPollCardDOM(b, m, poll) {
  const card = document.createElement('div');
  card.className = 'poll-card';
  card.dataset.msgKey = m.key;

  const hdr = document.createElement('div');
  hdr.className = 'poll-hdr';
  const badge = document.createElement('span');
  badge.className = 'poll-badge';
  badge.innerHTML = '<svg class="ic" style="width:13px;height:13px"><use href="#i-poll"/></svg><span>POLL</span>';
  const votesCnt = document.createElement('span');
  votesCnt.className = 'poll-votes-cnt';
  votesCnt.textContent = '0 votes';
  hdr.append(badge, votesCnt);

  const qEl = document.createElement('div');
  qEl.className = 'poll-q';
  qEl.textContent = poll.question;

  const optsWrap = document.createElement('div');
  optsWrap.className = 'poll-opts';
  poll.options.forEach((optText, idx) => {
    const optBtn = document.createElement('button');
    optBtn.type = 'button';
    optBtn.className = 'poll-opt';
    optBtn.dataset.idx = String(idx);
    optBtn.innerHTML =
      '<span class="poll-opt-fill" style="width:0%"></span>' +
      '<span class="poll-opt-row">' +
        '<span class="poll-opt-radio"><svg class="ic" style="width:12px;height:12px"><use href="#i-check"/></svg></span>' +
        '<span class="poll-opt-txt"></span>' +
        '<span class="poll-opt-pct" hidden>0%</span>' +
      '</span>';
    optBtn.querySelector('.poll-opt-txt').textContent = optText;
    optBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      triggerSingleTouchHaptic(12);
      voteOnPoll(m.key, idx);
    });
    optsWrap.appendChild(optBtn);
  });

  const foot = document.createElement('div');
  foot.className = 'poll-foot';
  const hint = document.createElement('span');
  hint.className = 'poll-hint';
  hint.textContent = 'Tap an option to vote';
  const tm = document.createElement('span');
  tm.className = 'poll-time';
  tm.textContent = fmtTime(m.timestamp);
  foot.append(hint, tm);

  card.append(hdr, qEl, optsWrap, foot);
  b.appendChild(card);
}
function syncPollCardVotes(row, key) {
  const c = S.cur; if (!c || !S.me) return;
  const card = row.querySelector('.poll-card');
  if (!card) return;
  const rawReacts = c.reacts[key] || {};
  const pollVotes = Object.entries(rawReacts).filter(([, v]) => typeof v === 'string' && v.startsWith('poll_'));
  const totalVotes = pollVotes.length;
  const myVoteStr = rawReacts[S.me.uid];
  const myVotedIdx = (typeof myVoteStr === 'string' && myVoteStr.startsWith('poll_'))
    ? parseInt(myVoteStr.slice(5), 10)
    : -1;

  const votesCntEl = card.querySelector('.poll-votes-cnt');
  if (votesCntEl) votesCntEl.textContent = totalVotes + (totalVotes === 1 ? ' vote' : ' votes');

  $$('.poll-opt', card).forEach(optBtn => {
    const idx = parseInt(optBtn.dataset.idx, 10);
    const votesForOpt = pollVotes.filter(([, v]) => v === 'poll_' + idx).length;
    const ratio = totalVotes > 0 ? Math.min(1, Math.max(0, votesForOpt / totalVotes)) : 0;
    const pct = Math.round(ratio * 100);
    const isSel = myVotedIdx === idx;
    optBtn.classList.toggle('selected', isSel);
    const fill = optBtn.querySelector('.poll-opt-fill');
    if (fill) fill.style.width = pct + '%';
    const pctEl = optBtn.querySelector('.poll-opt-pct');
    if (pctEl) {
      pctEl.hidden = totalVotes === 0;
      pctEl.textContent = pct + '%';
    }
  });

  const hintEl = card.querySelector('.poll-hint');
  if (hintEl) hintEl.textContent = myVotedIdx >= 0 ? 'Tap to change vote' : 'Tap an option to vote';
}
function voteOnPoll(msgKey, optionIndex) {
  const c = S.cur;
  if (!c || !S.me || !msgKey || optionIndex < 0 || optionIndex > 3) return;
  const voteVal = 'poll_' + optionIndex;
  const curMap = { ...(c.reacts[msgKey] || {}) };
  const currentVote = curMap[S.me.uid];
  const ref = db.ref(c.base + '/reactions/' + msgKey + '/' + S.me.uid);
  if (currentVote === voteVal) {
    delete curMap[S.me.uid];
    c.reacts[msgKey] = curMap;
    ref.remove().catch(onDenied);
  } else {
    curMap[S.me.uid] = voteVal;
    c.reacts[msgKey] = curMap;
    ref.set(voteVal).catch(onDenied);
  }
  paintReacts(msgKey);
}
function sendPollMessage(question, options) {
  const c = S.cur;
  if (!c || !S.me) return;
  const cleanQ = String(question || '').trim().slice(0, 160);
  const cleanOpts = [...new Set((options || []).map(o => String(o || '').trim().slice(0, 80)).filter(Boolean))].slice(0, 4);
  if (!cleanQ || cleanOpts.length < 2) {
    toast('Enter a question and at least 2 options.', true);
    return;
  }
  const encodedText = POLL_PREFIX + JSON.stringify({ q: cleanQ, opts: cleanOpts });
  const replyTo = c.replyingTo;
  clearCtxBar();
  post({ text: encodedText, replyTo, customPreview: 'Poll: ' + cleanQ.slice(0, 90) });
}
function buildPollCardDOM(b, m, poll) {
  const card = document.createElement('div');
  card.className = 'poll-card';
  card.dataset.msgKey = m.key;

  const hdr = document.createElement('div');
  hdr.className = 'poll-hdr';
  const badge = document.createElement('span');
  badge.className = 'poll-badge';
  badge.innerHTML = '<svg class="ic" style="width:13px;height:13px"><use href="#i-poll"/></svg><span>POLL</span>';
  const votesCnt = document.createElement('span');
  votesCnt.className = 'poll-votes-cnt';
  votesCnt.textContent = '0 votes';
  hdr.append(badge, votesCnt);

  const qEl = document.createElement('div');
  qEl.className = 'poll-q';
  qEl.textContent = poll.question;

  const optsWrap = document.createElement('div');
  optsWrap.className = 'poll-opts';
  poll.options.forEach((optText, idx) => {
    const optBtn = document.createElement('button');
    optBtn.type = 'button';
    optBtn.className = 'poll-opt';
    optBtn.dataset.idx = String(idx);
    optBtn.innerHTML =
      '<span class="poll-opt-fill" style="width:0%"></span>' +
      '<span class="poll-opt-row">' +
        '<span class="poll-opt-radio"><svg class="ic" style="width:12px;height:12px"><use href="#i-check"/></svg></span>' +
        '<span class="poll-opt-txt"></span>' +
        '<span class="poll-opt-pct" hidden>0%</span>' +
      '</span>';
    optBtn.querySelector('.poll-opt-txt').textContent = optText;
    optBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      triggerSingleTouchHaptic(12);
      voteOnPoll(m.key, idx);
    });
    optsWrap.appendChild(optBtn);
  });

  const foot = document.createElement('div');
  foot.className = 'poll-foot';
  const hint = document.createElement('span');
  hint.className = 'poll-hint';
  hint.textContent = 'Tap an option to vote';
  const tm = document.createElement('span');
  tm.className = 'poll-time';
  tm.textContent = fmtTime(m.timestamp);
  foot.append(hint, tm);

  card.append(hdr, qEl, optsWrap, foot);
  b.appendChild(card);
}
function syncPollCardVotes(row, key) {
  const c = S.cur; if (!c || !S.me) return;
  const card = row.querySelector('.poll-card');
  if (!card) return;
  const rawReacts = c.reacts[key] || {};
  const pollVotes = Object.entries(rawReacts).filter(([, v]) => typeof v === 'string' && v.startsWith('poll_'));
  const totalVotes = pollVotes.length;
  const myVoteStr = rawReacts[S.me.uid];
  const myVotedIdx = (typeof myVoteStr === 'string' && myVoteStr.startsWith('poll_'))
    ? parseInt(myVoteStr.slice(5), 10)
    : -1;

  const votesCntEl = card.querySelector('.poll-votes-cnt');
  if (votesCntEl) votesCntEl.textContent = totalVotes + (totalVotes === 1 ? ' vote' : ' votes');

  $$('.poll-opt', card).forEach(optBtn => {
    const idx = parseInt(optBtn.dataset.idx, 10);
    const votesForOpt = pollVotes.filter(([, v]) => v === 'poll_' + idx).length;
    const ratio = totalVotes > 0 ? Math.min(1, Math.max(0, votesForOpt / totalVotes)) : 0;
    const pct = Math.round(ratio * 100);
    const isSel = myVotedIdx === idx;
    optBtn.classList.toggle('selected', isSel);
    const fill = optBtn.querySelector('.poll-opt-fill');
    if (fill) fill.style.width = pct + '%';
    const pctEl = optBtn.querySelector('.poll-opt-pct');
    if (pctEl) {
      pctEl.hidden = totalVotes === 0;
      pctEl.textContent = pct + '%';
    }
  });

  const hintEl = card.querySelector('.poll-hint');
  if (hintEl) hintEl.textContent = myVotedIdx >= 0 ? 'Tap to change vote' : 'Tap an option to vote';
}
function voteOnPoll(msgKey, optionIndex) {
  const c = S.cur;
  if (!c || !S.me || !msgKey || optionIndex < 0 || optionIndex > 3) return;
  const voteVal = 'poll_' + optionIndex;
  const curMap = { ...(c.reacts[msgKey] || {}) };
  const currentVote = curMap[S.me.uid];
  const ref = db.ref(c.base + '/reactions/' + msgKey + '/' + S.me.uid);
  if (currentVote === voteVal) {
    delete curMap[S.me.uid];
    c.reacts[msgKey] = curMap;
    ref.remove().catch(onDenied);
  } else {
    curMap[S.me.uid] = voteVal;
    c.reacts[msgKey] = curMap;
    ref.set(voteVal).catch(onDenied);
  }
  paintReacts(msgKey);
}
function sendPollMessage(question, options) {
  const c = S.cur;
  if (!c || !S.me) return;
  const cleanQ = String(question || '').trim().slice(0, 160);
  const cleanOpts = [...new Set((options || []).map(o => String(o || '').trim().slice(0, 80)).filter(Boolean))].slice(0, 4);
  if (!cleanQ || cleanOpts.length < 2) {
    toast('Enter a question and at least 2 options.', true);
    return;
  }
  const encodedText = POLL_PREFIX + JSON.stringify({ q: cleanQ, opts: cleanOpts });
  const replyTo = c.replyingTo;
  clearCtxBar();
  post({ text: encodedText, replyTo, customPreview: 'Poll: ' + cleanQ.slice(0, 90) });
}
function paintReacts(key) {
  const c = S.cur; if (!c) return;
  const row = c.els.get(key); if (!row) return;
  if (row.classList.contains('gone')) { row.querySelector('.reacts').hidden = true; return; }
  if (row.dataset.poll === '1') syncPollCardVotes(row, key);
  if (row.dataset.poll === '1') syncPollCardVotes(row, key);
  const box = row.querySelector('.reacts'), counts = {};
  Object.entries(c.reacts[key] || {}).forEach(([u, e]) => {
    if (typeof e === 'string' && e.startsWith('poll_')) return;
    (counts[e] = counts[e] || []).push(u);
  });
  Object.entries(c.reacts[key] || {}).forEach(([u, e]) => {
    if (typeof e === 'string' && e.startsWith('poll_')) return;
    (counts[e] = counts[e] || []).push(u);
  });
  box.textContent = '';
  const list = Object.entries(counts); box.hidden = !list.length;
  list.forEach(([e, us]) => {
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'chip' + (us.includes(S.me.uid) ? ' me' : ''); b.dataset.e = e;
    b.textContent = e + (us.length > 1 ? ' ' + us.length : ''); box.appendChild(b);
  });
}

/* ── older messages ── */
$('#more').addEventListener('click', async () => {
  const c = S.cur; if (!c || c.loadingMore || !c.msgs.length) return;
  c.loadingMore = true;
  try {
    const first = c.msgs[0];
    const s = await db.ref(c.base + '/messages').orderByChild('timestamp').endAt(first.timestamp).limitToLast(PAGE + 1).once('value');
    if (S.cur !== c) return;
    const older = [];
    s.forEach(ch => { if (!c.keys.has(ch.key)) { const m = ch.val(); m.key = ch.key; c.keys.add(ch.key); if (!expired(m.timestamp)) older.push(m); } });
    c.hasMore = s.numChildren() >= PAGE + 1 && older.length > 0;
    c.msgs = older.concat(c.msgs);
    const h = msgsEl.scrollHeight;
    clearRows(); c.els.clear();
    const frag = document.createDocumentFragment(); let prev = null;
    c.msgs.forEach(m => { if (c.hidden.has(m.key)) return; build(m, prev, frag); prev = m; });
    msgsEl.appendChild(frag);
    msgsEl.scrollTop += msgsEl.scrollHeight - h;
    moreWrap.hidden = !c.hasMore;
  } catch (e) { onDenied(e); toast('Couldn’t load earlier messages.', true); }
  finally { c.loadingMore = false; }
});

msgsEl.addEventListener('scroll', () => {
  const far = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight > 320;
  if ($('#jump').hidden === far) $('#jump').hidden = !far;
}, { passive: true });
$('#jump').addEventListener('click', toBottom);

/* ── read receipts + unread counter ── */
function markRead() {
  const c = S.cur; if (!c || !c.ready || document.hidden) return;
  let last = null;
  for (let i = c.msgs.length - 1; i >= 0; i--) { if (c.msgs[i].uid !== S.me.uid) { last = c.msgs[i]; break; } }
  if (last && c.lastReadKey !== last.key) {
    c.lastReadKey = last.key;
    db.ref(c.base + '/read/' + S.me.uid).set(TS).catch(() => {});
  }
  const ix = S.index.get(c.uid);
  if (ix && ix.unread > 0) db.ref('userChats/' + S.me.uid + '/' + c.uid + '/unread').set(0).catch(() => {});
}

/* ── composer (Req 11 & 12: Enhanced with 1-Tap Purple Heart Button) ── */
const inEl = $('#in'), sendBtn = $('#send'), sendHeartBtn = $('#send-heart');
/* ── composer (Req 11 & 12: Enhanced with 1-Tap Purple Heart Button) ── */
const inEl = $('#in'), sendBtn = $('#send'), sendHeartBtn = $('#send-heart');
function autosize() {
  inEl.style.height = 'auto';
  inEl.style.height = Math.min(inEl.scrollHeight, 120) + 'px';
  const hasTxt = !!inEl.value.trim();
  sendBtn.disabled = !hasTxt;
  sendBtn.hidden = !hasTxt;
  if (sendHeartBtn) sendHeartBtn.hidden = hasTxt;
}
function sendQuickText(txt) {
  if (!S.cur) return;
  inEl.value = txt;
  autosize();
  send();
  const hasTxt = !!inEl.value.trim();
  sendBtn.disabled = !hasTxt;
  sendBtn.hidden = !hasTxt;
  if (sendHeartBtn) sendHeartBtn.hidden = hasTxt;
}
function sendQuickText(txt) {
  if (!S.cur) return;
  inEl.value = txt;
  autosize();
  send();
}
inEl.addEventListener('input', () => {
  autosize();
  const c = S.cur; if (!c) return;
  if (!inEl.value.trim()) return stopTyping(c);
  if (!c.typingSent) { c.typingSent = true; c.tref.onDisconnect().remove(); c.tref.set(true).catch(() => {}); }
  clearTimeout(c.tt); c.tt = setTimeout(() => stopTyping(c), 3000);   // one write to start, one to stop
});
function stopTyping(c) {
  if (!c || !c.typingSent) return;
  c.typingSent = false; clearTimeout(c.tt); c.tref.remove().catch(() => {});
}
inEl.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); send(); }
});
inEl.addEventListener('focus', () => { setTimeout(() => { toBottom(); }, 220); });
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (S.cur) toBottom(); });
inEl.addEventListener('focus', () => { setTimeout(() => { toBottom(); }, 220); });
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (S.cur) toBottom(); });
sendBtn.addEventListener('pointerdown', e => e.preventDefault());       // keep keyboard open
sendBtn.addEventListener('click', () => send());
if (sendHeartBtn) {
  sendHeartBtn.addEventListener('pointerdown', e => e.preventDefault());
  sendHeartBtn.addEventListener('click', () => {
    triggerSingleTouchHaptic(14);
    sendQuickText('💜');
  });
}
if (sendHeartBtn) {
  sendHeartBtn.addEventListener('pointerdown', e => e.preventDefault());
  sendHeartBtn.addEventListener('click', () => {
    triggerSingleTouchHaptic(14);
    sendQuickText('💜');
  });
}

/* ── Reply & Edit Context Bar ── */
function clearCtxBar() {
  const c = S.cur;
  if (c) { c.replyingTo = null; c.editingKey = null; }
  $('#ctx-bar').hidden = true;
}
function startReply(m) {
  const c = S.cur; if (!c || !m || m.del) return;
  c.editingKey = null;
  c.replyingTo = {
    key: m.key,
    uid: m.uid,
    text: formatMessagePreview(m.text, !!m.th).slice(0, 140),
    text: formatMessagePreview(m.text, !!m.th).slice(0, 140),
  };
  $('#ctx-title').textContent = 'Replying to ' + (m.uid === S.me.uid ? 'yourself' : nameOf(m.uid));
  $('#ctx-text').textContent = c.replyingTo.text;
  $('#ctx-bar').hidden = false;
  inEl.focus();
}
function startEdit(m) {
  const c = S.cur; if (!c || !m || m.del || m.uid !== S.me.uid) return;
  c.replyingTo = null;
  c.editingKey = m.key;
  $('#ctx-title').textContent = 'Editing message';
  $('#ctx-text').textContent = m.text || '';
  $('#ctx-bar').hidden = false;
  inEl.value = m.text || '';
  autosize();
  inEl.focus();
  inEl.setSelectionRange(inEl.value.length, inEl.value.length);
}
$('#ctx-x').addEventListener('click', () => {
  const wasEdit = S.cur && S.cur.editingKey;
  clearCtxBar();
  if (wasEdit) { inEl.value = ''; autosize(); }
});

async function send() {
  const c = S.cur; if (!c) return;
  if (isGroup(c.uid)) {
    const g = S.groups.get(c.uid);
    if (!g || !g.members || !g.members[S.me.uid]) { toast('You are not a member of this group.', true); return; }
  } else if (!S.contacts.has(c.uid)) {
    toast('You can message people once they accept your request.', true); return;
  }
  const text = inEl.value.trim(); if (!text) return;

  // Handle message edit submission
  if (c.editingKey) {
    const key = c.editingKey, m = c.msgs.find(x => x.key === key);
    clearCtxBar(); inEl.value = ''; autosize(); stopTyping(c);
    if (!m || m.del || text === (m.text || '')) return;
    const b = c.base + '/messages/' + key, up = {};
    up[b + '/text'] = text;
    up[b + '/edited'] = true;
    const wasLast = c.msgs[c.msgs.length - 1] === m, me = S.me.uid, other = c.uid;
    const preview = (m.th ? '📷 ' + text : text).slice(0, 120);
    try {
      await db.ref().update(up);
      m.text = text; m.edited = true; rerender();
      if (wasLast) {
        db.ref('userChats/' + me + '/' + other + '/last').set(preview).catch(() => {});
        if (S.contacts.has(other) && !S.blocked.has(other)) db.ref('userChats/' + other + '/' + me + '/last').set(preview).catch(() => {});
      }
    } catch (e) { onDenied(e); toast('Couldn’t edit the message.', true); }
    return;
  }

  const replyTo = c.replyingTo;
  clearCtxBar();
  inEl.value = ''; autosize(); stopTyping(c);
  post({ text, replyTo });
}
// One atomic write: the message, the chat-list previews for both people, and (for photos) the full image.
let lastPostAt = 0;
async function post(p) {
  const c = S.cur; if (!c) return;
  const text = (p.text || '').trim();
  if (!text && !p.img) return;
  const nowT = Date.now();
  if (nowT - lastPostAt < 350) { toast('Sending too fast. Wait a moment.', true); return; }
  lastPostAt = nowT;
  if (prefs.notif && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});

  const key = db.ref(c.base + '/messages').push().key;
  const me = S.me.uid, other = c.uid, preview = (p.customPreview || (p.img ? '📷 ' + (text || 'Photo') : formatMessagePreview(text))).slice(0, 120);
  const me = S.me.uid, other = c.uid, preview = (p.customPreview || (p.img ? '📷 ' + (text || 'Photo') : formatMessagePreview(text))).slice(0, 120);
  c.pending.add(key);
  const msg = { uid: me, timestamp: TS }, up = {};
  if (text) msg.text = text;
  if (p.replyTo && p.replyTo.key) msg.replyTo = p.replyTo;
  if (p.img) {
    msg.th = p.img.th; msg.iw = p.img.iw; msg.ih = p.img.ih;
    up[c.base + '/images/' + key] = p.img.full;
    cacheImage(c.base + '/' + key, p.img.full);
  }
  up[c.base + '/messages/' + key] = msg;
  if (isGroup(other)) {
    const g = S.groups.get(other) || {};
    const sName = firstName(S.me.name);
    Object.keys(g.members || { [me]: 'admin' }).forEach(muid => {
      up['userChats/' + muid + '/' + other + '/last'] = preview;
      up['userChats/' + muid + '/' + other + '/ts'] = TS;
      up['userChats/' + muid + '/' + other + '/from'] = me;
      up['userChats/' + muid + '/' + other + '/senderName'] = sName;
      up['userChats/' + muid + '/' + other + '/unread'] = muid === me ? 0 : firebase.database.ServerValue.increment(1);
    });
  } else {
    up['userChats/' + me + '/' + other + '/last'] = preview;
    up['userChats/' + me + '/' + other + '/ts'] = TS;
    up['userChats/' + me + '/' + other + '/from'] = me;
    up['userChats/' + me + '/' + other + '/unread'] = 0;
    up['userChats/' + other + '/' + me + '/last'] = preview;
    up['userChats/' + other + '/' + me + '/ts'] = TS;
    up['userChats/' + other + '/' + me + '/from'] = me;
    up['userChats/' + other + '/' + me + '/unread'] = firebase.database.ServerValue.increment(1);
  }
  try {
    await db.ref().update(up);
    c.pending.delete(key);
  } catch (e) {
    c.pending.delete(key); c.failed.set(key, p);
    onDenied(e); toast(p.img ? 'Photo not sent.' : 'Message not sent.', true);
  }
  const row = c.els.get(key); if (row) tickState(row);
}
let lpAt = 0;
msgsEl.addEventListener('click', e => {
  if (Date.now() - lpAt < 700) return;                      // a long-press just opened the menu
  const qr = e.target.closest('.qreply');
  if (qr && S.cur) {
    const targetRow = S.cur.els.get(qr.dataset.rkey);
    if (targetRow) {
      targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetRow.classList.remove('flash');
      void targetRow.offsetWidth;
      targetRow.classList.add('flash');
    } else toast('Original message is further up or expired.');
    return;
  }
  const k = e.target.closest('.tick[data-s="fail"]');
  if (k) {                                                   // retry a failed message
    const c = S.cur, row = k.closest('.msg'), key = row.dataset.key, payload = c.failed.get(key);
    c.failed.delete(key); c.keys.delete(key); c.els.delete(key);
    c.msgs = c.msgs.filter(m => m.key !== key); row.remove();
    post(payload); return;
  }
  const im = e.target.closest('.mimg');
  if (im) { openImage(im.closest('.msg').dataset.key); return; }
  const chip = e.target.closest('.chip');
  if (chip) toggleReact(chip.closest('.msg').dataset.key, chip.dataset.e);
});

/* ═══ Photos in chat (stored in the database, so no paid storage is needed) ═══
   Each photo = a ~300 px preview inside the message (cheap to load with the chat)
   + the full 1280 px image in chats/<chat>/images/<message>, downloaded only when opened. */
const imgCache = new Map();
function cacheImage(k, v) { imgCache.set(k, v); if (imgCache.size > 8) imgCache.delete(imgCache.keys().next().value); }
async function loadBitmap(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    const url = URL.createObjectURL(file);
    try { return await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); }
    finally { URL.revokeObjectURL(url); }
  }
}
function toJpeg(src, maxEdge, q, limit) {                  // shrink quality, then size, until it fits the limit
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight, k = Math.min(1, maxEdge / Math.max(w, h));
  let cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k)), out = '';
  for (let i = 0; i < 10; i++) {
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.drawImage(src, 0, 0, cw, ch);
    out = cv.toDataURL('image/jpeg', q);
    if (out.length <= limit) return { url: out, w: cw, h: ch };
    if (q > .5) q -= .1; else { cw = Math.max(1, Math.round(cw * .85)); ch = Math.max(1, Math.round(ch * .85)); }
  }
  throw new Error('image too large');
}
async function prepareImage(file) {
  const src = await loadBitmap(file);
  try {
    const full = toJpeg(src, 1280, .75, 300000), th = toJpeg(src, 300, .6, 20000);
    return { full: full.url, th: th.url, iw: full.w, ih: full.h };
  } finally { if (src.close) src.close(); }
}
let outgoing = null;
async function pickImage(file) {
  if (!file || !S.cur) return;
  if (!/^image\//.test(file.type)) return toast('Choose an image file.', true);
  if (file.size > 30e6) return toast('That photo is too large (30 MB max).', true);
  try { outgoing = await prepareImage(file); } catch { return toast('Couldn’t read that image.', true); }
  $('#snd-img').src = outgoing.full; $('#snd-cap').value = '';
  $('#dlg-send').showModal(); $('#snd-cap').focus();
}
$('#attach').addEventListener('click', () => $('#img-file').click());
let pollOptionsState = ['', ''];
function renderPollModalOptions() {
  const box = $('#poll-opts-box');
  const lbl = $('#poll-opts-lbl');
  const addBtn = $('#poll-add-opt');
  if (!box) return;
  if (lbl) lbl.textContent = 'OPTIONS (' + pollOptionsState.length + '/4)';
  if (addBtn) addBtn.hidden = pollOptionsState.length >= 4;
  box.textContent = '';
  pollOptionsState.forEach((val, idx) => {
    const row = document.createElement('div');
    row.className = 'poll-create-opt-row';
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.maxLength = 70;
    inp.placeholder = 'Option ' + (idx + 1);
    inp.value = val;
    inp.addEventListener('input', () => {
      pollOptionsState[idx] = inp.value;
      syncPollSubmitBtn();
    });
    row.appendChild(inp);
    if (pollOptionsState.length > 2) {
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'icon poll-rm-opt';
      rm.setAttribute('aria-label', 'Remove option');
      rm.innerHTML = '<svg class="ic" style="width:16px;height:16px"><use href="#i-x"/></svg>';
      rm.addEventListener('click', () => {
        pollOptionsState.splice(idx, 1);
        renderPollModalOptions();
        syncPollSubmitBtn();
      });
      row.appendChild(rm);
    }
    box.appendChild(row);
  });
}
function syncPollSubmitBtn() {
  const q = ($('#poll-q-in') ? $('#poll-q-in').value.trim() : '');
  const validOpts = [...new Set(pollOptionsState.map(s => s.trim()).filter(Boolean))];
  if ($('#poll-send-btn')) $('#poll-send-btn').disabled = !(q.length > 0 && validOpts.length >= 2);
}
function openCreatePollModal() {
  if (!S.cur || !$('#dlg-poll-create')) return;
  triggerSingleTouchHaptic(10);
  pollOptionsState = ['', ''];
  if ($('#poll-q-in')) $('#poll-q-in').value = '';
  renderPollModalOptions();
  syncPollSubmitBtn();
  $('#dlg-poll-create').showModal();
  if ($('#poll-q-in')) $('#poll-q-in').focus();
}
if ($('#poll-btn')) $('#poll-btn').addEventListener('click', openCreatePollModal);
if ($('#poll-x')) $('#poll-x').addEventListener('click', () => $('#dlg-poll-create').close());
if ($('#poll-no')) $('#poll-no').addEventListener('click', () => $('#dlg-poll-create').close());
if ($('#poll-q-in')) $('#poll-q-in').addEventListener('input', syncPollSubmitBtn);
if ($('#poll-add-opt')) {
  $('#poll-add-opt').addEventListener('click', () => {
    if (pollOptionsState.length < 4) {
      triggerSingleTouchHaptic(8);
      pollOptionsState.push('');
      renderPollModalOptions();
      syncPollSubmitBtn();
    }
  });
}
if ($('#poll-send-btn')) {
  $('#poll-send-btn').addEventListener('click', () => {
    const q = ($('#poll-q-in') ? $('#poll-q-in').value.trim() : '');
    const validOpts = [...new Set(pollOptionsState.map(s => s.trim()).filter(Boolean))];
    if (!q || validOpts.length < 2) return;
    triggerSingleTouchHaptic(12);
    $('#dlg-poll-create').close();
    sendPollMessage(q, validOpts);
  });
}
let pollOptionsState = ['', ''];
function renderPollModalOptions() {
  const box = $('#poll-opts-box');
  const lbl = $('#poll-opts-lbl');
  const addBtn = $('#poll-add-opt');
  if (!box) return;
  if (lbl) lbl.textContent = 'OPTIONS (' + pollOptionsState.length + '/4)';
  if (addBtn) addBtn.hidden = pollOptionsState.length >= 4;
  box.textContent = '';
  pollOptionsState.forEach((val, idx) => {
    const row = document.createElement('div');
    row.className = 'poll-create-opt-row';
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.maxLength = 70;
    inp.placeholder = 'Option ' + (idx + 1);
    inp.value = val;
    inp.addEventListener('input', () => {
      pollOptionsState[idx] = inp.value;
      syncPollSubmitBtn();
    });
    row.appendChild(inp);
    if (pollOptionsState.length > 2) {
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'icon poll-rm-opt';
      rm.setAttribute('aria-label', 'Remove option');
      rm.innerHTML = '<svg class="ic" style="width:16px;height:16px"><use href="#i-x"/></svg>';
      rm.addEventListener('click', () => {
        pollOptionsState.splice(idx, 1);
        renderPollModalOptions();
        syncPollSubmitBtn();
      });
      row.appendChild(rm);
    }
    box.appendChild(row);
  });
}
function syncPollSubmitBtn() {
  const q = ($('#poll-q-in') ? $('#poll-q-in').value.trim() : '');
  const validOpts = [...new Set(pollOptionsState.map(s => s.trim()).filter(Boolean))];
  if ($('#poll-send-btn')) $('#poll-send-btn').disabled = !(q.length > 0 && validOpts.length >= 2);
}
function openCreatePollModal() {
  if (!S.cur || !$('#dlg-poll-create')) return;
  triggerSingleTouchHaptic(10);
  pollOptionsState = ['', ''];
  if ($('#poll-q-in')) $('#poll-q-in').value = '';
  renderPollModalOptions();
  syncPollSubmitBtn();
  $('#dlg-poll-create').showModal();
  if ($('#poll-q-in')) $('#poll-q-in').focus();
}
if ($('#poll-btn')) $('#poll-btn').addEventListener('click', openCreatePollModal);
if ($('#poll-x')) $('#poll-x').addEventListener('click', () => $('#dlg-poll-create').close());
if ($('#poll-no')) $('#poll-no').addEventListener('click', () => $('#dlg-poll-create').close());
if ($('#poll-q-in')) $('#poll-q-in').addEventListener('input', syncPollSubmitBtn);
if ($('#poll-add-opt')) {
  $('#poll-add-opt').addEventListener('click', () => {
    if (pollOptionsState.length < 4) {
      triggerSingleTouchHaptic(8);
      pollOptionsState.push('');
      renderPollModalOptions();
      syncPollSubmitBtn();
    }
  });
}
if ($('#poll-send-btn')) {
  $('#poll-send-btn').addEventListener('click', () => {
    const q = ($('#poll-q-in') ? $('#poll-q-in').value.trim() : '');
    const validOpts = [...new Set(pollOptionsState.map(s => s.trim()).filter(Boolean))];
    if (!q || validOpts.length < 2) return;
    triggerSingleTouchHaptic(12);
    $('#dlg-poll-create').close();
    sendPollMessage(q, validOpts);
  });
}
$('#img-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; pickImage(f); });
inEl.addEventListener('paste', e => {                       // paste a screenshot or copied image (desktop)
  const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type));
  if (f) { e.preventDefault(); pickImage(f); }
});
const closeSend = () => { outgoing = null; $('#dlg-send').close(); };
$('#snd-no').addEventListener('click', closeSend);
$('#snd-x').addEventListener('click', closeSend);
$('#dlg-send').addEventListener('close', () => $('#snd-img').removeAttribute('src'));
$('#snd-go').addEventListener('click', () => {
  if (!outgoing) return;
  const img = outgoing, text = $('#snd-cap').value, replyTo = S.cur && S.cur.replyingTo;
  outgoing = null; clearCtxBar(); $('#dlg-send').close();
  post({ text, img, replyTo });
});
$('#snd-cap').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#snd-go').click(); } });

async function openImage(key, isOneTime = false) {
  const c = S.cur, m = c && c.msgs.find(x => x.key === key); if (!m || (!m.th && !isOneTime)) return;
async function openImage(key, isOneTime = false) {
  const c = S.cur, m = c && c.msgs.find(x => x.key === key); if (!m || (!m.th && !isOneTime)) return;
  const ck = c.base + '/' + key, img = $('#iv-img'), st = $('#iv-st'), save = $('#iv-save');
  img.dataset.k = ck; img.src = (m.th && m.th !== '1x') ? m.th : ''; save.hidden = true; st.textContent = 'Loading photo…'; st.hidden = false;
  img.dataset.k = ck; img.src = (m.th && m.th !== '1x') ? m.th : ''; save.hidden = true; st.textContent = 'Loading photo…'; st.hidden = false;
  $('#dlg-img').showModal();
  try {
    let full = imgCache.get(ck);
    if (!full) { full = (await db.ref(c.base + '/images/' + key).once('value')).val(); if (full && !isOneTime) cacheImage(ck, full); }
    if (img.dataset.k !== ck) return;
    if (full) {
      img.src = full;
      save.href = full;
      save.hidden = !!isOneTime;
      st.hidden = true;
      if (isOneTime) {
        openedOneTimeKeys.add(key);
        c.reacts[key] = { ...(c.reacts[key] || {}), [S.me.uid]: '1x_open' };
        db.ref(c.base + '/reactions/' + key + '/' + S.me.uid).set('1x_open').catch(() => {});
        db.ref(c.base + '/images/' + key).remove().catch(() => {});
        imgCache.delete(ck);
        rerender();
      }
    } else {
      st.textContent = isOneTime ? 'This one-time photo has already been opened.' : 'The full photo isn’t available.';
    }
    if (!full) { full = (await db.ref(c.base + '/images/' + key).once('value')).val(); if (full && !isOneTime) cacheImage(ck, full); }
    if (img.dataset.k !== ck) return;
    if (full) {
      img.src = full;
      save.href = full;
      save.hidden = !!isOneTime;
      st.hidden = true;
      if (isOneTime) {
        openedOneTimeKeys.add(key);
        c.reacts[key] = { ...(c.reacts[key] || {}), [S.me.uid]: '1x_open' };
        db.ref(c.base + '/reactions/' + key + '/' + S.me.uid).set('1x_open').catch(() => {});
        db.ref(c.base + '/images/' + key).remove().catch(() => {});
        imgCache.delete(ck);
        rerender();
      }
    } else {
      st.textContent = isOneTime ? 'This one-time photo has already been opened.' : 'The full photo isn’t available.';
    }
  } catch (e) { onDenied(e); if (img.dataset.k === ck) st.textContent = 'Couldn’t load the full photo.'; }
}
$('#iv-x').addEventListener('click', () => $('#dlg-img').close());
$('#dlg-img').addEventListener('click', e => { if (e.target.id === 'dlg-img') $('#dlg-img').close(); });
$('#dlg-img').addEventListener('close', () => { const i = $('#iv-img'); i.removeAttribute('src'); i.dataset.k = ''; });

/* ── reactions + copy (long-press on touch, right-click on desktop) ── */
const EMOJI = ['💜', '❤️', '😂', '😮', '😢', '🔥', '👍'];
const EMOJI = ['💜', '❤️', '😂', '😮', '😢', '🔥', '👍'];
function toggleReact(key, emoji) {
  const c = S.cur; if (!c) return;
  const ref = db.ref(c.base + '/reactions/' + key + '/' + S.me.uid);
  if ((c.reacts[key] || {})[S.me.uid] === emoji) ref.remove().catch(onDenied); else ref.set(emoji).catch(onDenied);
}
function openPicker(row) {
  closePicker();
  if (!row || row.classList.contains('gone') || row.dataset.heart === '1' || activeHeartHold) return;
  const c = S.cur, key = row.dataset.key, p = $('#picker'), bd = $('#picker-backdrop');
  const mine = (c.reacts[key] || {})[S.me.uid];
  const isMineMsg = row.classList.contains('mine');
  row.classList.add('ctx-focus');
  if (bd) bd.hidden = false;
  p.textContent = '';
  p.className = isMineMsg ? 'imsg-picker mine-align' : 'imsg-picker theirs-align';

  // 1. Apple iMessage Floating Emoji Tapback Capsule Bar
  const emo = document.createElement('div'); emo.className = 'emo imsg-emo-bar';
  EMOJI.forEach(e => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = e; if (e === mine) b.className = 'on';
    b.addEventListener('click', () => { toggleReact(key, e); closePicker(); }); emo.appendChild(b);
  });

  // 2. iOS Frosted Glass Vertical Action Menu next to / below the message
  const acts = document.createElement('div'); acts.className = 'acts imsg-ctx-menu';
  const mkAct = (label, iconHref, isDanger, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    if (isDanger) b.className = 'del';
    b.innerHTML = '<span>' + label + '</span><svg class="ic"><use href="' + iconHref + '"/></svg>';
    b.addEventListener('click', fn);
    return b;
  };
  const msgObj = c.msgs.find(x => x.key === key);
  if (msgObj && !msgObj.del) {
    acts.appendChild(mkAct('Reply', '#i-reply', false, () => { closePicker(); startReply(msgObj); }));
    if (!isOneTimePhotoMessage(msgObj.text, msgObj.th) && window.__cognitoOpenForward) {
      acts.appendChild(mkAct('Forward', '#i-up', false, () => { closePicker(); window.__cognitoOpenForward(msgObj); }));
    }
    if (!isOneTimePhotoMessage(msgObj.text, msgObj.th) && window.__cognitoOpenForward) {
      acts.appendChild(mkAct('Forward', '#i-up', false, () => { closePicker(); window.__cognitoOpenForward(msgObj); }));
    }
    const isPinned = c.pinnedMsg && c.pinnedMsg.key === key;
    acts.appendChild(mkAct(isPinned ? 'Unpin' : 'Pin', '#i-pin', false, () => {
      closePicker();
      if (isPinned) db.ref(c.base + '/pinned').remove().catch(onDenied);
      else db.ref(c.base + '/pinned').set({ key, uid: msgObj.uid, by: S.me.uid, ts: TS, text: formatMessagePreview(msgObj.text, !!msgObj.th).slice(0, 200) }).catch(onDenied);
      else db.ref(c.base + '/pinned').set({ key, uid: msgObj.uid, by: S.me.uid, ts: TS, text: formatMessagePreview(msgObj.text, !!msgObj.th).slice(0, 200) }).catch(onDenied);
    }));
  }
  if (msgObj && msgObj.uid === S.me.uid && !msgObj.del && !c.pending.has(key) && !c.failed.has(key) && !isPollMessage(msgObj.text)) {
  if (msgObj && msgObj.uid === S.me.uid && !msgObj.del && !c.pending.has(key) && !c.failed.has(key) && !isPollMessage(msgObj.text)) {
    acts.appendChild(mkAct('Edit', '#i-edit', false, () => { closePicker(); startEdit(msgObj); }));
  }
  if (msgObj && msgObj.text) {
    acts.appendChild(mkAct('Copy', '#i-chat', false, () => {
      if (navigator.clipboard) navigator.clipboard.writeText(msgObj.text).catch(() => {});
      toast('Copied to clipboard');
      closePicker();
    }));
  }
  acts.appendChild(mkAct('Delete', '#i-trash', true, () => { closePicker(); openDelete(key); }));

  p.append(emo, acts); p.hidden = false;
  const bub = row.querySelector('.bub');
  const r = bub.getBoundingClientRect();
  const emoW = emo.offsetWidth || 268, emoH = emo.offsetHeight || 48;
  const menuW = acts.offsetWidth || 200, menuH = acts.offsetHeight || 180;

  // Position Emoji Bar right above the message bubble
  let emoLeft = isMineMsg ? (r.right - emoW) : r.left;
  emoLeft = Math.max(10, Math.min(emoLeft, innerWidth - emoW - 10));
  let emoTop = r.top - emoH - 8;
  if (emoTop < 12) emoTop = Math.min(innerHeight - emoH - menuH - 20, r.top + 8);
  emo.style.left = emoLeft + 'px';
  emo.style.top = emoTop + 'px';

  // Position Context Menu right below / beside the message bubble
  let menuLeft = isMineMsg ? (r.right - menuW) : r.left;
  menuLeft = Math.max(10, Math.min(menuLeft, innerWidth - menuW - 10));
  let menuTop = r.bottom + 8;
  if (menuTop + menuH > innerHeight - 12) {
    menuTop = Math.max(emoTop + emoH + 8, innerHeight - menuH - 12);
  }
  acts.style.left = menuLeft + 'px';
  acts.style.top = menuTop + 'px';
}
function closePicker() {
  const p = $('#picker'), bd = $('#picker-backdrop');
  if (p) p.hidden = true;
  if (bd) bd.hidden = true;
  $$('.msg.ctx-focus').forEach(el => el.classList.remove('ctx-focus'));
}
const HEART_EMOJI_RE = /^(?:❤️|❤|♥️|♥|💖|💗|💓|💞|💕|💘|💝|🩷|🧡|💛|💚|💙|🩵|💜|🖤|🩶|🤍|🤎|❣️|🫶|🫀|\u2764|\u2665|\uFE0F|\s)+$/u;
function isHeartEmojiMsg(txt) {
  const s = String(txt || '').trim();
  return s.length > 0 && s.length <= 24 && HEART_EMOJI_RE.test(s);
}
let activeHeartHold = null;
let heartGraceTimer = 0;
let heartFloatInterval = 0;
let heartRepeatBeatInterval = 0;
let heartClimaxCleanupTimer = 0;
const syncedHeartBursts = new Set();
const ROMANTIC_PARTICLES = ['💜', '💜', '✨', '🔮', '💜', '💫', '🪻', '✨'];
const ROMANTIC_PARTICLES = ['💜', '💜', '✨', '🔮', '💜', '💫', '🪻', '✨'];

let hapticsSwitchLbl = null;
function triggerSingleTouchHaptic(ms) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {}
  try {
    if (window.CognitoAndroid && window.CognitoAndroid.vibrate) {
      window.CognitoAndroid.vibrate(ms);
    }
  } catch {}
  // Safari iOS 18+ Taptic Engine switch fallback
  try {
    if (!navigator.vibrate) {
      if (!hapticsSwitchLbl) {
        hapticsSwitchLbl = document.createElement('label');
        hapticsSwitchLbl.style.cssText = 'position:fixed;opacity:0;pointer-events:none;left:-9999px;top:-9999px';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.setAttribute('switch', '');
        hapticsSwitchLbl.appendChild(cb);
        document.body.appendChild(hapticsSwitchLbl);
      }
      hapticsSwitchLbl.click();
    }
  } catch {}
}

function vibrate3Times() {
  // Smooth, intimate 3-touch minimal haptic pattern (like two fingertips gently touching 3 times)
  let nativeHandled = false;
  try {
    if (window.CognitoAndroid && typeof window.CognitoAndroid.vibratePattern === 'function') {
      window.CognitoAndroid.vibratePattern('0,58,175,58,175,72');
      nativeHandled = true;
    }
  } catch {}
  if (!nativeHandled) {
    try {
      if (navigator.vibrate) {
        navigator.vibrate([58, 175, 58, 175, 72]);
      }
    } catch {}
    [0, 233, 466].forEach((delay, idx) => {
      setTimeout(() => {
        try {
          if (window.CognitoAndroid && window.CognitoAndroid.vibrate) {
            window.CognitoAndroid.vibrate(idx === 2 ? 72 : 58);
          } else if (!navigator.vibrate) {
            triggerSingleTouchHaptic(idx === 2 ? 72 : 58);
          }
        } catch {}
      }, delay);
    });
  }
  // Soft, intimate low-frequency heartbeat pulse (zero music/chime)
  if (prefs.sound) {
    unlockAudio();
    if (ac) {
      try {
        ac.resume();
        [0, 0.233, 0.466].forEach((offset, idx) => {
          const t = ac.currentTime + offset;
          // Lub (warm soft pulse)
          const o1 = ac.createOscillator(), g1 = ac.createGain();
          o1.type = 'sine';
          o1.frequency.setValueAtTime(idx === 2 ? 92 : 84, t);
          o1.frequency.exponentialRampToValueAtTime(42, t + 0.095);
          g1.gain.setValueAtTime(0.001, t);
          g1.gain.exponentialRampToValueAtTime(0.24, t + 0.016);
          g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.105);
          o1.connect(g1); g1.connect(ac.destination);
          o1.start(t); o1.stop(t + 0.11);

          // Dub (gentle secondary touch)
          const t2 = t + 0.085;
          const o2 = ac.createOscillator(), g2 = ac.createGain();
          o2.type = 'sine';
          o2.frequency.setValueAtTime(72, t2);
          o2.frequency.exponentialRampToValueAtTime(36, t2 + 0.08);
          g2.gain.setValueAtTime(0.001, t2);
          g2.gain.exponentialRampToValueAtTime(0.16, t2 + 0.014);
          g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.09);
          o2.connect(g2); g2.connect(ac.destination);
          o2.start(t2); o2.stop(t2 + 0.095);
        });
      } catch {}
    }
  }
}

function spawnHeartParticle(b, burstMode) {
  if (!b || !b.isConnected) return;
  const activeCount = b.querySelectorAll('.heart-float-p').length;
  if (activeCount >= (burstMode ? 14 : 6)) return;
  const p = document.createElement('span');
  p.className = 'heart-float-p';
  p.textContent = ROMANTIC_PARTICLES[Math.floor(Math.random() * ROMANTIC_PARTICLES.length)];
  const angle = burstMode
    ? (Math.random() * Math.PI * 2)
    : (-Math.PI / 2 + (Math.random() - 0.5) * 1.35);
  const dist = burstMode ? (52 + Math.random() * 78) : (42 + Math.random() * 48);
  const dx = Math.round(Math.cos(angle) * dist);
  const dy = Math.round(Math.sin(angle) * dist - (burstMode ? 20 : 34));
  const sz = burstMode ? Math.round(16 + Math.random() * 14) : Math.round(14 + Math.random() * 9);
  const dur = (burstMode ? (0.95 + Math.random() * 0.45) : (0.95 + Math.random() * 0.35)).toFixed(2) + 's';
  const rot = Math.round((Math.random() - 0.5) * 60) + 'deg';
  p.style.setProperty('--dx', dx + 'px');
  p.style.setProperty('--dy', dy + 'px');
  p.style.setProperty('--sz', sz + 'px');
  p.style.setProperty('--dur', dur);
  p.style.setProperty('--rot', rot);
  b.appendChild(p);
  setTimeout(() => p.remove(), 1450);
}

function triggerRomanticClimaxBurst(b) {
  if (!b || !b.isConnected) return;
  // 3 staggered neon shockwaves matching the 3 smooth haptic touches (GPU-composited)
  [0, 233, 466].forEach(delay => {
    setTimeout(() => {
      if (!b.isConnected) return;
      const sw = document.createElement('span');
      sw.className = 'heart-shockwave';
      b.appendChild(sw);
      setTimeout(() => sw.remove(), 860);
    }, delay);
  });
  // Smooth 10-particle burst (60/120fps zero-lag budget)
  for (let i = 0; i < 10; i++) {
    setTimeout(() => spawnHeartParticle(b, true), i * 48);
  }
}

function updateConvHeartDimState() {
  const conv = $('#conv'); if (!conv) return;
  const anySpot = !!msgsEl.querySelector('.msg.heart-spotlight');
  const anySync = !!msgsEl.querySelector('.bub.heart-msg.heart-sync-active');
  conv.classList.toggle('heart-dim-active', anySpot);
  conv.classList.toggle('heart-sync-climax', anySync);
  const cStack = $('.chat-center-stack', conv);
  if (cStack) {
    cStack.classList.toggle('heart-glow-active', anySpot);
    cStack.classList.toggle('heart-glow-climax', anySync);
  }
  const pcard = $('#pcard');
  const dlgCard = $('#dlg-card');
  if (pcard) {
    pcard.classList.toggle('heart-glow-active', anySpot);
    pcard.classList.toggle('heart-glow-climax', anySync);
  }
  if (dlgCard) {
    dlgCard.classList.toggle('heart-glow-active', anySpot);
    dlgCard.classList.toggle('heart-glow-climax', anySync);
  }
  const pfHero = $('.pf-card-hero');
  if (pfHero) {
    pfHero.classList.toggle('heart-glow-active', anySpot);
    pfHero.classList.toggle('heart-glow-climax', anySync);
  }
}

function syncHeartHoldState(key) {
  const c = S.cur; if (!c) return;
  const row = c.els.get(key); if (!row) return;
  const b = row.querySelector('.bub.heart-msg'); if (!b) return;
  const holdersObj = c.reacts['h_' + key] || {};
  const holderUids = Object.keys(holdersObj).filter(u => holdersObj[u]);
  const iAmHolding = !!(S.me && holdersObj[S.me.uid]);
  const peerHolding = holderUids.some(u => !S.me || u !== S.me.uid);
  const bothHolding = iAmHolding && peerHolding;
  const anyHolding = iAmHolding || peerHolding;

  row.classList.toggle('heart-spotlight', anyHolding || b.classList.contains('heart-sync-active'));
  b.classList.toggle('heart-holding', iAmHolding);
  b.classList.toggle('heart-peer-holding', peerHolding);

  let pill = b.querySelector('.heart-hold-pill');
  if (anyHolding) {
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'heart-hold-pill';
      b.appendChild(pill);
    }
    pill.textContent = bothHolding
      ? '💜 Hearts Connected ×3 ✨'
      : (iAmHolding ? '💜 Holding… waiting for partner' : '🔮 Partner is holding 💜 Hold too!');
      ? '💜 Hearts Connected ×3 ✨'
      : (iAmHolding ? '💜 Holding… waiting for partner' : '🔮 Partner is holding 💜 Hold too!');
  } else if (pill && !b.classList.contains('heart-sync-active')) {
    pill.remove();
  }
  const timeEl = b.querySelector('time');
  if (timeEl) {
    const ts = Number(row.dataset.ts) || Date.now();
    timeEl.textContent = anyHolding ? 'Holding 💜' : ('Hold 💜 · ' + fmtTime(ts));
  }
  const timeEl = b.querySelector('time');
  if (timeEl) {
    const ts = Number(row.dataset.ts) || Date.now();
    timeEl.textContent = anyHolding ? 'Holding 💜' : ('Hold 💜 · ' + fmtTime(ts));
  }

  // Manage continuous floating mini-hearts while held (smooth 320ms cadence)
  if (anyHolding && !heartFloatInterval) {
    spawnHeartParticle(b, false);
    heartFloatInterval = setInterval(() => {
      const activeBub = msgsEl.querySelector('.bub.heart-msg.heart-holding, .bub.heart-msg.heart-peer-holding');
      if (activeBub) spawnHeartParticle(activeBub, false);
      else { clearInterval(heartFloatInterval); heartFloatInterval = 0; }
    }, 320);
  } else if (!anyHolding && heartFloatInterval) {
    clearInterval(heartFloatInterval);
    heartFloatInterval = 0;
  }

  if (bothHolding) {
    clearTimeout(heartClimaxCleanupTimer);
    if (!syncedHeartBursts.has(key)) {
      syncedHeartBursts.add(key);
      b.classList.add('heart-sync-active');
      vibrate3Times();
      triggerRomanticClimaxBurst(b);
      clearInterval(heartRepeatBeatInterval);
      heartRepeatBeatInterval = setInterval(() => {
        if (b.classList.contains('heart-holding') && b.classList.contains('heart-peer-holding')) {
          vibrate3Times();
          triggerRomanticClimaxBurst(b);
        } else {
          clearInterval(heartRepeatBeatInterval);
          heartRepeatBeatInterval = 0;
        }
      }, 1650);
    }
  } else {
    syncedHeartBursts.delete(key);
    clearInterval(heartRepeatBeatInterval);
    heartRepeatBeatInterval = 0;
    if (b.classList.contains('heart-sync-active')) {
      clearTimeout(heartClimaxCleanupTimer);
      heartClimaxCleanupTimer = setTimeout(() => {
        b.classList.remove('heart-sync-active');
        const stillHolding = b.classList.contains('heart-holding') || b.classList.contains('heart-peer-holding');
        if (!stillHolding) {
          row.classList.remove('heart-spotlight');
          const p = b.querySelector('.heart-hold-pill');
          if (p) p.remove();
        }
        updateConvHeartDimState();
      }, 650);
    }
  }
  updateConvHeartDimState();
}

function startHeartHold(c, key) {
  if (!c || !S.me || !key) return;
  closePicker();
  if (window.getSelection) {
    try { window.getSelection().removeAllRanges(); } catch {}
  }
  clearTimeout(heartGraceTimer);
  if (activeHeartHold && activeHeartHold.key === key && activeHeartHold.c === c) {
    activeHeartHold.fingerDown = true;
    return;
  }
  endHeartHold(true);
  unlockAudio();
  const ref = db.ref(c.base + '/reactions/h_' + key + '/' + S.me.uid);
  activeHeartHold = { c, key, ref, startedAt: Date.now(), fingerDown: true };
  triggerSingleTouchHaptic(22);
  ref.onDisconnect().remove().catch(() => {});
  ref.set('1').catch(() => {});
  c.reacts['h_' + key] = { ...(c.reacts['h_' + key] || {}), [S.me.uid]: '1' };
  syncHeartHoldState(key);
}

function endHeartHold(immediate) {
  clearTimeout(heartGraceTimer);
  if (!activeHeartHold) return;
  activeHeartHold.fingerDown = false;
  const elapsed = Date.now() - (activeHeartHold.startedAt || 0);
  if (!immediate && elapsed < 750) {
    // Keep romantic dim & hold active briefly on quick taps so both users can easily connect
    heartGraceTimer = setTimeout(() => endHeartHold(true), 750 - elapsed);
    return;
  }
  const { c, key, ref } = activeHeartHold;
  activeHeartHold = null;
  ref.onDisconnect().cancel().catch(() => {});
  ref.remove().catch(() => {});
  if (c && c.reacts['h_' + key] && S.me) {
    delete c.reacts['h_' + key][S.me.uid];
    syncHeartHoldState(key);
  } else {
    updateConvHeartDimState();
  }
}

let lp = null, swipe = null;
const cancelLP = (immediateHeart) => {
  if (lp) {
    if (lp.b) lp.b.classList.remove('holding');
    clearTimeout(lp.t); lp = null;
  }
  endHeartHold(immediateHeart);
};
const endSwipe = trigger => {
  endHeartHold(false);
  if (!swipe) return;
  const { row, key, ready } = swipe;
  swipe = null;
  row.classList.remove('swiping', 'reply-ready', 'reply-ready-left');
  row.style.transform = '';
  if (trigger && ready && S.cur) {
    const m = S.cur.msgs.find(x => x.key === key);
    if (m && !m.del) { lpAt = Date.now(); startReply(m); }
  }
};
function beginSlideGesture(target, cx, cy) {
  const b = target.closest('.bub'); if (!b) return;
  const row = b.closest('.msg');
  if (!row || row.classList.contains('gone')) return;
  const key = row.dataset.key;
  const isHeart = row.dataset.heart === '1';
  if (isHeart) {
    closePicker();
    b.classList.add('holding');
    if (lp) { clearTimeout(lp.t); lp = null; }
    lpAt = Date.now();
    startHeartHold(S.cur, key);
    swipe = { row, key, x: cx, y: cy, active: false, ready: false, isHeart: true };
    return;
  }
  b.classList.add('holding');
  cancelLP(true);
  lp = {
    x: cx, y: cy, b,
    t: setTimeout(() => {
      lp = null; swipe = null; lpAt = Date.now();
      b.classList.remove('holding');
      openPicker(row);
      if (navigator.vibrate) navigator.vibrate(8);
    }, 440),
  };
  swipe = { row, key, x: cx, y: cy, active: false, ready: false, isHeart: false };
}
function moveSlideGesture(cx, cy, ev) {
  if (lp && Math.hypot(cx - lp.x, cy - lp.y) > 12) cancelLP(true);
  if (!swipe) return;
  const dx = cx - swipe.x, dy = cy - swipe.y, adx = Math.abs(dx), ady = Math.abs(dy);
  const threshold = swipe.isHeart ? 38 : 12;
  if (!swipe.active) {
    if (adx > threshold && ady < adx * 0.7) {
      swipe.active = true;
      cancelLP(true);
      swipe.row.classList.add('swiping');
    } else if (ady > (swipe.isHeart ? 42 : 16)) {
      if (swipe.isHeart) cancelLP(true);
      swipe = null;
      return;
    }
  }
  if (swipe && swipe.active) {
    if (ev && ev.cancelable) ev.preventDefault();
    const dir = dx >= 0 ? 1 : -1;
    const shift = dir * Math.min(68, adx * 0.68);
    swipe.row.style.transform = 'translateX(' + shift + 'px)';
    const nowReady = adx >= 44;
    if (nowReady !== swipe.ready) {
      swipe.ready = nowReady;
      swipe.row.classList.toggle('reply-ready', nowReady && dir > 0);
      swipe.row.classList.toggle('reply-ready-left', nowReady && dir < 0);
      if (nowReady && navigator.vibrate) navigator.vibrate(10);
    }
  }
}
msgsEl.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) return;
  beginSlideGesture(e.target, e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
msgsEl.addEventListener('touchmove', e => {
  if (!e.touches.length) return;
  moveSlideGesture(e.touches[0].clientX, e.touches[0].clientY, e);
}, { passive: false });
msgsEl.addEventListener('touchend', () => { cancelLP(false); endSwipe(true); }, { passive: true });
msgsEl.addEventListener('touchcancel', () => { cancelLP(true); endSwipe(false); }, { passive: true });
msgsEl.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') return;
  beginSlideGesture(e.target, e.clientX, e.clientY);
});
msgsEl.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  moveSlideGesture(e.clientX, e.clientY, e);
});
msgsEl.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') { cancelLP(false); endSwipe(true); } }, { passive: true });
msgsEl.addEventListener('scroll', () => { if (!activeHeartHold) { cancelLP(true); endSwipe(false); } }, { passive: true });
msgsEl.addEventListener('contextmenu', e => {
  const b = e.target.closest('.bub');
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  const row = b.closest('.msg');
  if (!row || row.dataset.heart === '1') return;
  openPicker(row);
});
document.addEventListener('pointerdown', e => { if (!e.target.closest('#picker')) closePicker(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePicker(); });
$('#c-back').addEventListener('click', back);

/* ── delete a message: for me, or for everyone (your own messages) ── */
let delKey = null;
function openDelete(key) {
  const c = S.cur, m = c && c.msgs.find(x => x.key === key); if (!m) return;
  if (c.pending.has(key) || c.failed.has(key)) { toast('Wait until it has been sent.', true); return; }
  delKey = key;
  $('#dm-all').hidden = !(m.uid === S.me.uid && !m.del);
  $('#dlg-msg').showModal();
}
$('#dm-no').addEventListener('click', () => $('#dlg-msg').close());
$('#dm-me').addEventListener('click', () => { const k = delKey; $('#dlg-msg').close(); deleteForMe(k); });
$('#dm-all').addEventListener('click', () => { const k = delKey; $('#dlg-msg').close(); deleteForAll(k); });
async function deleteForMe(key) {
  const c = S.cur; if (!c) return;
  const row = c.els.get(key);
  if (row) {
    row.classList.add('tg-disintegrating');
    await new Promise(r => setTimeout(r, 320));
  }
  const row = c.els.get(key);
  if (row) {
    row.classList.add('tg-disintegrating');
    await new Promise(r => setTimeout(r, 320));
  }
  try {
    await db.ref(c.base + '/hidden/' + S.me.uid + '/' + key).set(true);
    if (!c.hidden.has(key)) { c.hidden.add(key); rerender(); }
  } catch (e) { onDenied(e); toast('Couldn’t delete the message.', true); }
}
async function deleteForAll(key) {
  const c = S.cur, m = c && c.msgs.find(x => x.key === key); if (!m) return;
  const b = c.base + '/messages/' + key, up = {};
  up[b + '/text'] = null; up[b + '/th'] = null; up[b + '/iw'] = null; up[b + '/ih'] = null; up[b + '/del'] = true;
  if (m.th) up[c.base + '/images/' + key] = null;
  const wasLast = c.msgs[c.msgs.length - 1] === m, me = S.me.uid, other = c.uid;
  try {
    await db.ref().update(up);
    imgCache.delete(c.base + '/' + key);
    if (S.cur === c && !m.del) { ['text', 'th', 'iw', 'ih'].forEach(k => delete m[k]); m.del = true; rerender(); }
    if (wasLast) {                              // keep the chat-list previews honest (best effort)
      db.ref('userChats/' + me + '/' + other + '/last').set('🚫 Message deleted').catch(() => {});
      if (S.contacts.has(other) && !S.blocked.has(other)) db.ref('userChats/' + other + '/' + me + '/last').set('🚫 Message deleted').catch(() => {});
    }
  } catch (e) { onDenied(e); toast('Couldn’t delete the message.', true); }
}

/* ── confirm dialog, chat menu, blocking ── */
function ask(title, text, okLabel) {
  return new Promise(res => {
    $('#cf-t').textContent = title; $('#cf-p').textContent = text; $('#cf-ok').textContent = okLabel;
    const d = $('#dlg-confirm'); let done = false;
    const fin = v => { if (done) return; done = true; if (d.open) d.close(); res(v); };
    $('#cf-ok').onclick = () => fin(true); $('#cf-no').onclick = () => fin(false); d.onclose = () => fin(false);
    d.showModal();
  });
}
async function blockUser(uid) {
  const me = S.me.uid, up = {};
  up['blocks/' + me + '/' + uid] = TS;
  if (S.incoming.has(uid)) up['requests/' + me + '/' + uid] = null;     // drop a pending request from them
  try { await db.ref().update(up); }
  catch (e) { onDenied(e); toast('Couldn’t block them.', true); }
}
async function unblockUser(uid) {
  try { await db.ref('blocks/' + S.me.uid + '/' + uid).remove(); }
  catch (e) { onDenied(e); toast('Couldn’t unblock them.', true); }
  refreshActions();
}
function closeChatDropdown() {
  const dd = $('#chat-dropdown');
  if (dd) dd.hidden = true;
}
async function toggleChatTtlModeForPeer(peerUid) {
  if (!S.me || !peerUid) return;
  const cid = chatId(S.me.uid, peerUid);
  const cur = chatTtlModes.get(cid) || (S.cur && S.cur.uid === peerUid ? S.cur.ttlMode : 'permanent');
  const next = cur === '24h' ? 'permanent' : '24h';
  chatTtlModes.set(cid, next);
  if (S.cur && S.cur.uid === peerUid) S.cur.ttlMode = next;
  syncTtlBannerText(cid);
  if (activeProfileUid === peerUid) renderUserProfileScreen(peerUid);
  if (activeGroupProfileGid === peerUid) renderGroupProfileScreen(peerUid);
  try {
    await db.ref('chats/' + cid + '/ttlMode').set(next);
async function toggleChatTtlModeForPeer(peerUid) {
  if (!S.me || !peerUid) return;
  const cid = chatId(S.me.uid, peerUid);
  const cur = chatTtlModes.get(cid) || (S.cur && S.cur.uid === peerUid ? S.cur.ttlMode : 'permanent');
  const next = cur === '24h' ? 'permanent' : '24h';
  chatTtlModes.set(cid, next);
  if (S.cur && S.cur.uid === peerUid) S.cur.ttlMode = next;
  syncTtlBannerText(cid);
  if (activeProfileUid === peerUid) renderUserProfileScreen(peerUid);
  if (activeGroupProfileGid === peerUid) renderGroupProfileScreen(peerUid);
  try {
    await db.ref('chats/' + cid + '/ttlMode').set(next);
    toast(next === '24h' ? 'Disappearing messages: 24 hr ⏱️' : 'Disappearing messages: Off');
  } catch (e) {
    onDenied(e);
    toast('Couldn’t change message timer. Publish latest database.rules.json.', true);
  }
}
async function toggleChatTtlMode() {
  const c = S.cur; if (!c) return;
  await toggleChatTtlModeForPeer(c.uid);
}
async function toggleChatTtlMode() {
  const c = S.cur; if (!c) return;
  await toggleChatTtlModeForPeer(c.uid);
}
$('#ttl-note').addEventListener('click', () => {
  if (navigator.vibrate) navigator.vibrate(8);
  toggleChatTtlMode();
});
if ($('#c-more')) $('#c-more').addEventListener('click', e => {
if ($('#c-more')) $('#c-more').addEventListener('click', e => {
  e.stopPropagation();
  const c = S.cur; if (!c) return;
  const dd = $('#chat-dropdown');
  if (!dd.hidden) { dd.hidden = true; return; }
  const grp = isGroup(c.uid), ix = S.index.get(c.uid) || {};
  $('#cm-pin').innerHTML = '<span>' + (ix.pinned ? 'Unpin chat' : 'Pin chat') + '</span><svg class="ic"><use href="#i-pin"/></svg>';
  syncTtlBannerText(c.cid);
  $('#cm-profile').innerHTML = '<span>' + (grp ? 'Group info & members' : 'View profile') + '</span><svg class="ic"><use href="#i-user"/></svg>';
  const b = $('#cm-block');
  b.hidden = grp;
  if (!grp) {
    const blocked = S.blocked.has(c.uid);
    b.innerHTML = '<span>' + (blocked ? 'Unblock ' : 'Block ') + firstName(nameOf(c.uid)) + '</span><svg class="ic"><use href="#i-shield"/></svg>';
    b.className = 'dd-item ' + (blocked ? '' : 'danger');
  }
  const delBtn = $('#cm-del');
  const delLbl = grp ? (isGroupAdmin(c.uid) ? 'Delete group' : 'Leave group') : 'Delete chat';
  delBtn.innerHTML = '<span>' + delLbl + '</span><svg class="ic"><use href="#i-trash"/></svg>';
  dd.hidden = false;
});
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#chat-dropdown') && !e.target.closest('#c-more')) closeChatDropdown();
}, true);
$('#cm-pin').addEventListener('click', () => { const c = S.cur; closeChatDropdown(); if (c) togglePinChat(c.uid); });
$('#cm-ttl').addEventListener('click', () => { closeChatDropdown(); toggleChatTtlMode(); });
$('#cm-profile').addEventListener('click', () => {
  const c = S.cur; closeChatDropdown(); if (!c) return;
  if (isGroup(c.uid)) openGroupInfo(c.uid); else openCard(c.uid);
});
$('#cm-del').addEventListener('click', async () => {
  const c = S.cur; closeChatDropdown(); if (!c) return;
  if (isGroup(c.uid)) { handleGroupLeaveOrDelete(c.uid); return; }
  if (await ask('Delete chat with ' + nameOf(c.uid) + '?', 'This will permanently clear all messages in this chat for both you and ' + firstName(nameOf(c.uid)) + '.', 'Delete chat')) {
    deleteChatForBoth(c.uid);
  }
});
$('#cm-block').addEventListener('click', async () => {
  const c = S.cur; closeChatDropdown(); if (!c) return;
  if (S.blocked.has(c.uid)) return unblockUser(c.uid);
  if (await ask('Block ' + nameOf(c.uid) + '?', 'They won’t be able to message you or send you requests, and they won’t see your photo, last seen or online status. They aren’t told that you blocked them.', 'Block')) blockUser(c.uid);
});
function renderBlocked() {
  const list = $('#bl-list'); list.textContent = '';
  if (!S.blocked.size) { const d = document.createElement('div'); d.className = 'empty'; d.textContent = 'You haven’t blocked anyone.'; list.appendChild(d); return; }
  [...S.blocked.keys()].forEach(uid => {
    const u = S.users.get(uid) || { uid };
    const r = document.createElement('div'); r.className = 'row'; r.dataset.uid = uid;
    const body = document.createElement('span'); body.className = 'rbody';
    const n = document.createElement('span'); n.className = 'rname'; paintName(n, uid);
    const sub = document.createElement('span'); sub.className = 'rprev'; sub.textContent = u.username ? '@' + u.username : '';
    body.append(n, sub);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pbtn line'; b.textContent = 'Unblock';
    b.addEventListener('click', () => { b.disabled = true; unblockUser(uid); });
    r.append(avw(uid, 44), body, b); list.appendChild(r);
  });
}
$('#pf-blocked').addEventListener('click', () => { renderBlocked(); $('#dlg-blocked').showModal(); });
$('#bl-x').addEventListener('click', () => $('#dlg-blocked').close());

/* ═══ Alerts: sound, notification, title badge ═══════════════ */
let ac = null;
function unlockAudio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.suspend(); } catch {} }
}
document.addEventListener('pointerdown', unlockAudio, { once: true });
function chime() {
  if (!prefs.sound || !ac || document.hidden) return;
  try {
    ac.resume();
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(1320, t + .09);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.1, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .24);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .26);
    o.onended = () => { try { ac.suspend(); } catch {} };       // let the audio hardware sleep again
  } catch {}
}
let bannerT = 0, bannerUid = null;
function showInAppBanner(uid, title, body) {
  const b = $('#tg-push-banner'); if (!b) return;
  bannerUid = uid;
  $('#tgp-av').replaceChildren(avw(uid || (S.me && S.me.uid), 40));
  $('#tgp-title').textContent = title;
  $('#tgp-body').textContent = body;
  b.classList.add('show');
  clearTimeout(bannerT);
  bannerT = setTimeout(() => b.classList.remove('show'), 4200);
}
$('#tg-push-banner').addEventListener('click', () => {
  $('#tg-push-banner').classList.remove('show');
  if (bannerUid) nav('#/u/' + encodeURIComponent(bannerUid));
});
function incoming(uid, v) {
  if (S.blocked.has(uid)) return;
  const rawLast = String((v && v.last) || '');
  if (rawLast === 'Call connected' || rawLast === 'Voice call' || rawLast === 'Video call') return;
  if (rawLast.includes('Incoming video call') || rawLast.includes('Incoming voice call')) {
    const callType = rawLast.toLowerCase().includes('video') ? 'video' : 'audio';
    const callKey = rawLast.includes('|') ? rawLast.split('|').pop().trim() : '';
    if (window.__cognitoTriggerIncomingCall) {
      window.__cognitoTriggerIncomingCall(uid, callType, callKey, v.ts || Date.now());
    }
    return;
  }
  if (isChatMuted(uid)) return;
  const rawLast = String((v && v.last) || '');
  if (rawLast === 'Call connected' || rawLast === 'Voice call' || rawLast === 'Video call') return;
  if (rawLast.includes('Incoming video call') || rawLast.includes('Incoming voice call')) {
    const callType = rawLast.toLowerCase().includes('video') ? 'video' : 'audio';
    const callKey = rawLast.includes('|') ? rawLast.split('|').pop().trim() : '';
    if (window.__cognitoTriggerIncomingCall) {
      window.__cognitoTriggerIncomingCall(uid, callType, callKey, v.ts || Date.now());
    }
    return;
  }
  if (isChatMuted(uid)) return;
  if (isViewing(uid) && document.hasFocus()) return;
  const title = nameOf(uid);
  const cleanLast = formatMessagePreview(rawLast);
  const body = (isGroup(uid) && v.senderName ? v.senderName + ': ' : '') + (cleanLast || 'New message');
  const cleanLast = formatMessagePreview(rawLast);
  const body = (isGroup(uid) && v.senderName ? v.senderName + ': ' : '') + (cleanLast || 'New message');
  chime();
  if (document.hidden || !document.hasFocus()) {
    notifyRaw(title, body, 'cognito-' + uid, uid);
  } else {
    showInAppBanner(uid, title, body);
  }
}
async function notifyRaw(title, body, tag, uid) {
  if (!prefs.notif) return;
  if (window.CognitoAndroid) {
    try {
      if (typeof window.CognitoAndroid.postNotification === 'function') {
        window.CognitoAndroid.postNotification(String(title || APP_NAME), String(body || 'New message'), String(uid || ''));
        return;
      } else if (typeof window.CognitoAndroid.testNativeNotification === 'function') {
        window.CognitoAndroid.testNativeNotification(String(title || APP_NAME), String(body || 'New message'));
        return;
      }
    } catch {}
  }
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const iconUrl = '/logo.png?v=2.2';
  const opts = {
    body,
    tag: tag || 'cognito-msg',
    renotify: true,
    icon: iconUrl,
    badge: iconUrl,
    vibrate: [200, 100, 200],
    data: { uid },
  };
  const fallbackNotify = () => {
    try {
      const n = new Notification(title, opts);
      n.onclick = () => { window.focus(); if (uid) nav('#/u/' + encodeURIComponent(uid)); n.close(); };
    } catch {}
  };
  try {
    const reg = swReg || (navigator.serviceWorker && await navigator.serviceWorker.ready.catch(() => null));
    if (reg && reg.showNotification) {
      await reg.showNotification(title, opts);
    } else {
      fallbackNotify();
    }
  } catch {
    fallbackNotify();
  }
}
function notify(uid, v) { notifyRaw(nameOf(uid), v.last || 'New message', 'cognito-' + uid, uid); }
// Notifications are always active automatically without manual toggle/test rows
function paintTitle() {
  let n = S.incoming.size; S.index.forEach((v, u) => { if (!isViewing(u) && !expired(v.ts)) n += v.unread || 0; });
  document.title = (n ? '(' + n + ') ' : '') + APP_NAME;
  if (navigator.setAppBadge) { (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); }
  paintBadges();
}

/* Presence follows visibility — no timers, no polling. */
document.addEventListener('visibilitychange', () => {
  if (!S.me) return;
  if (document.hidden) {
    setPresence(false); stopTyping(S.cur); clearTimeout(hkT);
    if (S.cur && S.cur.aref) S.cur.aref.remove().catch(() => {});
  } else {
    if (presenceOn) setPresence(true);
    if (S.cur && S.cur.aref) { S.cur.aref.onDisconnect().remove().catch(() => {}); S.cur.aref.set(true).catch(() => {}); }
    markRead(); housekeeping(false);
  }
  paintTitle();
});
addEventListener('pagehide', () => {
  if (S.me) {
    setPresence(false);
    if (S.cur && S.cur.aref) S.cur.aref.remove().catch(() => {});
  }
});

/* ═══ Profile ═════════════════════════════════════════════════ */
let nameDirty = false, bioDirty = false, deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  const sub = $('#pf-install-sub');
  if (sub) sub.textContent = 'Ready to install';
});
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  const sub = $('#pf-install-sub');
  if (sub) sub.textContent = 'Installed ✓';
  toast('Cognito shortcut added to your Home screen!');
});
function updateSave() {
  if (!S.me) return;
  const v = $('#pf-name').value.trim();
  $('#pf-save').hidden = !v || v === S.me.name;
  const curSt = activeStatusText(S.me.uid);
  const sv = ($('#pf-st-note') ? $('#pf-st-note').value.trim() : '');
  if ($('#pf-st-save')) $('#pf-st-save').hidden = !sv || sv === curSt;
  if ($('#pf-st-clear')) $('#pf-st-clear').hidden = !curSt || (sv && sv !== curSt);
}
function paintProfile() {
  if (!S.me) return;
  const slot = $('#pf-av'), old = slot.querySelector('.avw');
  if (!old) slot.prepend(avw(S.me.uid, 104));
  if (!old) slot.prepend(avw(S.me.uid, 104));
  paintName($('#pf-title'), S.me.uid);
  $('#pf-admin').hidden = !S.isAdmin; const admHdr = $('#pf-admin-hdr'); if (admHdr) admHdr.hidden = !S.isAdmin;
  $('#pf-seen').value = S.seen; $('#pf-photo').value = S.photoMode;
  $('#pf-blocked-n').textContent = S.blocked.size ? (S.blocked.size + ' blocked') : 'None';
  $('#pf-blocked-n').textContent = S.blocked.size ? (S.blocked.size + ' blocked') : 'None';
  if (!nameDirty) $('#pf-name').value = S.me.name;
  $('#pf-email').textContent = S.me.email;
  const rec = S.users.get(S.me.uid) || {};
  if ($('#pf-hero-un')) {
    $('#pf-hero-un').textContent = rec.username ? ('@' + rec.username) : '';
    $('#pf-hero-un').hidden = !rec.username;
  if ($('#pf-hero-un')) {
    $('#pf-hero-un').textContent = rec.username ? ('@' + rec.username) : '';
    $('#pf-hero-un').hidden = !rec.username;
  }
  $('#pf-un').textContent = rec.username ? '@' + rec.username : 'Not set';
  $('#pf-remove').hidden = !S.photos.get(S.me.uid);
  updateSave();
  if ($('#pf-sound')) $('#pf-sound').checked = !!prefs.sound;
  const upSub = $('#pf-update-sub'), upBtn = $('#pf-update-pill');
  const upSub = $('#pf-update-sub'), upBtn = $('#pf-update-pill');
  if (upSub) {
    const u = S.appUpdate;
    const hasNew = !!(u && u.versionCode && u.versionCode > APP_VERSION_CODE && u.apkUrl);
    upSub.textContent = hasNew ? ('Update v' + u.versionName + ' available') : ('Version ' + APP_VERSION_NAME + ' · Up to date');
    upSub.textContent = hasNew ? ('Update v' + u.versionName + ' available') : ('Version ' + APP_VERSION_NAME + ' · Up to date');
    upSub.style.color = hasNew ? 'var(--accent-text)' : '';
    if (upBtn) {
      upBtn.textContent = hasNew ? 'Update' : 'Check';
      upBtn.classList.toggle('primary', hasNew);
    }
    if (upBtn) {
      upBtn.textContent = hasNew ? 'Update' : 'Check';
      upBtn.classList.toggle('primary', hasNew);
    }
  }
}
$('#pf-name').addEventListener('input', () => { nameDirty = true; updateSave(); });
$('#pf-save').addEventListener('click', saveName);
if ($('#pf-hover-st')) {
  $('#pf-hover-st').addEventListener('click', () => {
    const inp = $('#pf-st-note');
    if (inp) { inp.focus(); inp.select(); }
  });
}
if ($('#pf-hover-st')) {
  $('#pf-hover-st').addEventListener('click', () => {
    const inp = $('#pf-st-note');
    if (inp) { inp.focus(); inp.select(); }
  });
}
if ($('#pf-st-likes-btn')) {
  $('#pf-st-likes-btn').addEventListener('click', () => {
    if (!S.me) return;
    openStatusView(S.me.uid, true);
  });
}
if ($('#pf-st-note')) $('#pf-st-note').addEventListener('input', () => { bioDirty = true; updateSave(); });
if ($('#pf-st-save')) $('#pf-st-save').addEventListener('click', saveStatusNote);
if ($('#pf-st-note')) $('#pf-st-note').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveStatusNote(); } });
if ($('#pf-st-clear')) $('#pf-st-clear').addEventListener('click', async () => {
    openStatusView(S.me.uid, true);
  });
}
if ($('#pf-st-note')) $('#pf-st-note').addEventListener('input', () => { bioDirty = true; updateSave(); });
if ($('#pf-st-save')) $('#pf-st-save').addEventListener('click', saveStatusNote);
if ($('#pf-st-note')) $('#pf-st-note').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveStatusNote(); } });
if ($('#pf-st-clear')) $('#pf-st-clear').addEventListener('click', async () => {
  if (!S.me) return;
  try {
    const uid = S.me.uid;
    await db.ref('statuses/' + uid).remove();
    await db.ref('statusMeta/' + uid).remove().catch(() => {});
    S.statuses.delete(uid); S.statusMeta.delete(uid);
    bioDirty = false;
    if ($('#pf-st-note')) $('#pf-st-note').value = '';
    paintProfile(); schedule();
    toast('Hovering note cleared');
  } catch (e) { onDenied(e); toast('Couldn’t clear note.', true); }
});
async function saveStatusNote() {
  if (!S.me) return;
  const txt = $('#pf-st-note').value.trim().slice(0, 60);
  if (!txt) return;
  const uid = S.me.uid;
  try {
    await db.ref('statusMeta/' + uid).remove().catch(() => {});
    await db.ref('statuses/' + uid).set({ uid, ts: TS, type: 'text', text: txt, bg: '0' });
    bioDirty = false;
    paintProfile(); schedule();
    toast('Note posted — hovering above your name!');
  } catch (e) { onDenied(e); toast('Couldn’t post note.', true); }
}
if ($('#pf-install')) {
  $('#pf-install').addEventListener('click', () => { $('#dlg-install').showModal(); });
  $('#pf-install').addEventListener('click', () => { $('#dlg-install').showModal(); });
}
$('#inst-x').addEventListener('click', () => $('#dlg-install').close());
$('#inst-ok').addEventListener('click', () => $('#dlg-install').close());
/* email: Firebase confirms the new address by link before switching */
const emReady = () => { $('#em-ok').disabled = !(/^\S+@\S+\.\S+$/.test($('#em-new').value.trim()) && $('#em-pass').value); };
$('#em-new').addEventListener('input', emReady); $('#em-pass').addEventListener('input', emReady);
$('#pf-em-btn').addEventListener('click', () => { $('#em-new').value = ''; $('#em-pass').value = ''; setMsg('#em-msg', ''); emReady(); $('#dlg-em').showModal(); });
$('#em-no').addEventListener('click', () => $('#dlg-em').close());
$('#em-ok').addEventListener('click', async () => {
  const u = auth.currentUser, next = $('#em-new').value.trim(), btn = $('#em-ok');
  if (next.toLowerCase() === (u.email || '').toLowerCase()) return setMsg('#em-msg', 'That’s already your email.', 'bad');
  btn.disabled = true; setMsg('#em-msg', '');
  try {
    await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, $('#em-pass').value));
    await u.verifyBeforeUpdateEmail(next);
    setMsg('#em-msg', 'Link sent to ' + next + '. Open it to finish, then sign in with the new email.', 'ok');
  } catch (e) { setMsg('#em-msg', errText(e, 'Couldn’t change the email.'), 'bad'); btn.disabled = false; }
});

/* username (once every 15 days) */
function nextChange() { const u = S.users.get(S.me.uid) || {}; return u.usernameChangedAt ? u.usernameChangedAt + UN_COOLDOWN : 0; }
function openUn() {
  const u = S.users.get(S.me.uid) || {}, wait = S.namePass ? 0 : nextChange() - Date.now(), inp = $('#un-in');
  inp.value = u.username || ''; inp.disabled = wait > 0; $('#un-ok').disabled = true;
  if (wait > 0) setMsg('#un-msg', 'You changed your username recently. You can change it again on ' +
    new Date(nextChange()).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }) + '.', 'bad');
  else setMsg('#un-msg', S.namePass ? 'An admin has allowed you to change your username now.' : 'You can change your username once every 15 days.');
  $('#dlg-un').showModal(); if (wait <= 0) inp.focus();
}
$('#pf-un-btn').addEventListener('click', openUn);
$('#un-no').addEventListener('click', () => $('#dlg-un').close());
$('#un-in').addEventListener('input', () => {
  $('#un-ok').disabled = true;
  const mine = (S.users.get(S.me.uid) || {}).username || null;
  debounceCheck('#un-in', '#un-msg', mine, st => { $('#un-ok').disabled = st !== 'ok'; });
});
$('#un-ok').addEventListener('click', async () => {
  const me = S.me.uid, u = $('#un-in').value, old = (S.users.get(me) || {}).username || null, btn = $('#un-ok');
  btn.disabled = true;
  try { await setUsername(me, u, old); $('#dlg-un').close(); }
  catch (e) { onDenied(e); setMsg('#un-msg', 'Couldn’t update your username. It may have changed too recently.', 'bad'); btn.disabled = false; }
});

$('#pf-name').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveName(); } });
async function saveName() {
  const name = $('#pf-name').value.trim().slice(0, 40);
  if (!name) return toast('Name can’t be empty.', true);
  try {
    await auth.currentUser.updateProfile({ displayName: name });
    await db.ref('users/' + S.me.uid + '/name').set(name);
    S.me.name = name; nameDirty = false; refreshAvatars(S.me.uid); paintProfile();
  } catch (e) { onDenied(e); toast('Couldn’t save your name.', true); }
}

$('#pf-av').addEventListener('click', () => $('#pf-file').click());
$('#pf-change').addEventListener('click', () => $('#pf-file').click());
$('#pf-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!/^image\//.test(f.type)) return toast('Choose an image file.', true);
  try {
    const data = await toAvatar(f), uid = S.me.uid, pv = Date.now();
    await db.ref().update({ ['photos/' + uid]: data, ['users/' + uid + '/pv']: pv, ['users/' + uid + '/photoURL']: null });
    store.set('cognito.p.' + uid, pv + '|' + data); setPhoto(uid, data);
  } catch (err) { onDenied(err); toast('Couldn’t update your photo.', true); }
});
async function toAvatar(file, size = 288) {
  let src, url;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    url = URL.createObjectURL(file);
    src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  }
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight, s = Math.min(w, h);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  cv.getContext('2d').drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
  if (src.close) src.close(); if (url) URL.revokeObjectURL(url);
  let q = .82, out = cv.toDataURL('image/jpeg', q);
  while (out.length > 50000 && q > .4) { q -= .1; out = cv.toDataURL('image/jpeg', q); }   // stay under the 60 KB rule
  return out;
}
$('#pf-remove').addEventListener('click', async () => {
  const uid = S.me.uid;
  try {
    await db.ref().update({ ['photos/' + uid]: null, ['users/' + uid + '/pv']: null, ['users/' + uid + '/photoURL']: null });
    store.set('cognito.p.' + uid, ''); setPhoto(uid, null);
  } catch (e) { onDenied(e); toast('Couldn’t remove your photo.', true); }
});


async function setSetting(key, v, el, prev) {
  const up = {}; up['settings/' + S.me.uid + '/' + key] = v;
  if (key === 'photo' && S.photos.get(S.me.uid)) up['users/' + S.me.uid + '/pv'] = TS;   // viewers re-check whether they may still see it
  try { await db.ref().update(up); } catch (e) { onDenied(e); el.value = prev; toast('Couldn’t change that setting.', true); }
}
$('#pf-seen').addEventListener('change', e => setSetting('seen', e.target.value, e.target, S.seen));
$('#pf-photo').addEventListener('change', e => setSetting('photo', e.target.value, e.target, S.photoMode));
$('#pf-sound').addEventListener('change', e => { prefs.sound = e.target.checked; savePrefs(); if (prefs.sound) { unlockAudio(); chime(); } });

$('#pf-reset').addEventListener('click', async () => {
  if (!S.me.email) return toast('No email on this account.', true);
  try { await auth.sendPasswordResetEmail(S.me.email); const b = $('#pf-reset'); b.innerHTML = '<span style="color:var(--muted)">Password reset email sent</span>'; b.disabled = true; }
  try { await auth.sendPasswordResetEmail(S.me.email); const b = $('#pf-reset'); b.innerHTML = '<span style="color:var(--muted)">Password reset email sent</span>'; b.disabled = true; }
  catch { toast('Couldn’t send the reset email.', true); }
});
$('#pf-out').addEventListener('click', () => { history.replaceState(null, '', '#/'); signOut(); });

const delReady = () => { $('#del-go').disabled = !($('#del-pass').value && $('#del-type').value.trim().toUpperCase() === 'DELETE'); };
$('#del-pass').addEventListener('input', delReady); $('#del-type').addEventListener('input', delReady);
$('#pf-del').addEventListener('click', () => { $('#del-pass').value = ''; $('#del-type').value = ''; $('#del-err').textContent = ''; delReady(); $('#dlg-del').showModal(); });
$('#del-no').addEventListener('click', () => $('#dlg-del').close());
$('#del-go').addEventListener('click', async () => {
  const pw = $('#del-pass').value, err = $('#del-err'), u = auth.currentUser;
  if (!pw) { err.textContent = 'Enter your password.'; return; }
  err.textContent = '';
  try {
    await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, pw));
    const uid = S.me.uid, up = {}, un = (S.users.get(uid) || {}).username;
    ['presence', 'presencePub'].forEach(n => db.ref(n + '/' + uid).onDisconnect().cancel());
    up['presencePub/' + uid] = null; up['usernamePass/' + uid] = null;
    up['users/' + uid] = null; up['photos/' + uid] = null; up['presence/' + uid] = null; up['statuses/' + uid] = null; up['statusMeta/' + uid] = null; up['userChats/' + uid] = null;
    up['requests/' + uid] = null; up['contacts/' + uid] = null; up['blocks/' + uid] = null; up['settings/' + uid] = null;
    if (un) up['usernames/' + un] = null;
    S.contacts.forEach((_, other) => { up['contacts/' + other + '/' + uid] = null; up['userChats/' + other + '/' + uid] = null; });
    await db.ref().update(up);
    await u.delete();
    $('#dlg-del').close(); history.replaceState(null, '', '#/');
  } catch (e) {
    err.textContent = (e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential') ? 'Incorrect password.' : 'Couldn’t delete the account. Try again.';
  }
});

/* ═══ Hardening ═══ deterrents only: anything the browser receives can always be read.
   The real protection is the database rules (nobody can read or write what they may not). */
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
  const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (e.key === 'F12' || (mod && e.shiftKey && k.length === 1 && 'ijc'.includes(k)) || (mod && !e.shiftKey && k.length === 1 && 'usp'.includes(k)) || (e.metaKey && e.altKey && k.length === 1 && 'iuj'.includes(k))) e.preventDefault();
}, true);
['dragstart', 'drop'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
try { console.log('%cStop!', 'color:#e5484d;font-size:30px;font-weight:800'); console.log('This console is for developers. Pasting code here can give someone access to your account.'); } catch {}

/* ═══ Native Android Bridge & Background SW Session Sync ══════ */
async function syncBgPushSession(user) {
  if (!user) {
    try { if (window.CognitoAndroid && window.CognitoAndroid.onLogout) window.CognitoAndroid.onLogout(); } catch {}
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'COGNITO_BG_LOGOUT' });
      }
    } catch {}
    return;
  }
  try {
    const idToken = await user.getIdToken();
    const refreshToken = user.refreshToken || '';
    const cfg = window.__FIREBASE_CONFIG__ || {};
    const payload = {
      type: 'COGNITO_BG_SESSION',
      uid: user.uid,
      name: (S.me && S.me.name) || user.displayName || '',
      idToken,
      refreshToken,
      dbUrl: String(cfg.databaseURL || '').replace(/\/+$/, ''),
      apiKey: cfg.apiKey || '',
      notif: !!prefs.notif,
    };
    if (window.CognitoAndroid && window.CognitoAndroid.onSession) {
      window.CognitoAndroid.onSession(JSON.stringify(payload));
    }
    const reg = swReg || (navigator.serviceWorker && await navigator.serviceWorker.ready.catch(() => null));
    if (reg && reg.active) {
      reg.active.postMessage(payload);
    }
    if (reg && 'periodicSync' in reg) {
      reg.periodicSync.register('cognito-bg-check', { minInterval: 60 * 1000 }).catch(() => {});
    }
    if (reg && 'sync' in reg) {
      reg.sync.register('cognito-bg-sync').catch(() => {});
    }
  } catch {}
}
function syncAndroidActiveState() {
  try {
    if (window.CognitoAndroid && window.CognitoAndroid.setActiveState) {
      const activeChatUid = (!document.hidden && S.cur && S.cur.uid) ? S.cur.uid : '';
      window.CognitoAndroid.setActiveState(activeChatUid, !document.hidden);
    }
  } catch {}
}
auth.onIdTokenChanged(user => { syncBgPushSession(user); });
document.addEventListener('visibilitychange', () => {
  syncAndroidActiveState();
  if (document.hidden && auth.currentUser) syncBgPushSession(auth.currentUser);
});
window.addEventListener('hashchange', syncAndroidActiveState);

/* ═══ In-Built App Updater (Firebase /appUpdate + Native Kotlin APK Installer) ═══ */
let dismissedUpdateCode = 0;
function hasNewAppUpdate() {
  const u = S.appUpdate;
  return !!(u && typeof u.versionCode === 'number' && u.versionCode > APP_VERSION_CODE && u.apkUrl);
}
function syncAppUpdateUI(forceOpenModal) {
  const bar = $('#app-update-bar');
  const u = S.appUpdate;
  const avail = hasNewAppUpdate();
  if (bar) {
    bar.hidden = !avail;
    if (avail) {
      $('#aub-title').textContent = 'Cognito v' + (u.versionName || u.versionCode) + ' is available!';
      $('#aub-sub').textContent = u.notes ? u.notes : 'Tap Update for the latest features and smoothness.';
    }
  }
  if (avail && (forceOpenModal || u.force || dismissedUpdateCode !== u.versionCode)) {
    openAppUpdateModal();
  }
}
function openAppUpdateModal() {
  const u = S.appUpdate;
  if (!u || !u.apkUrl) {
    toast('You are running the latest version (v' + APP_VERSION_NAME + ') ✓');
    return;
  }
  $('#au-ver').textContent = 'Version ' + (u.versionName || u.versionCode) + ' (Build ' + u.versionCode + ')';
  $('#au-notes').textContent = u.notes || 'Bug fixes, 120Hz UI smoothness improvements, and security updates.';
  $('#au-later').hidden = !!u.force;
  $('#au-x').hidden = !!u.force;
  $('#au-prog-wrap').hidden = true;
  $('#au-go').disabled = false;
  $('#au-go').textContent = window.CognitoAndroid ? 'Update Now (In-App)' : 'Download APK Update';
  if (!$('#dlg-app-update').open) $('#dlg-app-update').showModal();
}
window.__onCognitoUpdateProgress = (pct, statusText) => {
  const wrap = $('#au-prog-wrap'), fill = $('#au-prog-fill'), lbl = $('#au-prog-lbl'), btn = $('#au-go');
  if (wrap) wrap.hidden = false;
  if (fill) fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
  if (lbl) lbl.textContent = statusText || ('Downloading update… ' + pct + '%');
  if (btn) {
    if (pct >= 100) {
      btn.disabled = false;
      btn.textContent = 'Installing APK…';
    } else if (pct < 0) {
      btn.disabled = false;
      btn.textContent = 'Retry Update';
    } else {
      btn.disabled = true;
      btn.textContent = 'Downloading ' + pct + '%…';
    }
  }
};
$('#aub-btn').addEventListener('click', () => openAppUpdateModal());
$('#au-later').addEventListener('click', () => {
  if (S.appUpdate && S.appUpdate.versionCode) dismissedUpdateCode = S.appUpdate.versionCode;
  $('#dlg-app-update').close();
});
$('#au-x').addEventListener('click', () => {
  if (S.appUpdate && S.appUpdate.versionCode) dismissedUpdateCode = S.appUpdate.versionCode;
  $('#dlg-app-update').close();
});
$('#au-go').addEventListener('click', () => {
  const u = S.appUpdate;
  if (!u || !u.apkUrl) return;
  if (window.CognitoAndroid && typeof window.CognitoAndroid.downloadAndInstallUpdate === 'function') {
    window.__onCognitoUpdateProgress(2, 'Starting in-app APK download…');
    window.CognitoAndroid.downloadAndInstallUpdate(u.apkUrl, String(u.versionName || u.versionCode));
  } else {
    window.open(u.apkUrl, '_blank', 'noopener,noreferrer');
  }
});
$('#pf-check-update').addEventListener('click', async () => {
  try {
    const snap = await db.ref('appUpdate').once('value');
    S.appUpdate = snap.val() || null;
    paintProfile();
    if (hasNewAppUpdate()) {
      openAppUpdateModal();
    } else {
      toast('You’re on the latest version (v' + APP_VERSION_NAME + ')');
      toast('You’re on the latest version (v' + APP_VERSION_NAME + ')');
    }
  } catch (e) {
    onDenied(e);
    toast('Couldn’t check for updates.', true);
  }
});
$('#pf-admin-update').addEventListener('click', () => {
  const cur = S.appUpdate || {};
  $('#adu-code').value = cur.versionCode ? String(cur.versionCode + 1) : String(APP_VERSION_CODE + 1);
  $('#adu-name').value = cur.versionName || '2.6.0';
  $('#adu-name').value = cur.versionName || '2.6.0';
  $('#adu-url').value = cur.apkUrl || '';
  $('#adu-notes').value = cur.notes || '';
  $('#adu-force').checked = !!cur.force;
  setMsg('#adu-err', '');
  $('#dlg-admin-update').showModal();
});
$('#adu-x').addEventListener('click', () => $('#dlg-admin-update').close());
$('#adu-no').addEventListener('click', () => $('#dlg-admin-update').close());
$('#adu-clear').addEventListener('click', async () => {
  if (!(await ask('Remove active update prompt?', 'Users will no longer see an update banner until you publish a new version.', 'Remove'))) return;
  try {
    await db.ref('appUpdate').remove();
    $('#dlg-admin-update').close();
    toast('Active app update cleared.');
  } catch (e) { onDenied(e); toast('Couldn’t clear update.', true); }
});
$('#adu-go').addEventListener('click', async () => {
  const versionCode = parseInt($('#adu-code').value.trim(), 10);
  const versionName = $('#adu-name').value.trim();
  const apkUrl = $('#adu-url').value.trim();
  const notes = $('#adu-notes').value.trim().slice(0, 600);
  const force = !!$('#adu-force').checked;
  if (!versionCode || versionCode < 1) { setMsg('#adu-err', 'Enter a valid build number (e.g. 2, 3, 4).', 'bad'); return; }
  if (!versionName) { setMsg('#adu-err', 'Enter a version name (e.g. 2.7.0).', 'bad'); return; }
  if (!versionName) { setMsg('#adu-err', 'Enter a version name (e.g. 2.7.0).', 'bad'); return; }
  if (!/^https:\/\//i.test(apkUrl)) { setMsg('#adu-err', 'APK URL must start with https:// (e.g. GitHub Release or direct link).', 'bad'); return; }
  const btn = $('#adu-go'); btn.disabled = true; setMsg('#adu-err', '');
  try {
    await db.ref('appUpdate').set({
      versionCode,
      versionName,
      apkUrl,
      notes,
      force,
      updatedAt: TS,
    });
    $('#dlg-admin-update').close();
    toast('App update v' + versionName + ' pushed live to all users! 🚀');
  } catch (e) {
    onDenied(e);
    setMsg('#adu-err', 'Couldn’t publish update. Ensure latest database.rules.json is published.', 'bad');
  } finally {
    btn.disabled = false;
  }
});

/* ═══ v3.4.0: Plus (+) Attachment Popover, 1x Photo, Forward, Apple NameDrop & Cross-Platform Calls ═══ */
let sendOneTimeMode = false;
const snd1xBtn = $('#snd-1x-btn');
if (snd1xBtn) {
  snd1xBtn.addEventListener('click', () => {
    sendOneTimeMode = !sendOneTimeMode;
    snd1xBtn.classList.toggle('on', sendOneTimeMode);
    toast(sendOneTimeMode ? 'One-Time View (1×) enabled' : 'Standard photo mode');
  });
}
const attachPop = $('#attach-popover');
$('#attach').onclick = null;
$('#attach').replaceWith($('#attach').cloneNode(true));
$('#attach').addEventListener('click', e => {
  e.stopPropagation();
  if (attachPop) attachPop.hidden = !attachPop.hidden;
});
document.addEventListener('click', e => {
  if (attachPop && !attachPop.hidden && !e.target.closest('#attach-popover') && !e.target.closest('#attach')) {
    attachPop.hidden = true;
  }
});
if ($('#ap-photo')) {
  $('#ap-photo').addEventListener('click', () => {
    if (attachPop) attachPop.hidden = true;
    sendOneTimeMode = false;
    if (snd1xBtn) snd1xBtn.classList.remove('on');
    $('#img-file').click();
  });
}
if ($('#ap-poll')) {
  $('#ap-poll').addEventListener('click', () => {
    if (attachPop) attachPop.hidden = true;
    openCreatePollModal();
  });
}
$('#snd-go').replaceWith($('#snd-go').cloneNode(true));
$('#snd-go').addEventListener('click', () => {
  if (!outgoing) return;
  const img = outgoing, rawCap = $('#snd-cap').value.trim(), replyTo = S.cur && S.cur.replyingTo;
  const is1x = sendOneTimeMode;
  sendOneTimeMode = false;
  if (snd1xBtn) snd1xBtn.classList.remove('on');
  outgoing = null; clearCtxBar(); $('#dlg-send').close();
  const encodedText = is1x ? (ONE_TIME_PREFIX + rawCap) : rawCap;
  const customPreview = is1x ? ('1× Photo' + (rawCap ? ' · ' + rawCap : '')) : undefined;
  post({ text: encodedText, img, replyTo, customPreview });
});

// Forward Message Modal
window.__cognitoOpenForward = (msgObj) => {
  const dlg = $('#dlg-forward'), listEl = $('#fwd-list');
  if (!dlg || !listEl || !S.me) return;
  listEl.textContent = '';
  const targets = [...new Set([...S.index.keys(), ...S.contacts.keys()])].filter(u => u && u !== S.me.uid && !S.blocked.has(u) && !S.disabled.has(u));
  targets.forEach(uid => {
    const row = document.createElement('button');
    row.type = 'button';
    row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:14px;background:var(--raised);width:100%;';
    row.appendChild(avw(uid, 38));
    const nm = document.createElement('span');
    nm.style.cssText = 'flex:1;font-weight:600;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    nm.textContent = nameOf(uid);
    const pill = document.createElement('span');
    pill.className = 'pbtn';
    pill.textContent = 'Send';
    row.append(nm, pill);
    row.addEventListener('click', async () => {
      dlg.close();
      const cid = chatId(S.me.uid, uid), base = 'chats/' + cid;
      const newKey = db.ref(base + '/messages').push().key;
      const msg = { uid: S.me.uid, timestamp: TS };
      if (msgObj.text) msg.text = msgObj.text;
      if (msgObj.th && msgObj.th !== '1x') { msg.th = msgObj.th; msg.iw = msgObj.iw || 0; msg.ih = msgObj.ih || 0; }
      msg.replyTo = { key: 'fwd_' + msgObj.key, uid: msgObj.uid, text: ('Forwarded · ' + formatMessagePreview(msgObj.text, !!msgObj.th)).slice(0, 140) };
      const preview = ('Forwarded: ' + formatMessagePreview(msgObj.text, !!msgObj.th)).slice(0, 120);
      const up = {};
      up[base + '/messages/' + newKey] = msg;
      up['userChats/' + S.me.uid + '/' + uid + '/last'] = preview;
      up['userChats/' + S.me.uid + '/' + uid + '/ts'] = TS;
      up['userChats/' + S.me.uid + '/' + uid + '/from'] = S.me.uid;
      up['userChats/' + S.me.uid + '/' + uid + '/unread'] = 0;
      up['userChats/' + uid + '/' + S.me.uid + '/last'] = preview;
      up['userChats/' + uid + '/' + S.me.uid + '/ts'] = TS;
      up['userChats/' + uid + '/' + S.me.uid + '/from'] = S.me.uid;
      up['userChats/' + uid + '/' + S.me.uid + '/unread'] = firebase.database.ServerValue.increment(1);
      await db.ref().update(up).catch(() => {});
      toast('Forwarded to ' + nameOf(uid));
    });
    listEl.appendChild(row);
  });
  dlg.showModal();
};
if ($('#fwd-x')) $('#fwd-x').addEventListener('click', () => $('#dlg-forward').close());

// ─── Apple AirDrop-Style Nearby Share Radar (4 Staggered 3.2s Rings, Spring Scale-In, Fast Pulse + Progress Ring on Tap) ───
let nfcTapOff = null;
let nfcHeartbeatTimer = 0;
let connectSendingUid = null;
let connectSentUids = new Set();
const nearbyConnectPeers = new Map();

function addNearbyConnectPeer(peerUid, val) {
  if (!peerUid || !S.me || peerUid === S.me.uid || S.blocked.has(peerUid)) return;
  const uName = (val && val.username) || (S.users.get(peerUid) && S.users.get(peerUid).username) || '';
  const dName = (val && val.name) || (S.users.get(peerUid) && S.users.get(peerUid).name) || uName || 'Member';
  if (!S.users.has(peerUid) && (uName || dName)) {
    S.users.set(peerUid, { uid: peerUid, name: dName, username: uName, bio: '' });
  }
  const isNew = !nearbyConnectPeers.has(peerUid);
  nearbyConnectPeers.set(peerUid, { uid: peerUid, username: uName, name: dName, ts: (val && val.ts) || nowMs() });
  watchUser(peerUid);
  if (isNew) triggerSingleTouchHaptic(14);
  renderConnectOrbitNodes();
}

function triggerAirDropSendToPeer(peerUid) {
  if (!peerUid || !S.me || peerUid === S.me.uid || connectSendingUid === peerUid) return;
  connectSendingUid = peerUid;
  const peerU = S.users.get(peerUid) || nearbyConnectPeers.get(peerUid) || {};
  const label = peerU.username ? ('@' + peerU.username) : firstName(nameOf(peerUid));
  const statusEl = $('#nd-status');
  const box = $('#namedrop-box');
  if (box) box.classList.add('sending');
  if (statusEl) {
    statusEl.textContent = 'Sending request to ' + label + '…';
    statusEl.style.color = '#a855f7';
    statusEl.style.fontWeight = '700';
  }
  triggerSingleTouchHaptic(30);
  renderConnectOrbitNodes();
  sendRequest(peerUid, true);

  setTimeout(() => {
    connectSendingUid = null;
    connectSentUids.add(peerUid);
    if (box) box.classList.remove('sending');
    if (statusEl) {
      statusEl.textContent = 'Request sent to ' + label + ' ✨';
      statusEl.style.color = '#34c759';
      statusEl.style.fontWeight = '700';
    }
    triggerSingleTouchHaptic(22);
    renderConnectOrbitNodes();
  }, 1150);
}

function createProgressRingSvg() {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svgEl = document.createElementNS(svgNS, 'svg');
  svgEl.setAttribute('class', 'node-progress-svg');
  svgEl.setAttribute('viewBox', '0 0 56 56');
  const circ = document.createElementNS(svgNS, 'circle');
  circ.setAttribute('class', 'node-progress-circle');
  circ.setAttribute('cx', '28');
  circ.setAttribute('cy', '28');
  circ.setAttribute('r', '26');
  svgEl.appendChild(circ);
  return svgEl;
}

function renderConnectOrbitNodes() {
  if (!S.me) return;
  const nodesWrap = $('#connect-orbit-nodes');
  const extraStrip = $('#connect-extra-strip');
  const statusEl = $('#nd-status');
  if (!nodesWrap) return;
  nodesWrap.textContent = '';
  if (extraStrip) { extraStrip.textContent = ''; extraStrip.hidden = true; }

  const nearbyList = [...nearbyConnectPeers.values()]
    .map(p => S.users.get(p.uid) || p)
    .filter(u => u && u.uid && u.uid !== S.me.uid && !S.blocked.has(u.uid) && !S.disabled.has(u.uid))
    .sort((a, b) => (a.username || a.name || '').localeCompare(b.username || b.name || ''));

  if (statusEl && !connectSendingUid && connectSentUids.size === 0) {
    if (nearbyList.length > 0) {
      statusEl.textContent = nearbyList.length + ' nearby · Tap an avatar to connect';
      statusEl.style.color = 'var(--accent-text)';
      statusEl.style.fontWeight = '700';
    } else {
      statusEl.textContent = 'Looking for nearby people…';
      statusEl.style.color = 'var(--muted)';
      statusEl.style.fontWeight = '600';
    }
  }

  const orbitUsers = nearbyList.slice(0, 8);
  const extraUsers = nearbyList.slice(8);
  const count = Math.max(orbitUsers.length, 1);
  const cx = 152, cy = 152, rx = 108, ry = 104;

  orbitUsers.forEach((u, idx) => {
    const angle = (idx * 2 * Math.PI / count) - (Math.PI / 2);
    const x = cx + Math.cos(angle) * rx;
    const y = cy + Math.sin(angle) * ry;
    const node = el('div', 'connect-orbit-node');
    if (S.contacts.has(u.uid) || connectSentUids.has(u.uid)) node.classList.add('friend');
    else if (S.sent.get(u.uid) === 'pending' || S.incoming.has(u.uid)) node.classList.add('pending');
    if (connectSendingUid === u.uid) node.classList.add('sending');
    node.style.left = x + 'px';
    node.style.top = y + 'px';

    const ring = el('div', 'connect-node-ring');
    ring.appendChild(avw(u.uid, 44));
    ring.appendChild(createProgressRingSvg());
    const unLbl = el('span', 'connect-node-un', '@' + (u.username || firstName(u.name || 'user')));
    node.append(ring, unLbl);
    node.addEventListener('click', e => {
      e.stopPropagation();
      triggerAirDropSendToPeer(u.uid);
    });
    nodesWrap.appendChild(node);
  });

  if (extraStrip && extraUsers.length > 0) {
    extraStrip.hidden = false;
    extraUsers.forEach(u => {
      const item = el('div');
      item.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;flex:none;';
      item.appendChild(avw(u.uid, 40));
      item.appendChild(el('span', 'connect-node-un', '@' + (u.username || firstName(u.name || 'user'))));
      item.addEventListener('click', () => triggerAirDropSendToPeer(u.uid));
      extraStrip.appendChild(item);
    });
  }
}

async function scanNearbyPeersNow() {
  if (!S.me) return;
  const u = S.users.get(S.me.uid) || {};
  setPresence(true);
  db.ref('nfcTap/' + S.me.uid).set({
    uid: S.me.uid,
    username: u.username || '',
    name: S.me.name || u.name || '',
    ts: TS
  }).catch(() => {});

  await new Promise(r => setTimeout(r, 450));
  const now = nowMs();
  let foundCount = 0;
  try {
    const snap = await db.ref('nfcTap').once('value');
    snap.forEach(ch => {
      const k = ch.key, v = ch.val() || {};
      if (k && k !== S.me.uid && !S.blocked.has(k) && Math.abs(now - (v.ts || 0)) < 60000) {
        addNearbyConnectPeer(k, v);
        foundCount++;
      }
    });
  } catch {}
  if (foundCount === 0) {
    S.presence.forEach((st, uid) => {
      if (uid !== S.me.uid && !S.blocked.has(uid) && st && st.online && Math.abs(now - (st.lastSeen || 0)) < 30000) {
        addNearbyConnectPeer(uid, S.users.get(uid) || {});
        foundCount++;
      }
    });
  }
  renderConnectOrbitNodes();
}

function closeNameDropModal() {
  if (nfcHeartbeatTimer) { clearInterval(nfcHeartbeatTimer); nfcHeartbeatTimer = 0; }
  if (nfcTapOff) { try { nfcTapOff(); } catch {} nfcTapOff = null; }
  if (S.me && S.me.uid) db.ref('nfcTap/' + S.me.uid).remove().catch(() => {});
  const dlg = $('#dlg-namedrop');
  if (dlg && dlg.open) dlg.close();
}

function openNameDropModal() {
  if (!S.me) return;
  const dlg = $('#dlg-namedrop'), box = $('#namedrop-box');
  if (!dlg) return;
  connectSendingUid = null;
  connectSentUids.clear();
  nearbyConnectPeers.clear();
  if (box) box.classList.remove('sending');
  const u = S.users.get(S.me.uid) || {};
  $('#nd-av').replaceChildren(avw(S.me.uid, 68));
  $('#nd-un').textContent = u.username ? ('@' + u.username) : firstName(S.me.name || 'Me');
  renderConnectOrbitNodes();
  dlg.showModal();

  const startTs = nowMs();
  const tapRef = db.ref('nfcTap');
  tapRef.child(S.me.uid).onDisconnect().remove().catch(() => {});
  tapRef.child(S.me.uid).set({
    uid: S.me.uid,
    username: u.username || '',
    name: S.me.name || u.name || '',
    ts: TS
  }).catch(() => {});

  const onChild = snap => {
    const peerUid = snap.key;
    const val = snap.val() || {};
    if (!peerUid || peerUid === S.me.uid || S.blocked.has(peerUid)) return;
    if (Math.abs(nowMs() - (val.ts || 0)) < 60000 && (val.ts || 0) >= startTs - 45000) {
      addNearbyConnectPeer(peerUid, val);
    }
  };
  const onRemoved = snap => {
    if (snap.key && nearbyConnectPeers.has(snap.key)) {
      nearbyConnectPeers.delete(snap.key);
      renderConnectOrbitNodes();
    }
  };
  tapRef.on('child_added', onChild);
  tapRef.on('child_changed', onChild);
  tapRef.on('child_removed', onRemoved);
  nfcTapOff = () => {
    tapRef.off('child_added', onChild);
    tapRef.off('child_changed', onChild);
    tapRef.off('child_removed', onRemoved);
  };

  if (nfcHeartbeatTimer) clearInterval(nfcHeartbeatTimer);
  nfcHeartbeatTimer = setInterval(() => {
    if (!S.me || !dlg.open) return;
    const curU = S.users.get(S.me.uid) || {};
    tapRef.child(S.me.uid).set({
      uid: S.me.uid,
      username: curU.username || '',
      name: S.me.name || curU.name || '',
      ts: TS
    }).catch(() => {});
  }, 4500);

  scanNearbyPeersNow();
}

if ($('#pf-namedrop-row')) $('#pf-namedrop-row').addEventListener('click', openNameDropModal);
if ($('#people-connect-btn')) $('#people-connect-btn').addEventListener('click', openNameDropModal);
if ($('#nd-close')) $('#nd-close').addEventListener('click', closeNameDropModal);
if ($('#connect-center-me')) {
  $('#connect-center-me').addEventListener('click', () => {
    triggerSingleTouchHaptic(14);
    scanNearbyPeersNow();
  });
}
if ($('#nd-pair-btn')) {
  $('#nd-pair-btn').addEventListener('click', async () => {
    if (!S.me) return;
    triggerSingleTouchHaptic(18);
    const statusEl = $('#nd-status');
    if (statusEl && !connectSendingUid) {
      statusEl.textContent = 'Scanning nearby phones…';
      statusEl.style.color = 'var(--muted)';
    }
    await scanNearbyPeersNow();
    if (nearbyConnectPeers.size === 0 && statusEl && !connectSendingUid) {
      statusEl.textContent = 'Open Nearby Share on the other phone and tap Scan Nearby';
    }
  });
}

function checkUrlNameDropParam() {
  if (!S.me) return;
  const params = new URLSearchParams(window.location.search);
  const ndUser = (params.get('namedrop') || '').replace(/^@/, '').trim().toLowerCase();
  if (!ndUser) return;
  window.history.replaceState({}, '', window.location.pathname + window.location.hash);
  db.ref('usernames/' + ndUser).once('value').then(snap => {
    const targetUid = snap.val();
    if (targetUid && typeof targetUid === 'string' && targetUid !== S.me.uid) {
      openNameDropModal();
      addNearbyConnectPeer(targetUid, { username: ndUser, name: ndUser, ts: nowMs() });
    }
  }).catch(() => {});
}

// ─── Pure WebRTC Voice & Video Call Engine (Signaling ONLY in chats/$cid/calls/$callId) ───
const WEBRTC_ICE_SERVERS = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:openrelay.metered.ca:80' },
  {
    urls: [
      'turn:openrelay.metered.ca:80',
      'turn:openrelay.metered.ca:443',
      'turn:openrelay.metered.ca:443?transport=tcp'
    ],
    username: 'openrelayproject',
    credential: 'openrelayproject'
  }
];

let activeWebCall = null;
let callTimerInt = 0;
let callRingInt = 0;
let callSignalingCleanup = null;
let webPeerConnection = null;
let webLocalStream = null;
let webRemoteStream = null;
let pendingRemoteIceCandidates = [];
let lastCallEndedAtMs = 0;
const watchedContactCallPeers = new Set();

const handledCallKeys = new Set((() => {
  try { return JSON.parse(localStorage.getItem('orbia_handled_calls') || '[]'); }
  catch { return []; }
})());

function markCallHandledWeb(callId) {
  if (!callId) return;
  handledCallKeys.add(callId);
  try {
    const arr = [...handledCallKeys].slice(-200);
    localStorage.setItem('orbia_handled_calls', JSON.stringify(arr));
  } catch {}
}

function isCallHandledWeb(callId) {
  return !!callId && handledCallKeys.has(callId);
}

// Prefer Opus codec in SDP m=audio line
function preferOpusSdp(sdp) {
  if (!sdp || typeof sdp !== 'string') return sdp;
  const lines = sdp.split('\r\n');
  let mAudioIdx = -1;
  let opusPt = null;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('m=audio ')) mAudioIdx = i;
    const m = lines[i].match(/^a=rtpmap:(\d+) opus\/48000/i);
    if (m) opusPt = m[1];
  }
  if (mAudioIdx !== -1 && opusPt) {
    const parts = lines[mAudioIdx].split(' ');
    if (parts.length > 3) {
      const header = parts.slice(0, 3);
      const pts = parts.slice(3).filter(pt => pt !== opusPt);
      lines[mAudioIdx] = [...header, opusPt, ...pts].join(' ');
    }
  }
  return lines.join('\r\n');
}

function playCallRingTone(isOutgoing) {
  stopCallRingTone();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const pulse = () => {
    if (!activeWebCall || activeWebCall.state !== 'ringing') { stopCallRingTone(); return; }
    try {
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isOutgoing ? 440 : 523.25, ctx.currentTime);
      if (!isOutgoing) osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.46);
      setTimeout(() => ctx.close().catch(() => {}), 550);
    } catch {}
  };
  pulse();
  callRingInt = setInterval(pulse, 2200);
}

function stopCallRingTone() {
  if (callRingInt) { clearInterval(callRingInt); callRingInt = 0; }
}

function formatCallDur(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function syncCallModalUI() {
  const dlg = $('#dlg-call');
  if (!dlg) return;
  if (!activeWebCall) {
    if (dlg.open) dlg.close();
    return;
  }
  if (!dlg.open) dlg.showModal();
  const c = activeWebCall;
  $('#call-peer-name').textContent = nameOf(c.peerUid);
  $('#call-center-av').replaceChildren(avw(c.peerUid, 118));
  const stEl = $('#call-state-txt');
  if (c.state === 'connected') {
    const elapsed = Math.max(0, Math.floor((Date.now() - (c.connectedAtMs || Date.now())) / 1000));
    stEl.textContent = formatCallDur(elapsed);
    stEl.classList.add('connected');
  } else {
    stEl.textContent = c.isOutgoing
      ? (c.isVideo ? 'Calling video…' : 'Calling…')
      : (c.isVideo ? 'Incoming video call…' : 'Incoming voice call…');
    stEl.classList.remove('connected');
  }
  const isIncomingRinging = !c.isOutgoing && c.state === 'ringing';
  $('#call-incoming-bar').hidden = !isIncomingRinging;
  $('#call-active-bar').hidden = isIncomingRinging;
  $('#call-cam-btn').hidden = !c.isVideo;
  $('#call-flip-btn').hidden = !c.isVideo;
  $('#call-local-pip').hidden = !(c.isVideo && c.isCameraOn);
  $('#call-mic-btn').classList.toggle('on', !!c.isMicMuted);
  $('#call-mic-lbl').textContent = c.isMicMuted ? 'Muted' : 'Mic';
}

async function flushPendingIceCandidates() {
  if (!webPeerConnection || !webPeerConnection.remoteDescription) return;
  while (pendingRemoteIceCandidates.length > 0) {
    const cand = pendingRemoteIceCandidates.shift();
    try {
      await webPeerConnection.addIceCandidate(new RTCIceCandidate(cand));
    } catch {}
  }
}

async function addOrQueueRemoteIceCandidate(candObj) {
  if (!candObj || !candObj.candidate) return;
  if (webPeerConnection && webPeerConnection.remoteDescription && webPeerConnection.remoteDescription.type) {
    try {
      await webPeerConnection.addIceCandidate(new RTCIceCandidate(candObj));
    } catch {}
  } else {
    pendingRemoteIceCandidates.push(candObj);
  }
}

async function setupWebRtcPeerConnection(cid, callId, isCaller, isVideo) {
  cleanupWebRtcMedia();
  pendingRemoteIceCandidates = [];

  webLocalStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    },
    video: isVideo ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false
  });

  if (isVideo) {
    const localVid = $('#call-local-video');
    if (localVid) {
      localVid.srcObject = webLocalStream;
      localVid.muted = true;
      localVid.play().catch(() => {});
    }
  }

  webPeerConnection = new RTCPeerConnection({ iceServers: WEBRTC_ICE_SERVERS });
  webRemoteStream = new MediaStream();

  webLocalStream.getTracks().forEach(track => {
    webPeerConnection.addTrack(track, webLocalStream);
  });

  webPeerConnection.ontrack = event => {
    if (event.streams && event.streams[0]) {
      webRemoteStream = event.streams[0];
    } else if (event.track) {
      webRemoteStream.addTrack(event.track);
    }
    const remAudio = $('#call-remote-audio');
    if (remAudio) {
      remAudio.srcObject = webRemoteStream;
      remAudio.play().catch(() => {});
    }
    if (isVideo || webRemoteStream.getVideoTracks().length > 0) {
      const remVid = $('#call-remote-video');
      if (remVid) {
        remVid.srcObject = webRemoteStream;
        remVid.hidden = false;
        remVid.play().catch(() => {});
      }
      if ($('#call-center-av-wrap')) $('#call-center-av-wrap').hidden = true;
    }
  };

  const myCandPath = 'chats/' + cid + '/calls/' + callId + '/' + (isCaller ? 'callerCandidates' : 'calleeCandidates');
  webPeerConnection.onicecandidate = event => {
    if (event.candidate) {
      db.ref(myCandPath).push({
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid || '',
        sdpMLineIndex: event.candidate.sdpMLineIndex != null ? event.candidate.sdpMLineIndex : 0
      }).catch(() => {});
    }
  };

  webPeerConnection.onconnectionstatechange = () => {
    if (!webPeerConnection || !activeWebCall) return;
    const st = webPeerConnection.connectionState;
    if (st === 'connected' && activeWebCall.state !== 'connected') {
      onWebCallConnected();
    } else if (st === 'failed' || st === 'Closed') {
      // Let signaling listener handle normal end
    }
  };
}

function cleanupWebRtcMedia() {
  pendingRemoteIceCandidates = [];
  if (webLocalStream) {
    try { webLocalStream.getTracks().forEach(t => t.stop()); } catch {}
    webLocalStream = null;
  }
  if (webRemoteStream) {
    try { webRemoteStream.getTracks().forEach(t => t.stop()); } catch {}
    webRemoteStream = null;
  }
  if (webPeerConnection) {
    try { webPeerConnection.ontrack = null; webPeerConnection.onicecandidate = null; webPeerConnection.close(); } catch {}
    webPeerConnection = null;
  }
  const remVid = $('#call-remote-video');
  if (remVid) { remVid.pause(); remVid.srcObject = null; remVid.hidden = true; }
  const remAud = $('#call-remote-audio');
  if (remAud) { remAud.pause(); remAud.srcObject = null; }
  const locVid = $('#call-local-video');
  if (locVid) { locVid.pause(); locVid.srcObject = null; }
  if ($('#call-center-av-wrap')) $('#call-center-av-wrap').hidden = false;
}

function onWebCallConnected() {
  if (!activeWebCall || activeWebCall.state === 'connected') return;
  stopCallRingTone();
  activeWebCall.state = 'connected';
  activeWebCall.connectedAtMs = Date.now();
  syncCallModalUI();
  clearInterval(callTimerInt);
  callTimerInt = setInterval(syncCallModalUI, 1000);
}

window.__cognitoOnRemoteCallConnected = (peerUid) => {
  if (!activeWebCall || activeWebCall.peerUid !== peerUid) return;
  onWebCallConnected();
};

function attachCallSignalingListeners(cid, callId, isCaller) {
  if (callSignalingCleanup) { try { callSignalingCleanup(); } catch {} callSignalingCleanup = null; }
  const callRef = db.ref('chats/' + cid + '/calls/' + callId);
  const remoteCandRef = callRef.child(isCaller ? 'calleeCandidates' : 'callerCandidates');

  const onCallVal = async snap => {
    const val = snap.val();
    if (!activeWebCall || activeWebCall.callId !== callId) return;
    if (!val) {
      endWebCall(true, false);
      return;
    }
    if (val.status === 'ended' || val.status === 'declined') {
      endWebCall(true, val.status === 'declined');
      return;
    }
    if (isCaller && val.answer && val.answer.sdp && webPeerConnection && !webPeerConnection.currentRemoteDescription) {
      try {
        await webPeerConnection.setRemoteDescription(new RTCSessionDescription({
          type: val.answer.type || 'answer',
          sdp: preferOpusSdp(val.answer.sdp)
        }));
        await flushPendingIceCandidates();
      } catch (e) { console.warn('setRemoteDescription(answer) error:', e); }
    }
    if (val.status === 'connected' && activeWebCall.state !== 'connected') {
      onWebCallConnected();
    }
  };

  const onRemoteCand = snap => {
    const c = snap.val();
    if (c && c.candidate) addOrQueueRemoteIceCandidate(c);
  };

  callRef.on('value', onCallVal);
  remoteCandRef.on('child_added', onRemoteCand);
  callSignalingCleanup = () => {
    callRef.off('value', onCallVal);
    remoteCandRef.off('child_added', onRemoteCand);
  };
}

// Watch chats/$cid/calls for incoming WebRTC calls from a contact
window.__orbiaWatchContactCalls = (peerUid) => {
  if (!S.me || !peerUid || isGroup(peerUid) || watchedContactCallPeers.has(peerUid)) return;
  watchedContactCallPeers.add(peerUid);
  const cid = chatId(S.me.uid, peerUid);
  const callsRef = db.ref('chats/' + cid + '/calls');
  const onCallChild = snap => {
    const callId = snap.key;
    const val = snap.val() || {};
    if (!callId || !S.me || val.calleeUid !== S.me.uid || val.status !== 'ringing') return;
    const createdAt = val.createdAt || 0;
    if (Math.abs(nowMs() - createdAt) > 35000) return;
    if (isCallHandledWeb(callId)) return;
    window.__cognitoTriggerIncomingCall(val.callerUid || peerUid, val.isVideo ? 'video' : 'audio', callId, createdAt);
  };
  listen(callsRef, 'child_added', onCallChild);
  listen(callsRef, 'child_changed', onCallChild);
};

window.__cognitoTriggerIncomingCall = (peerUid, callType, callKey, ts) => {
  if (!S.me || activeWebCall || isGroup(peerUid)) return;
  if (Date.now() - lastCallEndedAtMs < 2500) return;
  if (!callKey || isCallHandledWeb(callKey)) return;
  if (Math.abs(nowMs() - (ts || 0)) > 35000) return;

  const cid = chatId(S.me.uid, peerUid);
  const isVideo = callType === 'video';
  activeWebCall = {
    peerUid,
    callType: isVideo ? 'video' : 'audio',
    isVideo,
    isOutgoing: false,
    callId: callKey,
    msgKey: callKey,
    state: 'ringing',
    isMicMuted: false,
    isCameraOn: isVideo
  };
  syncCallModalUI();
  playCallRingTone(false);
  attachCallSignalingListeners(cid, callKey, false);
};

window.__cognitoStartCall = async (peerUid, callType = 'audio') => {
  if (!S.me || !peerUid || isGroup(peerUid) || activeWebCall) return;
  if (!S.contacts.has(peerUid)) {
    toast('Add ' + firstName(nameOf(peerUid)) + ' as a friend to start a call.', true);
    return;
  }
  const isVideo = callType === 'video';
  const cid = chatId(S.me.uid, peerUid), base = 'chats/' + cid;
  const callId = db.ref(base + '/calls').push().key;
  markCallHandledWeb(callId);

  activeWebCall = {
    peerUid,
    callType: isVideo ? 'video' : 'audio',
    isVideo,
    isOutgoing: true,
    callId,
    msgKey: callId,
    state: 'ringing',
    isMicMuted: false,
    isCameraOn: isVideo
  };
  syncCallModalUI();
  playCallRingTone(true);

  try {
    await setupWebRtcPeerConnection(cid, callId, true, isVideo);
    attachCallSignalingListeners(cid, callId, true);

    const rawOffer = await webPeerConnection.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: isVideo
    });
    const offerSdp = preferOpusSdp(rawOffer.sdp);
    await webPeerConnection.setLocalDescription({ type: rawOffer.type, sdp: offerSdp });

    const callNodeData = {
      callerUid: S.me.uid,
      calleeUid: peerUid,
      isVideo,
      status: 'ringing',
      createdAt: TS,
      offer: { type: rawOffer.type || 'offer', sdp: offerSdp }
    };
    await db.ref(base + '/calls/' + callId).set(callNodeData);

    const encoded = CALL_PREFIX + JSON.stringify({ type: isVideo ? 'video' : 'audio', caller: S.me.uid, state: 'ringing', dur: 0 });
    const preview = (isVideo ? 'Incoming video call|' : 'Incoming voice call|') + callId;
    const up = {};
    up[base + '/messages/' + callId] = { uid: S.me.uid, timestamp: TS, text: encoded };
    up['userChats/' + S.me.uid + '/' + peerUid + '/last'] = preview;
    up['userChats/' + S.me.uid + '/' + peerUid + '/ts'] = TS;
    up['userChats/' + S.me.uid + '/' + peerUid + '/from'] = S.me.uid;
    up['userChats/' + S.me.uid + '/' + peerUid + '/unread'] = 0;
    up['userChats/' + peerUid + '/' + S.me.uid + '/last'] = preview;
    up['userChats/' + peerUid + '/' + S.me.uid + '/ts'] = TS;
    up['userChats/' + peerUid + '/' + S.me.uid + '/from'] = S.me.uid;
    up['userChats/' + peerUid + '/' + S.me.uid + '/unread'] = firebase.database.ServerValue.increment(1);
    await db.ref().update(up).catch(() => {});
  } catch (err) {
    console.warn('Failed to start WebRTC call:', err);
    toast('Microphone' + (isVideo ? '/Camera' : '') + ' permission is required for calls.', true);
    endWebCall(false, false);
  }
};

async function acceptWebCall() {
  if (!activeWebCall || !S.me) return;
  const c = activeWebCall;
  const cid = chatId(S.me.uid, c.peerUid);
  const callId = c.callId;
  markCallHandledWeb(callId);
  stopCallRingTone();

  try {
    const snap = await db.ref('chats/' + cid + '/calls/' + callId).once('value');
    const callData = snap.val() || {};
    if (!callData.offer || !callData.offer.sdp) {
      toast('Call offer expired or ended.', true);
      endWebCall(true, false);
      return;
    }

    await setupWebRtcPeerConnection(cid, callId, false, c.isVideo);
    attachCallSignalingListeners(cid, callId, false);

    await webPeerConnection.setRemoteDescription(new RTCSessionDescription({
      type: callData.offer.type || 'offer',
      sdp: preferOpusSdp(callData.offer.sdp)
    }));
    await flushPendingIceCandidates();

    const rawAnswer = await webPeerConnection.createAnswer();
    const answerSdp = preferOpusSdp(rawAnswer.sdp);
    await webPeerConnection.setLocalDescription({ type: rawAnswer.type, sdp: answerSdp });

    await db.ref('chats/' + cid + '/calls/' + callId).update({
      answer: { type: rawAnswer.type || 'answer', sdp: answerSdp },
      status: 'connected'
    });

    onWebCallConnected();
    db.ref('userChats/' + c.peerUid + '/' + S.me.uid).update({
      last: 'Call connected',
      ts: TS,
      from: S.me.uid,
      unread: firebase.database.ServerValue.increment(1)
    }).catch(() => {});
  } catch (err) {
    console.warn('Failed to accept WebRTC call:', err);
    toast('Could not connect microphone/camera.', true);
    endWebCall(false, true);
  }
}

function endWebCall(fromRemote = false, isDecline = false) {
  if (!activeWebCall) return;
  const c = activeWebCall;
  activeWebCall = null;
  lastCallEndedAtMs = Date.now();
  if (c.callId) markCallHandledWeb(c.callId);
  stopCallRingTone();
  clearInterval(callTimerInt);
  if (callSignalingCleanup) { try { callSignalingCleanup(); } catch {} callSignalingCleanup = null; }
  cleanupWebRtcMedia();
  syncCallModalUI();

  if (S.me && c.peerUid && c.callId) {
    const cid = chatId(S.me.uid, c.peerUid);
    const callRef = db.ref('chats/' + cid + '/calls/' + c.callId);
    if (!fromRemote) {
      const finalStatus = isDecline ? 'declined' : 'ended';
      callRef.update({ status: finalStatus }).catch(() => {});
      const preview = c.isVideo ? 'Video call' : 'Voice call';
      db.ref('userChats/' + S.me.uid + '/' + c.peerUid).update({ last: preview, unread: 0 }).catch(() => {});
      db.ref('userChats/' + c.peerUid + '/' + S.me.uid).update({ last: preview, unread: 0 }).catch(() => {});
    }
    setTimeout(() => {
      callRef.remove().catch(() => {});
    }, 2000);
  }
}

if ($('#c-call-audio')) $('#c-call-audio').addEventListener('click', () => { if (S.cur) window.__cognitoStartCall(S.cur.uid, 'audio'); });
if ($('#c-call-video')) $('#c-call-video').addEventListener('click', () => { if (S.cur) window.__cognitoStartCall(S.cur.uid, 'video'); });
if ($('#call-accept-btn')) $('#call-accept-btn').addEventListener('click', acceptWebCall);
if ($('#call-decline-btn')) $('#call-decline-btn').addEventListener('click', () => endWebCall(false, true));
if ($('#call-end-btn')) $('#call-end-btn').addEventListener('click', () => endWebCall(false, false));
if ($('#call-mic-btn')) {
  $('#call-mic-btn').addEventListener('click', () => {
    if (!activeWebCall) return;
    activeWebCall.isMicMuted = !activeWebCall.isMicMuted;
    if (webLocalStream) {
      webLocalStream.getAudioTracks().forEach(t => { t.enabled = !activeWebCall.isMicMuted; });
    }
    syncCallModalUI();
  });
}
if ($('#call-cam-btn')) {
  $('#call-cam-btn').addEventListener('click', () => {
    if (!activeWebCall) return;
    activeWebCall.isCameraOn = !activeWebCall.isCameraOn;
    if (webLocalStream) {
      webLocalStream.getVideoTracks().forEach(t => { t.enabled = activeWebCall.isCameraOn; });
    }
    syncCallModalUI();
  });
}
setTimeout(checkUrlNameDropParam, 1400);

/* ═══ Boot ════════════════════════════════════════════════════ */
let bootResolved = false;
const bootFallbackTimer = setTimeout(() => {
  if (!bootResolved) {
    bootResolved = true;
    $('#boot').hidden = true;
    if (!registering) routeAuth(auth.currentUser);
  }
}, 2200);
auth.onAuthStateChanged(user => {
  bootResolved = true;
  clearTimeout(bootFallbackTimer);
  $('#boot').hidden = true;
  if (registering) return;               // the register handler continues the flow itself
  routeAuth(user);
});
}

export default function App() {
  useEffect(() => {
    ensureFirebaseLoaded()
      .then(() => {
        bootCognitoController();
      })
      .catch((err) => {
        console.error('Failed to initialize Cognito:', err);
        const bootEl = document.getElementById('boot');
        if (bootEl) bootEl.hidden = true;
        const authEl = document.getElementById('auth');
        if (authEl) authEl.hidden = false;
      });
  }, []);

  return (
    <div className="cognito-react-shell" style={{ height: '100dvh', width: '100%' }}>
      
<svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>
  <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></symbol>
  <symbol id="i-back" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></symbol>
  <symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></symbol>
  <symbol id="i-down" viewBox="0 0 24 24"><path d="M12 5v14M5 12l7 7 7-7"/></symbol>
  <symbol id="i-cam" viewBox="0 0 24 24"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></symbol>
  <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
  <symbol id="i-chat" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.3-4.4A8 8 0 1 1 21 12z"/></symbol>
  <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17.2 14.5c2.6.1 4.4 1.9 4.9 4.5"/></symbol>
  <symbol id="i-verified" viewBox="0 0 24 24"><path d="M12.00 1.70 L15.33 3.96 L19.28 4.72 L20.04 8.67 L22.30 12.00 L20.04 15.33 L19.28 19.28 L15.33 20.04 L12.00 22.30 L8.67 20.04 L4.72 19.28 L3.96 15.33 L1.70 12.00 L3.96 8.67 L4.72 4.72 L8.67 3.96Z" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/><path d="M8.1 12.4l2.7 2.7 5.2-5.6" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></symbol>
  <symbol id="i-image" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3L16 12l4 4"/></symbol>
  <symbol id="i-more" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-reply" viewBox="0 0 24 24"><path d="M9 17l-5-5 5-5"/><path d="M4 12h11a5 5 0 0 1 5 5v2"/></symbol>
  <symbol id="i-edit" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></symbol>
  <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></symbol>
  <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></symbol>
  <symbol id="i-eye-off" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.5 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="m1 1 22 22"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></symbol>
  <symbol id="i-pin" viewBox="0 0 24 24"><path d="M15 4.5l-4 4L7 10l-1.5 1.5 7 7L14 17l1.5-4 4-4M9 15l-4.5 4.5M14.5 4L20 9.5"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="i-group-add" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><path d="M19 8v6M16 11h6"/></symbol>
  <symbol id="i-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3 7 9 6 9-6"/></symbol>
  <symbol id="i-lock" viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></symbol>
  <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c.8-4 3.8-6 8-6s7.2 2 8 6"/></symbol>
  <symbol id="i-at" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></symbol>
  <symbol id="i-bell" viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></symbol>
  <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></symbol>
  <symbol id="i-key" viewBox="0 0 24 24"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M16 6l3 3M19 3l2 2"/></symbol>
  <symbol id="i-logout" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></symbol>
  <symbol id="i-trash" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></symbol>
  <symbol id="i-filter" viewBox="0 0 24 24"><line x1="2.4" y1="6.2" x2="21.6" y2="6.2" strokeWidth="2.1"/><line x1="5.3" y1="12" x2="18.7" y2="12" strokeWidth="2.1"/><line x1="8.4" y1="17.8" x2="15.6" y2="17.8" strokeWidth="2.1"/></symbol>
  <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></symbol>
  <symbol id="i-poll" viewBox="0 0 24 24"><rect x="4" y="12" width="4" height="8" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><rect x="16" y="8" width="4" height="12" rx="1"/></symbol>
  <symbol id="i-filter" viewBox="0 0 24 24"><line x1="2.4" y1="6.2" x2="21.6" y2="6.2" strokeWidth="2.1"/><line x1="5.3" y1="12" x2="18.7" y2="12" strokeWidth="2.1"/><line x1="8.4" y1="17.8" x2="15.6" y2="17.8" strokeWidth="2.1"/></symbol>
  <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></symbol>
  <symbol id="i-poll" viewBox="0 0 24 24"><rect x="4" y="12" width="4" height="8" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><rect x="16" y="8" width="4" height="12" rx="1"/></symbol>
</defs></svg>

<div id="boot"><img className="mark" alt="" src="/logo.png?v=3.4" /></div>
<div id="boot"><img className="mark" alt="" src="/logo.png?v=3.4" /></div>


<main id="auth" hidden>
  <div id="auth-box">
    <div className="auth-brand">
      <img className="mark" alt="" src="/logo.png?v=3.4" />
      <img className="mark" alt="" src="/logo.png?v=3.4" />
      <h1 data-app="">Cognito</h1>
      <p>Fast, private, ephemeral messaging</p>
    </div>
    <div className="auth-tabs" id="auth-tabs">
      <button type="button" id="tab-login" className="on">Sign In</button>
      <button type="button" id="tab-register">Create Account</button>
    </div>

    <form id="login" className="panel" noValidate>
      <div className="inp-wrap"><svg className="ic"><use href="#i-mail"/></svg><input id="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="off" spellCheck="false" placeholder="Email address" aria-label="Email address" /></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="pass" type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" /><button type="button" className="pw-eye" data-for="pass" aria-label="Show password"><svg className="ic"><use href="#i-eye"/></svg></button></div>
      <p className="status bad" id="auth-err" role="alert"></p>
      <button className="btn primary" id="auth-btn" type="submit">Sign In</button>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
        <button className="link" id="forgot" type="button">Forgot password?</button>
        <button className="link" id="go-register" type="button">New here? Join →</button>
      </div>
    </form>

    <form id="register" className="panel" noValidate hidden>
      <div className="inp-wrap"><svg className="ic"><use href="#i-user"/></svg><input id="r-name" autoComplete="name" maxLength="40" placeholder="Full name" aria-label="Full name" /></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-at"/></svg><input id="r-user" autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength="20" placeholder="username (3–20 chars)" aria-label="Username" /><span id="r-un-badge" className="un-live-badge" hidden></span></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-mail"/></svg><input id="r-email" type="email" autoComplete="email" inputMode="email" autoCapitalize="off" spellCheck="false" placeholder="Email address" aria-label="Email address" /></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="r-pass" type="password" autoComplete="new-password" placeholder="Password (at least 8 chars)" aria-label="Password" /><button type="button" className="pw-eye" data-for="r-pass" aria-label="Show password"><svg className="ic"><use href="#i-eye"/></svg></button></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="r-pass2" type="password" autoComplete="new-password" placeholder="Confirm password" aria-label="Confirm password" /><button type="button" className="pw-eye" data-for="r-pass2" aria-label="Show password"><svg className="ic"><use href="#i-eye"/></svg></button></div>
      <p className="status bad" id="r-err" role="alert"></p>
      <button className="btn primary" id="r-btn" type="submit">Register</button>
      <p className="alt">Already have an account?<button className="link" id="go-login" type="button">Sign in</button></p>
    </form>

    <form id="gate" className="panel" noValidate hidden>
      <h1 style={{ fontSize: '21px', textAlign: 'center' }}>Complete your profile</h1>
      <p className="sub" style={{ textAlign: 'center' }}>Choose your display name and unique @username.</p>
      <div className="inp-wrap"><svg className="ic"><use href="#i-user"/></svg><input id="g-name" autoComplete="name" maxLength="40" placeholder="Your full name" aria-label="Your name" /></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-at"/></svg><input id="g-user" autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength="20" placeholder="Username (e.g. rhetek)" aria-label="Username" /></div>
      <p className="status" id="g-msg" role="alert"></p>
      <button className="btn primary" id="g-btn" type="submit">Continue</button>
      <button className="link" id="g-out" type="button" style={{ alignSelf: 'center' }}>Use a different account</button>
    </form>

  </div>
</main>


<div id="app" hidden data-view="list">
  <nav id="nav" aria-label="Main">
    <button className="tab on" id="t-chats" data-t="chats" type="button" aria-label="Chats"><svg className="ic"><use href="#i-chat"/></svg><b className="tbadge" id="tb-chats" hidden></b></button>
    <button className="tab" id="t-search" data-t="search" type="button" aria-label="Search"><svg className="ic"><use href="#i-search"/></svg></button>
    <button className="tab" id="t-search" data-t="search" type="button" aria-label="Search"><svg className="ic"><use href="#i-search"/></svg></button>
    <button className="tab" id="t-people" data-t="people" type="button" aria-label="People"><svg className="ic"><use href="#i-users"/></svg><b className="tbadge" id="tb-people" hidden></b></button>
    <button className="tab" id="b-me" data-t="me" type="button" aria-label="Your profile"></button>
  </nav>

  <aside id="side">

    <section id="v-list" className="page">
      <header className="bar">
        <h1 data-app="">Cognito</h1>
        <div className="hdr-filter-wrap">
          <button type="button" id="filter-active-chip" className="filter-active-chip" hidden></button>
          <button type="button" id="filter-btn" aria-label="Filter messages"><svg className="ic" style={{ width: '20px', height: '20px' }}><use href="#i-filter"/></svg></button>
          <div id="filter-dropdown" role="menu" hidden>
            <button type="button" className="fd-item on" data-f="all"><span className="fd-item-left"><span>All Messages</span></span><svg className="ic fd-check" style={{ width: '17px', height: '17px' }}><use href="#i-check"/></svg></button>
            <div className="fd-sep"></div>
            <button type="button" className="fd-item" data-f="unread"><span className="fd-item-left"><span>Unread</span><span className="fd-badge" id="fd-unread-cnt" hidden></span></span><svg className="ic fd-check" style={{ width: '17px', height: '17px' }} hidden><use href="#i-check"/></svg></button>
            <div className="fd-sep"></div>
            <button type="button" className="fd-item" data-f="online"><span className="fd-item-left"><span>Online</span><span className="fd-badge" id="fd-online-cnt" hidden></span></span><svg className="ic fd-check" style={{ width: '17px', height: '17px' }} hidden><use href="#i-check"/></svg></button>
          </div>
        </div>
      </header>
      <div id="strip" aria-label="Status updates"></div>
      <header className="bar">
        <h1 data-app="">Cognito</h1>
        <div className="hdr-filter-wrap">
          <button type="button" id="filter-active-chip" className="filter-active-chip" hidden></button>
          <button type="button" id="filter-btn" aria-label="Filter messages"><svg className="ic" style={{ width: '20px', height: '20px' }}><use href="#i-filter"/></svg></button>
          <div id="filter-dropdown" role="menu" hidden>
            <button type="button" className="fd-item on" data-f="all"><span className="fd-item-left"><span>All Messages</span></span><svg className="ic fd-check" style={{ width: '17px', height: '17px' }}><use href="#i-check"/></svg></button>
            <div className="fd-sep"></div>
            <button type="button" className="fd-item" data-f="unread"><span className="fd-item-left"><span>Unread</span><span className="fd-badge" id="fd-unread-cnt" hidden></span></span><svg className="ic fd-check" style={{ width: '17px', height: '17px' }} hidden><use href="#i-check"/></svg></button>
            <div className="fd-sep"></div>
            <button type="button" className="fd-item" data-f="online"><span className="fd-item-left"><span>Online</span><span className="fd-badge" id="fd-online-cnt" hidden></span></span><svg className="ic fd-check" style={{ width: '17px', height: '17px' }} hidden><use href="#i-check"/></svg></button>
          </div>
        </div>
      </header>
      <div id="strip" aria-label="Status updates"></div>
      <div id="app-update-bar" className="app-update-banner" hidden>
        <div className="aub-body">
          <strong id="aub-title">Cognito Update Available</strong>
          <span id="aub-sub">Tap Update to install the latest version</span>
        </div>
        <button className="pbtn" id="aub-btn" type="button">Update</button>
      </div>
      <div id="list" className="scroll"></div>
      <div id="list-empty" className="empty" hidden></div>
    </section>

    <section id="v-search" className="page" hidden>
      <header className="bar"><h1>Search</h1></header>
      <div id="list" className="scroll"></div>
      <div id="list-empty" className="empty" hidden></div>
    </section>

    <section id="v-search" className="page" hidden>
      <header className="bar"><h1>Search</h1></header>
      <div id="searchrow" className="ios26-search">
        <svg className="ic search-ic"><use href="#i-search"/></svg>
        <input id="q" type="search" placeholder="Search people" autoComplete="off" autoCapitalize="off" spellCheck="false" aria-label="Search people" />
        <input id="q" type="search" placeholder="Search people" autoComplete="off" autoCapitalize="off" spellCheck="false" aria-label="Search people" />
        <button type="button" id="q-clear" className="ios26-clear" hidden aria-label="Clear search">✕</button>
      </div>
      <div id="results" className="scroll"></div>
      <div id="results" className="scroll"></div>
    </section>

    <section id="v-people" className="page" hidden>
      <header className="bar">
        <h1>People</h1>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <button className="pbtn line" id="people-connect-btn" type="button" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>Connect</button>
          <button className="pbtn line" id="people-grp-btn" type="button" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-group-add"/></svg>New Group</button>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <button className="pbtn line" id="people-connect-btn" type="button" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>Connect</button>
          <button className="pbtn line" id="people-grp-btn" type="button" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-group-add"/></svg>New Group</button>
        </div>
      </header>
      <div id="fr-searchrow" className="ios26-search">
        <svg className="ic search-ic"><use href="#i-search"/></svg>
        <input id="fr-q" type="search" placeholder="Search friends" autoComplete="off" autoCapitalize="off" spellCheck="false" aria-label="Search friends" />
        <button type="button" id="fr-q-clear" className="ios26-clear" hidden aria-label="Clear search">✕</button>
      </div>
      <div className="pad scroll">
        <div id="req-block" hidden><div className="sec">Friend requests <span id="rq-n"></span></div><div id="req-list"></div></div>
        <div className="sec">Friends <span id="fr-n"></span></div>
        <div id="fr-list"></div>
        <div id="fr-empty" className="empty" hidden><strong>No friends yet</strong>Search for a username on the Chats tab to send a request.</div>
      </div>
    </section>

    <section id="v-profile" className="page" hidden>
      <header className="bar">
        <h1>Settings</h1>
        <button className="theme-toggle" id="theme-btn" type="button" title="Switch theme" aria-label="Switch theme"><svg className="ic" id="theme-ic"><use href="#i-sun"/></svg></button>
        <button className="theme-toggle" id="theme-btn" type="button" title="Switch theme" aria-label="Switch theme"><svg className="ic" id="theme-ic"><use href="#i-sun"/></svg></button>
      </header>
      <div className="pad scroll">
        <div className="pf-card-hero">
          <div style={{ position: 'relative', display: 'inline-flex', justifyContent: 'center' }}>
            <button className="avbtn" id="pf-av" aria-label="Change photo"><span className="cam"><svg className="ic"><use href="#i-cam"/></svg></span></button>
          </div>
          <div className="pf-name-big" id="pf-title"></div>
          <div className="pf-hero-un" id="pf-hero-un" hidden></div>
          <div className="pf-hero-un" id="pf-hero-un" hidden></div>
          <div className="pf-actions">
            <button className="link" id="pf-change" type="button">Set new photo</button>
            <button className="link danger" id="pf-remove" type="button" hidden>Remove photo</button>
            <button className="link" id="pf-change" type="button">Set new photo</button>
            <button className="link danger" id="pf-remove" type="button" hidden>Remove photo</button>
          </div>
          <input type="file" id="pf-file" accept="image/*" hidden />
        </div>

        <div className="pf-sec-title">ACCOUNT</div>
        <div className="pf-sec-title">ACCOUNT</div>
        <div className="group">
          <label className="field"><span>Name</span><input id="pf-name" maxLength="40" autoComplete="name" placeholder="Your name" /><button className="btn primary" id="pf-save" type="button" hidden>Save</button></label>
          <div className="field"><span>Username</span><div className="val" id="pf-un"></div><button className="btn" id="pf-un-btn" type="button">Change</button></div>
          <div className="field"><span>Email</span><div className="val" id="pf-email"></div><button className="btn" id="pf-em-btn" type="button">Change</button></div>
          <div className="field" id="pf-namedrop-row" style={{ cursor: 'pointer' }}><span>Connect</span><div className="val" style={{ color: 'var(--text)', fontWeight: '500' }}>Tap to connect nearby</div><button className="btn" id="pf-namedrop-btn" type="button">Open</button></div>
          <div className="field" id="pf-namedrop-row" style={{ cursor: 'pointer' }}><span>Connect</span><div className="val" style={{ color: 'var(--text)', fontWeight: '500' }}>Tap to connect nearby</div><button className="btn" id="pf-namedrop-btn" type="button">Open</button></div>
        </div>

        <div className="pf-sec-title">PRIVACY &amp; SECURITY</div>
        <div className="pf-sec-title">PRIVACY &amp; SECURITY</div>
        <div className="group">
          <label className="field sel2"><span>Last seen &amp; online</span><select id="pf-seen"><option value="everyone">Everyone</option><option value="contacts">Contacts</option><option value="nobody">Only me</option></select></label>
          <label className="field sel2"><span>Profile photo</span><select id="pf-photo"><option value="everyone">Everyone</option><option value="contacts">Contacts</option><option value="nobody">Only me</option></select></label>
          <button className="row-btn" id="pf-blocked" type="button"><span>Blocked users</span><small id="pf-blocked-n">None</small></button>
          <button className="row-btn" id="pf-blocked" type="button"><span>Blocked users</span><small id="pf-blocked-n">None</small></button>
        </div>

        <div className="pf-sec-title">PREFERENCES &amp; UPDATES</div>
        <div className="pf-sec-title">PREFERENCES &amp; UPDATES</div>
        <div className="group">
          <label className="toggle"><span>Message sound<small>Play a tone for incoming messages</small></span><input type="checkbox" id="pf-sound" /><i></i></label>
          <div className="field" id="pf-check-update" style={{ cursor: 'pointer' }}>
            <div style={{ flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '15px', fontWeight: '500', color: 'var(--text)' }}>App updates</span>
              <small id="pf-update-sub" style={{ fontSize: '12.5px', color: 'var(--muted)' }}>Version 3.4.0 · Up to date</small>
            </div>
            <button className="btn" id="pf-update-pill" type="button">Check</button>
          </div>
          <label className="toggle"><span>Message sound<small>Play a tone for incoming messages</small></span><input type="checkbox" id="pf-sound" /><i></i></label>
          <div className="field" id="pf-check-update" style={{ cursor: 'pointer' }}>
            <div style={{ flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '15px', fontWeight: '500', color: 'var(--text)' }}>App updates</span>
              <small id="pf-update-sub" style={{ fontSize: '12.5px', color: 'var(--muted)' }}>Version 3.4.0 · Up to date</small>
            </div>
            <button className="btn" id="pf-update-pill" type="button">Check</button>
          </div>
        </div>

        <div className="pf-sec-title" id="pf-admin-hdr" hidden>ADMINISTRATION</div>
        <div className="pf-sec-title" id="pf-admin-hdr" hidden>ADMINISTRATION</div>
        <div className="group" id="pf-admin" hidden>
          <button className="row-btn" id="pf-bg" type="button"><span>Manage users &amp; badges</span><small>Admin</small></button>
          <button className="row-btn" id="pf-admin-update" type="button"><span>Push app update (APK)</span><small>OTA Updater</small></button>
        </div>

        <div className="pf-sec-title">SESSION</div>
        <div className="group" style={{ marginBottom: '28px' }}>
        <div className="pf-sec-title">SESSION</div>
        <div className="group" style={{ marginBottom: '28px' }}>
          <button className="row-btn" id="pf-reset" type="button"><span>Send password reset email</span></button>
          <button className="row-btn danger" id="pf-out" type="button"><span style={{ fontWeight: '600' }}>Sign out</span></button>
          <button className="row-btn danger" id="pf-del" type="button"><span>Delete account</span><small>Permanent</small></button>
          <button className="row-btn danger" id="pf-out" type="button"><span style={{ fontWeight: '600' }}>Sign out</span></button>
          <button className="row-btn danger" id="pf-del" type="button"><span>Delete account</span><small>Permanent</small></button>
        </div>
      </div>
    </section>

  </aside>

  <section id="chat">
    <div id="chat-empty">
      <img className="mark" alt="" src="/logo.png?v=3.4" />
      <img className="mark" alt="" src="/logo.png?v=3.4" />
      <strong data-app="">Cognito</strong>
      <span>Select a chat to start messaging.</span>
      <span className="sec-note-pill">🔒 Your messages &amp; photos are private and secured</span>
    </div>

    <div id="conv" hidden>
      <header className="bar chat-bar">
        <button className="icon back" id="c-back" aria-label="Back to chats"><svg className="ic"><use href="#i-back"/></svg></button>
        <div className="chat-center-stack">
          <span id="c-av"></span>
          <div className="who" id="c-who" style={{ cursor: 'pointer' }}><div id="c-name"></div><div id="c-status"></div></div>
        </div>
        <div className="chat-call-actions" id="c-call-actions">
          <button className="chat-call-btn" id="c-call-audio" type="button" title="Voice Call" aria-label="Voice Call">📞</button>
          <button className="chat-call-btn" id="c-call-video" type="button" title="Video Call" aria-label="Video Call">📹</button>
        </div>
        <div className="chat-call-actions" id="c-call-actions">
          <button className="chat-call-btn" id="c-call-audio" type="button" title="Voice Call" aria-label="Voice Call">📞</button>
          <button className="chat-call-btn" id="c-call-video" type="button" title="Video Call" aria-label="Video Call">📹</button>
        </div>
      </header>
      <div id="chat-dropdown" className="app-dropdown" role="menu" hidden>
        <button className="dd-item" id="cm-pin" type="button"><span>Pin chat</span><svg className="ic"><use href="#i-pin"/></svg></button>
        <button className="dd-item" id="cm-ttl" type="button"><span>Disappearing messages: Off</span><span className="dd-ic">Off</span></button>
        <button className="dd-item" id="cm-profile" type="button"><span>View profile</span><svg className="ic"><use href="#i-user"/></svg></button>
        <div className="dd-sep"></div>
        <button className="dd-item danger" id="cm-del" type="button"><span>Delete chat</span><svg className="ic"><use href="#i-trash"/></svg></button>
        <button className="dd-item danger" id="cm-block" type="button"><span>Block</span><svg className="ic"><use href="#i-shield"/></svg></button>
      </div>
      <div id="pin-bar" hidden>
        <div className="pin-bar-line"></div>
        <div className="pin-bar-body">
          <div className="pin-bar-lbl"><svg className="ic" style={{ width: '13px', height: '13px' }}><use href="#i-pin"/></svg>Pinned message</div>
          <div className="pin-bar-txt" id="pin-bar-txt"></div>
        </div>
        <button className="icon" id="pin-bar-x" type="button" aria-label="Unpin message"><svg className="ic" style={{ width: '18px', height: '18px' }}><use href="#i-x"/></svg></button>
      </div>
      <div id="msgs" className="scroll" role="log" aria-live="polite">
        <div id="ttl-note"></div>
        <div id="more-wrap" hidden><button id="more" type="button">Load earlier messages</button></div>
        <div id="empty-icebreaker" className="icebreaker-card" hidden></div>
        <div id="empty-icebreaker" className="icebreaker-card" hidden></div>
      </div>
      <button className="jump" id="jump" hidden aria-label="Jump to latest message"><svg className="ic"><use href="#i-down"/></svg></button>
      <div id="notice" hidden><span id="notice-t"></span><button className="pbtn" id="notice-b" type="button"></button></div>
      <div id="ctx-bar" hidden>
        <div className="ctx-accent"></div>
        <div className="ctx-body">
          <div id="ctx-title"></div>
          <div id="ctx-text"></div>
        </div>
        <button className="icon" id="ctx-x" type="button" aria-label="Cancel"><svg className="ic"><use href="#i-x"/></svg></button>
      </div>
      <footer className="composer" id="composer" hidden>
        <button className="icon" id="attach" type="button" aria-label="Add attachment"><svg className="ic"><use href="#i-plus"/></svg></button>
        <div id="attach-popover" className="attach-popover" hidden>
          <button type="button" className="attach-pop-item" id="ap-photo"><span className="attach-pop-ic"><svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-image"/></svg></span><span>Photo</span></button>
          <button type="button" className="attach-pop-item" id="ap-poll"><span className="attach-pop-ic"><svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-poll"/></svg></span><span>Poll</span></button>
        </div>
        <button className="icon" id="poll-btn" type="button" hidden aria-label="Create a poll"><svg className="ic"><use href="#i-poll"/></svg></button>
        <button className="icon" id="attach" type="button" aria-label="Add attachment"><svg className="ic"><use href="#i-plus"/></svg></button>
        <div id="attach-popover" className="attach-popover" hidden>
          <button type="button" className="attach-pop-item" id="ap-photo"><span className="attach-pop-ic"><svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-image"/></svg></span><span>Photo</span></button>
          <button type="button" className="attach-pop-item" id="ap-poll"><span className="attach-pop-ic"><svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-poll"/></svg></span><span>Poll</span></button>
        </div>
        <button className="icon" id="poll-btn" type="button" hidden aria-label="Create a poll"><svg className="ic"><use href="#i-poll"/></svg></button>
        <input type="file" id="img-file" accept="image/*" hidden />
        <textarea id="in" rows="1" placeholder="Message…" maxLength="4000" aria-label="Message" enterKeyHint="enter"></textarea>
        <button className="send" id="send" type="button" aria-label="Send" disabled hidden><svg className="ic"><use href="#i-up"/></svg></button>
        <button id="send-heart" type="button" aria-label="Send purple heart">💜</button>
        <textarea id="in" rows="1" placeholder="Message…" maxLength="4000" aria-label="Message" enterKeyHint="enter"></textarea>
        <button className="send" id="send" type="button" aria-label="Send" disabled hidden><svg className="ic"><use href="#i-up"/></svg></button>
        <button id="send-heart" type="button" aria-label="Send purple heart">💜</button>
      </footer>
    </div>
  </section>

  <section id="v-user-profile" hidden aria-label="Contact Info">
    <header className="up-topbar">
      <button type="button" className="up-back-pill" id="up-back"><svg className="ic" style={{ width: '15px', height: '15px' }}><use href="#i-back"/></svg>Back</button>
      <span className="up-topbar-title">Contact Info</span>
      <span style={{ width: '68px' }}></span>
    </header>
    <div className="up-hero">
      <div className="up-av-wrap" id="up-av-wrap"></div>
      <div className="up-name" id="up-name"></div>
      <div className="up-un" id="up-un"></div>
      <div className="up-seen-pill" id="up-seen-pill"></div>
    </div>
    <div className="up-tiles-row">
      <button type="button" className="up-tile" id="up-tile-msg"><svg className="ic"><use href="#i-chat"/></svg><span>message</span></button>
      <button type="button" className="up-tile" id="up-tile-pin"><svg className="ic"><use href="#i-pin"/></svg><span>pin</span></button>
      <button type="button" className="up-tile" id="up-tile-ttl"><svg className="ic"><use href="#i-clock"/></svg><span>24h off</span></button>
      <button type="button" className="up-tile" id="up-tile-photo"><svg className="ic"><use href="#i-image"/></svg><span>photo</span></button>
    </div>
    <div className="up-card" id="up-status-card" hidden>
      <div className="up-card-pad">
        <div className="up-card-hdr"><span>CURRENT STATUS</span><span id="up-status-time" style={{ textTransform: 'none', fontWeight: '500' }}></span></div>
        <div className="up-status-box" id="up-status-box">
          <div className="up-status-txt" id="up-status-txt"></div>
          <button type="button" className="up-like-pill" id="up-status-like">💜 Like</button>
        </div>
        <div className="up-cmt-list" id="up-cmt-list" hidden></div>
        <div className="up-cmt-row">
          <input id="up-cmt-in" maxLength="240" placeholder="Comment on status…" autoComplete="off" />
          <button type="button" className="up-cmt-send" id="up-cmt-send" aria-label="Comment"><svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-up"/></svg></button>
        </div>
      </div>
    </div>
    <div className="up-card">
      <div className="up-card-pad">
        <div className="up-card-hdr"><span>CONNECTION</span></div>
        <div className="up-conn-btns" id="up-conn-btns"></div>
      </div>
    </div>
    <div className="up-card">
      <label className="toggle up-opt-row" id="up-opt-pin-row">
        <svg className="ic" style={{ color: 'var(--accent-text)' }}><use href="#i-pin"/></svg>
        <span className="up-opt-body">
          <span className="up-opt-title">Pin Conversation</span>
          <span className="up-opt-sub">Keep this chat at the top of your list</span>
        </span>
        <input type="checkbox" id="up-opt-pin-cb" /><i></i>
      </label>
      <label className="toggle up-opt-row" id="up-opt-ttl-row">
        <svg className="ic" style={{ color: '#38bdf8' }}><use href="#i-clock"/></svg>
        <span className="up-opt-body">
          <span className="up-opt-title">Disappearing Messages</span>
          <span className="up-opt-sub" id="up-opt-ttl-sub">Off · Messages stay permanently</span>
        </span>
        <input type="checkbox" id="up-opt-ttl-cb" /><i></i>
      </label>
    </div>
    <div className="up-card">
      <button type="button" className="up-opt-row" id="up-opt-del-row">
        <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-trash"/></svg>
        <span className="up-opt-title" style={{ color: 'var(--danger)' }}>Delete Conversation</span>
      </button>
      <button type="button" className="up-opt-row" id="up-opt-block-row">
        <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-shield"/></svg>
        <span className="up-opt-title" id="up-opt-block-lbl" style={{ color: 'var(--danger)' }}>Block</span>
      </button>
    </div>
  </section>

  <section id="v-group-profile" hidden aria-label="Group Info">
    <header className="up-topbar">
      <button type="button" className="up-back-pill" id="gp-back"><svg className="ic" style={{ width: '15px', height: '15px' }}><use href="#i-back"/></svg>Back</button>
      <span className="up-topbar-title">Group Info</span>
      <button type="button" className="up-top-icon-btn" id="gp-add-top" aria-label="Add member" hidden><svg className="ic" style={{ width: '19px', height: '19px', color: 'var(--accent-text)' }}><use href="#i-group-add"/></svg></button>
    </header>
    <div className="up-hero">
      <div className="up-av-wrap" id="gp-av-wrap"></div>
      <div id="gp-photo-acts" style={{ display: 'flex', gap: '16px', marginTop: '8px', fontSize: '13.5px', fontWeight: '600' }} hidden>
        <button type="button" className="link" id="gp-photo-change">Change photo</button>
        <button type="button" className="link danger" id="gp-photo-rm" hidden>Remove photo</button>
      </div>
      <div className="up-name" id="gp-name"></div>
      <div className="up-seen-pill" id="gp-badge-pill" style={{ color: 'var(--accent-text)', fontWeight: '700' }}>GROUP · 0 members</div>
    </div>
    <div className="up-tiles-row">
      <button type="button" className="up-tile" id="gp-tile-msg"><svg className="ic"><use href="#i-chat"/></svg><span>message</span></button>
      <button type="button" className="up-tile" id="gp-tile-pin"><svg className="ic"><use href="#i-pin"/></svg><span>pin</span></button>
      <button type="button" className="up-tile" id="gp-tile-ttl"><svg className="ic"><use href="#i-clock"/></svg><span>24h off</span></button>
      <button type="button" className="up-tile" id="gp-tile-fourth"><svg className="ic"><use href="#i-image"/></svg><span>photo</span></button>
    </div>
    <div className="up-card" id="gp-admin-name-card" hidden>
      <div className="up-card-pad" style={{ padding: '10px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', height: '44px' }}>
          <span style={{ fontSize: '14px', fontWeight: '500', color: 'var(--muted)' }}>Group Name</span>
          <input id="gp-name-in" maxLength="50" placeholder="Enter name" autoComplete="off" style={{ flex: '1', minWidth: '0', fontSize: '15px', fontWeight: '600', color: 'var(--text)' }} />
          <button type="button" className="btn primary" id="gp-name-save" style={{ height: '32px', padding: '0 14px', fontSize: '12.5px' }} hidden>Save</button>
        </div>
      </div>
    </div>
    <div className="up-card">
      <label className="toggle up-opt-row" id="gp-opt-pin-row">
        <svg className="ic" style={{ color: 'var(--accent-text)' }}><use href="#i-pin"/></svg>
        <span className="up-opt-body">
          <span className="up-opt-title">Pin Conversation</span>
          <span className="up-opt-sub">Keep this group at the top of your list</span>
        </span>
        <input type="checkbox" id="gp-opt-pin-cb" /><i></i>
      </label>
      <label className="toggle up-opt-row" id="gp-opt-ttl-row">
        <svg className="ic" style={{ color: '#38bdf8' }}><use href="#i-clock"/></svg>
        <span className="up-opt-body">
          <span className="up-opt-title">Disappearing Messages</span>
          <span className="up-opt-sub" id="gp-opt-ttl-sub">Off · Messages stay permanently</span>
        </span>
        <input type="checkbox" id="gp-opt-ttl-cb" /><i></i>
      </label>
    </div>
    <div className="gp-sec-hdr-row">
      <span id="gp-mem-hdr">MEMBERS (0)</span>
      <button type="button" className="link" id="gp-add-inline" style={{ fontSize: '12.5px', fontWeight: '700' }} hidden>+ Add Member</button>
    </div>
    <div className="up-card" id="gp-members-list" style={{ marginTop: '4px' }}></div>
    <div className="up-card">
      <button type="button" className="up-opt-row" id="gp-leave-del-row">
        <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-trash"/></svg>
        <span className="up-opt-title" id="gp-leave-del-lbl" style={{ color: 'var(--danger)' }}>Leave Group</span>
      </button>
    </div>
  </section>

  <section id="v-user-profile" hidden aria-label="Contact Info">
    <header className="up-topbar">
      <button type="button" className="up-back-pill" id="up-back"><svg className="ic" style={{ width: '15px', height: '15px' }}><use href="#i-back"/></svg>Back</button>
      <span className="up-topbar-title">Contact Info</span>
      <span style={{ width: '68px' }}></span>
    </header>
    <div className="up-hero">
      <div className="up-av-wrap" id="up-av-wrap"></div>
      <div className="up-name" id="up-name"></div>
      <div className="up-un" id="up-un"></div>
      <div className="up-seen-pill" id="up-seen-pill"></div>
    </div>
    <div className="up-tiles-row">
      <button type="button" className="up-tile" id="up-tile-msg"><svg className="ic"><use href="#i-chat"/></svg><span>message</span></button>
      <button type="button" className="up-tile" id="up-tile-pin"><svg className="ic"><use href="#i-pin"/></svg><span>pin</span></button>
      <button type="button" className="up-tile" id="up-tile-ttl"><svg className="ic"><use href="#i-clock"/></svg><span>24h off</span></button>
      <button type="button" className="up-tile" id="up-tile-photo"><svg className="ic"><use href="#i-image"/></svg><span>photo</span></button>
    </div>
    <div className="up-card" id="up-status-card" hidden>
      <div className="up-card-pad">
        <div className="up-card-hdr"><span>CURRENT STATUS</span><span id="up-status-time" style={{ textTransform: 'none', fontWeight: '500' }}></span></div>
        <div className="up-status-box" id="up-status-box">
          <div className="up-status-txt" id="up-status-txt"></div>
          <button type="button" className="up-like-pill" id="up-status-like">💜 Like</button>
        </div>
        <div className="up-cmt-list" id="up-cmt-list" hidden></div>
        <div className="up-cmt-row">
          <input id="up-cmt-in" maxLength="240" placeholder="Comment on status…" autoComplete="off" />
          <button type="button" className="up-cmt-send" id="up-cmt-send" aria-label="Comment"><svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-up"/></svg></button>
        </div>
      </div>
    </div>
    <div className="up-card">
      <div className="up-card-pad">
        <div className="up-card-hdr"><span>CONNECTION</span></div>
        <div className="up-conn-btns" id="up-conn-btns"></div>
      </div>
    </div>
    <div className="up-card">
      <label className="toggle up-opt-row" id="up-opt-pin-row">
        <svg className="ic" style={{ color: 'var(--accent-text)' }}><use href="#i-pin"/></svg>
        <span className="up-opt-body">
          <span className="up-opt-title">Pin Conversation</span>
          <span className="up-opt-sub">Keep this chat at the top of your list</span>
        </span>
        <input type="checkbox" id="up-opt-pin-cb" /><i></i>
      </label>
      <label className="toggle up-opt-row" id="up-opt-ttl-row">
        <svg className="ic" style={{ color: '#38bdf8' }}><use href="#i-clock"/></svg>
        <span className="up-opt-body">
          <span className="up-opt-title">Disappearing Messages</span>
          <span className="up-opt-sub" id="up-opt-ttl-sub">Off · Messages stay permanently</span>
        </span>
        <input type="checkbox" id="up-opt-ttl-cb" /><i></i>
      </label>
    </div>
    <div className="up-card">
      <button type="button" className="up-opt-row" id="up-opt-del-row">
        <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-trash"/></svg>
        <span className="up-opt-title" style={{ color: 'var(--danger)' }}>Delete Conversation</span>
      </button>
      <button type="button" className="up-opt-row" id="up-opt-block-row">
        <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-shield"/></svg>
        <span className="up-opt-title" id="up-opt-block-lbl" style={{ color: 'var(--danger)' }}>Block</span>
      </button>
    </div>
  </section>

  <section id="v-group-profile" hidden aria-label="Group Info">
    <header className="up-topbar">
      <button type="button" className="up-back-pill" id="gp-back"><svg className="ic" style={{ width: '15px', height: '15px' }}><use href="#i-back"/></svg>Back</button>
      <span className="up-topbar-title">Group Info</span>
      <button type="button" className="up-top-icon-btn" id="gp-add-top" aria-label="Add member" hidden><svg className="ic" style={{ width: '19px', height: '19px', color: 'var(--accent-text)' }}><use href="#i-group-add"/></svg></button>
    </header>
    <div className="up-hero">
      <div className="up-av-wrap" id="gp-av-wrap"></div>
      <div id="gp-photo-acts" style={{ display: 'flex', gap: '16px', marginTop: '8px', fontSize: '13.5px', fontWeight: '600' }} hidden>
        <button type="button" className="link" id="gp-photo-change">Change photo</button>
        <button type="button" className="link danger" id="gp-photo-rm" hidden>Remove photo</button>
      </div>
      <div className="up-name" id="gp-name"></div>
      <div className="up-seen-pill" id="gp-badge-pill" style={{ color: 'var(--accent-text)', fontWeight: '700' }}>GROUP · 0 members</div>
    </div>
    <div className="up-tiles-row">
      <button type="button" className="up-tile" id="gp-tile-msg"><svg className="ic"><use href="#i-chat"/></svg><span>message</span></button>
      <button type="button" className="up-tile" id="gp-tile-pin"><svg className="ic"><use href="#i-pin"/></svg><span>pin</span></button>
      <button type="button" className="up-tile" id="gp-tile-ttl"><svg className="ic"><use href="#i-clock"/></svg><span>24h off</span></button>
      <button type="button" className="up-tile" id="gp-tile-fourth"><svg className="ic"><use href="#i-image"/></svg><span>photo</span></button>
    </div>
    <div className="up-card" id="gp-admin-name-card" hidden>
      <div className="up-card-pad" style={{ padding: '10px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', height: '44px' }}>
          <span style={{ fontSize: '14px', fontWeight: '500', color: 'var(--muted)' }}>Group Name</span>
          <input id="gp-name-in" maxLength="50" placeholder="Enter name" autoComplete="off" style={{ flex: '1', minWidth: '0', fontSize: '15px', fontWeight: '600', color: 'var(--text)' }} />
          <button type="button" className="btn primary" id="gp-name-save" style={{ height: '32px', padding: '0 14px', fontSize: '12.5px' }} hidden>Save</button>
        </div>
      </div>
    </div>
    <div className="up-card">
      <label className="toggle up-opt-row" id="gp-opt-pin-row">
        <svg className="ic" style={{ color: 'var(--accent-text)' }}><use href="#i-pin"/></svg>
        <span className="up-opt-body">
          <span className="up-opt-title">Pin Conversation</span>
          <span className="up-opt-sub">Keep this group at the top of your list</span>
        </span>
        <input type="checkbox" id="gp-opt-pin-cb" /><i></i>
      </label>
      <label className="toggle up-opt-row" id="gp-opt-ttl-row">
        <svg className="ic" style={{ color: '#38bdf8' }}><use href="#i-clock"/></svg>
        <span className="up-opt-body">
          <span className="up-opt-title">Disappearing Messages</span>
          <span className="up-opt-sub" id="gp-opt-ttl-sub">Off · Messages stay permanently</span>
        </span>
        <input type="checkbox" id="gp-opt-ttl-cb" /><i></i>
      </label>
    </div>
    <div className="gp-sec-hdr-row">
      <span id="gp-mem-hdr">MEMBERS (0)</span>
      <button type="button" className="link" id="gp-add-inline" style={{ fontSize: '12.5px', fontWeight: '700' }} hidden>+ Add Member</button>
    </div>
    <div className="up-card" id="gp-members-list" style={{ marginTop: '4px' }}></div>
    <div className="up-card">
      <button type="button" className="up-opt-row" id="gp-leave-del-row">
        <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-trash"/></svg>
        <span className="up-opt-title" id="gp-leave-del-lbl" style={{ color: 'var(--danger)' }}>Leave Group</span>
      </button>
    </div>
  </section>
</div>

<dialog id="dlg-card" aria-label="Profile">
  <div className="dlg-h"><h2>Profile</h2><button className="icon" id="card-x" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div id="pcard" className="pcard"></div>
</dialog>

<dialog id="dlg-un" aria-label="Change username">
  <div className="dlg-h"><h2>Username</h2></div>
  <div className="dlg-b">
    <input id="un-in" autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength="20" placeholder="username" />
    <p className="status" id="un-msg" role="alert"></p>
    <div className="dlg-act">
      <button className="btn" id="un-no" type="button">Cancel</button>
      <button className="btn primary" id="un-ok" type="button" disabled>Save</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-em" aria-label="Change email">
  <div className="dlg-h"><h2>Change email</h2></div>
  <div className="dlg-b">
    <p>We’ll send a confirmation link to the new address. Your email changes once you open it.</p>
    <input id="em-new" type="email" autoComplete="email" inputMode="email" autoCapitalize="off" spellCheck="false" placeholder="New email address" />
    <input id="em-pass" type="password" autoComplete="current-password" placeholder="Current password" />
    <p className="status" id="em-msg" role="alert"></p>
    <div className="dlg-act">
      <button className="btn" id="em-no" type="button">Close</button>
      <button className="btn primary" id="em-ok" type="button" disabled>Send link</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-photo" aria-label="Profile photo">
  <div className="dlg-h"><h2>Profile photo</h2><button className="icon" id="ph-x" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div id="ph-body"></div>
</dialog>

<dialog id="dlg-bg" aria-label="Manage users">
  <div className="dlg-h">
    <button className="icon" id="bg-back" aria-label="Back" hidden><svg className="ic"><use href="#i-back"/></svg></button>
    <h2 id="bg-title">Manage users</h2>
    <button className="icon" id="bg-x" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div id="bg-wrap"><input id="bg-q" type="search" placeholder="Search people" autoComplete="off" /></div>
  <div id="bg-list" className="scroll"></div>
  <div id="bg-card" className="pcard" hidden></div>
</dialog>

<dialog id="dlg-msg" aria-label="Delete message">
  <div className="dlg-h"><h2>Delete message?</h2></div>
  <div className="dlg-b">
    <button className="btn warn" id="dm-all" type="button">Delete for everyone</button>
    <button className="btn" id="dm-me" type="button">Delete for me</button>
    <button className="btn" id="dm-no" type="button">Cancel</button>
  </div>
</dialog>



<dialog id="dlg-row-chat" aria-label="Chat actions">
  <div className="dlg-h"><h2 id="rc-title"></h2><button className="icon" id="rc-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="dlg-b">
    <p id="rc-sub"></p>
    <button className="btn primary" id="rc-pin" type="button">Pin to top 📌</button>
    <button className="btn" id="rc-profile" type="button">View profile page</button>
    <button className="btn warn" id="rc-del" type="button">Delete chat</button>
    <button className="btn primary" id="rc-pin" type="button">Pin to top 📌</button>
    <button className="btn" id="rc-profile" type="button">View profile page</button>
    <button className="btn warn" id="rc-del" type="button">Delete chat</button>
    <button className="btn" id="rc-no" type="button">Cancel</button>
  </div>
</dialog>

<dialog id="dlg-grp-create" aria-label="Create group">
  <div className="dlg-h"><h2>New Group</h2><button className="icon" id="gc-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="dlg-b scroll">
    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
      <button type="button" className="avbtn" id="gc-av-btn" style={{ flex: 'none' }} aria-label="Group photo">
        <span className="avw" style={{ '--s': '64px', '--h': '250' }}><span className="av" id="gc-av-prev">GP</span></span>
        <span className="cam" style={{ width: '26px', height: '26px' }}><svg className="ic" style={{ width: '14px', height: '14px' }}><use href="#i-cam"/></svg></span>
      </button>
      <input type="file" id="gc-file" accept="image/*" hidden />
      <div style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <input id="gc-name" maxLength="50" placeholder="Group name" autoComplete="off" />
        <input id="gc-bio" maxLength="160" placeholder="Group bio / description (optional)" autoComplete="off" style={{ height: '42px', fontSize: '14px' }} />
      </div>
    </div>
    <div className="sec" style={{ padding: '4px 2px 0' }}>Select friends to add</div>
    <div id="gc-members" className="grp-member-pick scroll"></div>
    <p className="status bad" id="gc-err" role="alert"></p>
    <div className="dlg-act">
      <button className="btn" id="gc-no" type="button">Cancel</button>
      <button className="btn primary" id="gc-go" type="button">Create Group</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-grp-info" aria-label="Group info">
  <div className="dlg-h">
    <h2 id="gi-title">Group Info</h2>
    <button className="icon" id="gi-add-open" type="button" aria-label="Add member" title="Add member" hidden><svg className="ic"><use href="#i-group-add"/></svg></button>
    <button className="icon" id="gi-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div className="dlg-b scroll">
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '6px', padding: '4px 0 6px' }}>
      <button type="button" className="avbtn" id="gi-av-btn" aria-label="Change group photo">
        <span id="gi-av"></span>
        <span className="cam" id="gi-av-cam"><svg className="ic"><use href="#i-cam"/></svg></span>
      </button>
      <div id="gi-photo-acts" style={{ display: 'flex', gap: '14px', fontSize: '13.5px', marginTop: '2px' }}>
        <button type="button" className="link" id="gi-photo-change">Change group photo</button>
        <button type="button" className="link danger" id="gi-photo-rm" hidden>Remove</button>
      </div>
      <input type="file" id="gi-file" accept="image/*" hidden />
      <div id="gi-name" style={{ fontSize: '21px', fontWeight: '800', marginTop: '2px' }}></div>
      <div id="gi-bio" style={{ fontSize: '13.5px', color: 'var(--muted)', maxWidth: '320px', lineHeight: '1.35' }}></div>
      <div id="gi-count" className="pcard-un" style={{ marginTop: '2px' }}></div>
    </div>

    <div className="group" id="gi-edit-fields" style={{ margin: '0', width: '100%' }}>
      <label className="field"><span>Name</span><input id="gi-name-in" maxLength="50" autoComplete="off" placeholder="Group name" /><button className="btn primary" id="gi-name-save" type="button" hidden>Save</button></label>
      <label className="field"><span>Bio</span><input id="gi-bio-in" maxLength="160" autoComplete="off" placeholder="Write a group bio…" /><button className="btn primary" id="gi-bio-save" type="button" hidden>Save</button></label>
    </div>

    <div className="sec" style={{ padding: '6px 2px 0' }}>Members <span id="gi-mem-hdr-cnt" style={{ color: 'var(--faint)' }}></span></div>
    <div id="gi-members" className="grp-member-pick"></div>

    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
      <button className="btn warn" id="gi-leave" type="button" hidden>Leave Group</button>
      <button className="btn warn" id="gi-del" type="button" hidden>Delete Group (Admin)</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-grp-add" aria-label="Add member">
  <div className="dlg-h"><h2>Add to Group</h2><button className="icon" id="gia-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="dlg-b">
    <div style={{ display: 'flex', gap: '8px' }}>
      <input id="gi-add-un" placeholder="Enter @username" autoComplete="off" autoCapitalize="off" spellCheck="false" style={{ flex: '1', height: '44px' }} />
      <button className="btn primary" id="gi-add-btn" type="button" style={{ height: '44px', padding: '0 18px' }}>Add</button>
    </div>
    <div className="sec" style={{ padding: '4px 2px 0' }}>Or tap a friend to add</div>
    <div id="gi-friend-chips" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', maxHeight: '220px', overflowY: 'auto' }}></div>
  </div>
</dialog>

<dialog id="dlg-st-create" aria-label="Create Status">
  <div className="dlg-h"><h2>Create Status</h2><button className="icon" id="stc-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
<dialog id="dlg-st-create" aria-label="Create Status">
  <div className="dlg-h"><h2>Create Status</h2><button className="icon" id="stc-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="dlg-b">
    <button type="button" className="ig-photo-post-btn" id="stc-photo-direct-btn">
      <svg className="ic" style={{ width: '19px', height: '19px' }}><use href="#i-cam"/></svg>
      <span>Post Photo Status from Gallery</span>
    </button>
    <input type="file" id="stc-file" accept="image/*" hidden />
    <div style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.06em', color: 'var(--muted)', marginTop: '2px' }}>OR SHARE A THOUGHT NOTE (24H)</div>
    <div id="stc-card" style={{ minHeight: '110px', padding: '14px' }}>
      <textarea id="stc-in" rows="2" maxLength="60" placeholder="Share a thought…"></textarea>
    <button type="button" className="ig-photo-post-btn" id="stc-photo-direct-btn">
      <svg className="ic" style={{ width: '19px', height: '19px' }}><use href="#i-cam"/></svg>
      <span>Post Photo Status from Gallery</span>
    </button>
    <input type="file" id="stc-file" accept="image/*" hidden />
    <div style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.06em', color: 'var(--muted)', marginTop: '2px' }}>OR SHARE A THOUGHT NOTE (24H)</div>
    <div id="stc-card" style={{ minHeight: '110px', padding: '14px' }}>
      <textarea id="stc-in" rows="2" maxLength="60" placeholder="Share a thought…"></textarea>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <span style={{ fontSize: '12.5px', fontWeight: '600', color: 'var(--muted)' }}>Theme:</span>
      <div id="stc-bgs" aria-label="Background color" style={{ display: 'flex', gap: '8px' }}></div>
    </div>
    <button type="button" className="stc-viewers-bar" id="stc-viewers-bar" hidden>
      <span id="stc-viewers-lbl">Viewed by 0 · 0 likes</span>
      <span style={{ color: 'var(--accent-text)', fontWeight: '700' }}>View list ›</span>
    </button>
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <span style={{ fontSize: '12.5px', fontWeight: '600', color: 'var(--muted)' }}>Theme:</span>
      <div id="stc-bgs" aria-label="Background color" style={{ display: 'flex', gap: '8px' }}></div>
    </div>
    <button type="button" className="stc-viewers-bar" id="stc-viewers-bar" hidden>
      <span id="stc-viewers-lbl">Viewed by 0 · 0 likes</span>
      <span style={{ color: 'var(--accent-text)', fontWeight: '700' }}>View list ›</span>
    </button>
    <div className="dlg-act">
      <button className="btn warn" id="stc-clear" type="button" hidden>Clear</button>
      <button className="btn warn" id="stc-clear" type="button" hidden>Clear</button>
      <button className="btn" id="stc-no" type="button">Cancel</button>
      <button className="btn primary" id="stc-go" type="button" disabled>Share Note</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-st-comments" aria-label="Status comments and likes">
  <div className="dlg-h">
    <span id="stcm-av"></span>
    <div style={{ flex: '1', minWidth: '0' }}>
      <div id="stcm-name" style={{ fontWeight: '700', fontSize: '15.5px' }}></div>
      <div id="stcm-sub" style={{ fontSize: '12.5px', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}></div>
    </div>
    <button className="icon" id="stcm-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div className="dlg-b">
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '14px', background: 'var(--raised)' }}>
      <span id="stcm-summary" style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text)' }}>💜 0 likes · 💬 0 comments</span>
      <button type="button" className="up-like-pill" id="stcm-like">💜 Like</button>
    </div>
    <div id="stcm-list" className="scroll" style={{ maxHeight: '260px', display: 'flex', flexDirection: 'column', gap: '8px' }}></div>
    <div className="up-cmt-row">
      <input id="stcm-in" maxLength="260" placeholder="Write a comment…" autoComplete="off" />
      <button type="button" className="up-cmt-send" id="stcm-send" aria-label="Send comment"><svg className="ic" style={{ width: '18px', height: '18px' }}><use href="#i-up"/></svg></button>
      <button className="btn primary" id="stc-go" type="button" disabled>Share Note</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-st-comments" aria-label="Status comments and likes">
  <div className="dlg-h">
    <span id="stcm-av"></span>
    <div style={{ flex: '1', minWidth: '0' }}>
      <div id="stcm-name" style={{ fontWeight: '700', fontSize: '15.5px' }}></div>
      <div id="stcm-sub" style={{ fontSize: '12.5px', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}></div>
    </div>
    <button className="icon" id="stcm-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div className="dlg-b">
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '14px', background: 'var(--raised)' }}>
      <span id="stcm-summary" style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text)' }}>💜 0 likes · 💬 0 comments</span>
      <button type="button" className="up-like-pill" id="stcm-like">💜 Like</button>
    </div>
    <div id="stcm-list" className="scroll" style={{ maxHeight: '260px', display: 'flex', flexDirection: 'column', gap: '8px' }}></div>
    <div className="up-cmt-row">
      <input id="stcm-in" maxLength="260" placeholder="Write a comment…" autoComplete="off" />
      <button type="button" className="up-cmt-send" id="stcm-send" aria-label="Send comment"><svg className="ic" style={{ width: '18px', height: '18px' }}><use href="#i-up"/></svg></button>
    </div>
  </div>
</dialog>

<dialog id="dlg-st-view" aria-label="Status">
  <div id="stv-prog"></div>
  <header id="stv-head">
    <span id="stv-av"></span>
    <div id="stv-who">
      <div id="stv-name"></div>
      <div id="stv-time"></div>
    </div>
    <div id="stv-acts" hidden>
      <button type="button" className="icon stv-trash-btn" id="stv-del" aria-label="Delete status"><svg className="ic"><use href="#i-trash"/></svg></button>
      <button type="button" className="icon stv-trash-btn" id="stv-del" aria-label="Delete status"><svg className="ic"><use href="#i-trash"/></svg></button>
    </div>
    <button className="icon stv-close-btn" id="stv-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
    <button className="icon stv-close-btn" id="stv-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </header>
  <div id="stv-stage">
    <div id="stv-note-card" className="stv-note-card" hidden>
      <div id="stv-note-av" className="stv-note-av"></div>
      <div id="stv-text"></div>
      <div id="stv-note-un" className="stv-note-un">@cognito</div>
    </div>
    <div id="stv-photo-frame" className="stv-photo-frame" hidden>
      <img id="stv-img" alt="Status photo" hidden />
    </div>
    <div id="stv-heart-burst" className="stv-heart-burst" hidden>
      <svg className="ic"><use href="#i-heart"/></svg>
    </div>
  </div>
  <div id="stv-comments-preview" className="stv-comments-preview" hidden></div>
    <div id="stv-note-card" className="stv-note-card" hidden>
      <div id="stv-note-av" className="stv-note-av"></div>
      <div id="stv-text"></div>
      <div id="stv-note-un" className="stv-note-un">@cognito</div>
    </div>
    <div id="stv-photo-frame" className="stv-photo-frame" hidden>
      <img id="stv-img" alt="Status photo" hidden />
    </div>
    <div id="stv-heart-burst" className="stv-heart-burst" hidden>
      <svg className="ic"><use href="#i-heart"/></svg>
    </div>
  </div>
  <div id="stv-comments-preview" className="stv-comments-preview" hidden></div>
  <footer id="stv-foot">
    <button type="button" id="stv-viewers-btn" className="stv-mine-activity-pill" hidden>
      <svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-eye"/></svg>
      <span id="stv-viewers-cnt">0 views</span>
      <svg className="ic" style={{ width: '16px', height: '16px', opacity: '0.8' }}><use href="#i-up"/></svg>
    </button>
    <button type="button" id="stv-viewers-btn" className="stv-mine-activity-pill" hidden>
      <svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-eye"/></svg>
      <span id="stv-viewers-cnt">0 views</span>
      <svg className="ic" style={{ width: '16px', height: '16px', opacity: '0.8' }}><use href="#i-up"/></svg>
    </button>
    <div id="stv-peer-bar" className="stv-peer-bar" hidden>
      <input id="stv-dm-in" type="text" maxLength="300" placeholder="Send message…" autoComplete="off" />
      <button type="button" id="stv-dm-send" className="stv-dm-send" aria-label="Send" hidden><svg className="ic"><use href="#i-up"/></svg></button>
      <button type="button" id="stv-like" className="stv-heart-circle" aria-label="Like"><svg className="ic"><use href="#i-heart"/></svg></button>
      <input id="stv-dm-in" type="text" maxLength="300" placeholder="Send message…" autoComplete="off" />
      <button type="button" id="stv-dm-send" className="stv-dm-send" aria-label="Send" hidden><svg className="ic"><use href="#i-up"/></svg></button>
      <button type="button" id="stv-like" className="stv-heart-circle" aria-label="Like"><svg className="ic"><use href="#i-heart"/></svg></button>
    </div>
  </footer>
  <div id="stv-drawer" className="stv-drawer-backdrop" hidden>
    <div className="stv-drawer-sheet">
      <div className="stv-drawer-handle"></div>
      <div className="stv-drawer-hdr">
        <div className="stv-drawer-metrics">
          <span className="stv-dm-item"><svg className="ic" style={{ color: 'var(--accent-text)' }}><use href="#i-eye"/></svg><strong id="stvd-views-cnt">0 Views</strong></span>
          <span className="stv-dm-item"><svg className="ic" style={{ color: '#c084fc', fill: '#c084fc' }}><use href="#i-heart"/></svg><strong id="stvd-likes-cnt">0 Likes</strong></span>
        </div>
        <button type="button" className="icon" id="stvd-close" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
      </div>
      <div id="stvd-list" className="scroll stvd-list"></div>
    </div>
  </div>
  <div id="stv-drawer" className="stv-drawer-backdrop" hidden>
    <div className="stv-drawer-sheet">
      <div className="stv-drawer-handle"></div>
      <div className="stv-drawer-hdr">
        <div className="stv-drawer-metrics">
          <span className="stv-dm-item"><svg className="ic" style={{ color: 'var(--accent-text)' }}><use href="#i-eye"/></svg><strong id="stvd-views-cnt">0 Views</strong></span>
          <span className="stv-dm-item"><svg className="ic" style={{ color: '#c084fc', fill: '#c084fc' }}><use href="#i-heart"/></svg><strong id="stvd-likes-cnt">0 Likes</strong></span>
        </div>
        <button type="button" className="icon" id="stvd-close" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
      </div>
      <div id="stvd-list" className="scroll stvd-list"></div>
    </div>
  </div>
</dialog>

<dialog id="dlg-poll-create" aria-label="Create Poll">
  <div className="dlg-h">
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1', minWidth: '0' }}>
      <span className="poll-dlg-icon"><svg className="ic" style={{ width: '18px', height: '18px' }}><use href="#i-poll"/></svg></span>
      <h2>Create Poll</h2>
    </div>
    <button className="icon" id="poll-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div className="dlg-b scroll" style={{ maxHeight: '68dvh' }}>
    <div className="poll-sec-lbl">QUESTION</div>
    <input id="poll-q-in" maxLength="140" placeholder="Ask a question…" autoComplete="off" />
    <div className="poll-sec-lbl" id="poll-opts-lbl">OPTIONS (2/4)</div>
    <div id="poll-opts-box" className="poll-opts-box"></div>
    <button type="button" id="poll-add-opt" className="poll-add-opt-btn">+ Add Option</button>
    <div className="dlg-act" style={{ marginTop: '4px' }}>
      <button className="btn" id="poll-no" type="button">Cancel</button>
      <button className="btn primary" id="poll-send-btn" type="button" disabled>Send Poll</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-st-views" aria-label="Status Activity">
  <div className="dlg-h"><h2 id="stvv-title">Status Activity</h2><button className="icon" id="stvv-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="stv-metrics-row" id="stvv-metrics">
    <div className="stv-metric-col"><strong id="stvv-m-views">0</strong><span>👁️ Views</span></div>
    <div style={{ width: '1px', height: '28px', background: 'var(--line)' }}></div>
    <div className="stv-metric-col"><strong id="stvv-m-likes" style={{ color: '#c084fc' }}>0</strong><span>💜 Likes</span></div>
    <div style={{ width: '1px', height: '28px', background: 'var(--line)' }}></div>
    <div className="stv-metric-col"><strong id="stvv-m-cmts" style={{ color: 'var(--accent-text)' }}>0</strong><span>💬 Comments</span></div>
  </div>
<dialog id="dlg-poll-create" aria-label="Create Poll">
  <div className="dlg-h">
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1', minWidth: '0' }}>
      <span className="poll-dlg-icon"><svg className="ic" style={{ width: '18px', height: '18px' }}><use href="#i-poll"/></svg></span>
      <h2>Create Poll</h2>
    </div>
    <button className="icon" id="poll-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div className="dlg-b scroll" style={{ maxHeight: '68dvh' }}>
    <div className="poll-sec-lbl">QUESTION</div>
    <input id="poll-q-in" maxLength="140" placeholder="Ask a question…" autoComplete="off" />
    <div className="poll-sec-lbl" id="poll-opts-lbl">OPTIONS (2/4)</div>
    <div id="poll-opts-box" className="poll-opts-box"></div>
    <button type="button" id="poll-add-opt" className="poll-add-opt-btn">+ Add Option</button>
    <div className="dlg-act" style={{ marginTop: '4px' }}>
      <button className="btn" id="poll-no" type="button">Cancel</button>
      <button className="btn primary" id="poll-send-btn" type="button" disabled>Send Poll</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-st-views" aria-label="Status Activity">
  <div className="dlg-h"><h2 id="stvv-title">Status Activity</h2><button className="icon" id="stvv-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="stv-metrics-row" id="stvv-metrics">
    <div className="stv-metric-col"><strong id="stvv-m-views">0</strong><span>👁️ Views</span></div>
    <div style={{ width: '1px', height: '28px', background: 'var(--line)' }}></div>
    <div className="stv-metric-col"><strong id="stvv-m-likes" style={{ color: '#c084fc' }}>0</strong><span>💜 Likes</span></div>
    <div style={{ width: '1px', height: '28px', background: 'var(--line)' }}></div>
    <div className="stv-metric-col"><strong id="stvv-m-cmts" style={{ color: 'var(--accent-text)' }}>0</strong><span>💬 Comments</span></div>
  </div>
  <div id="stv-v-list" className="scroll"></div>
</dialog>

<dialog id="dlg-install" aria-label="Add to Home screen">
  <div className="dlg-h"><h2>Add to Home screen</h2><button className="icon" id="inst-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="dlg-b">
    <p>Install Cognito on your phone’s Home screen for instant full-screen access and background message notifications:</p>
    <p style={{ color: 'var(--text)', fontWeight: '600' }}>1. Tap the browser menu (⋮) in Chrome.<br />2. Select “Add to Home screen” or “Install app”.<br />3. Keep Notifications enabled in Profile.</p>
    <div className="dlg-act"><button className="btn primary" id="inst-ok" type="button">Got it</button></div>
  </div>
</dialog>

<dialog id="dlg-blocked" aria-label="Blocked users">
  <div className="dlg-h"><h2>Blocked users</h2><button className="icon" id="bl-x" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div id="bl-list" className="scroll" style={{ paddingBottom: '12px', minHeight: '120px' }}></div>
</dialog>

<dialog id="dlg-confirm" aria-label="Confirm">
  <div className="dlg-h"><h2 id="cf-t"></h2></div>
  <div className="dlg-b">
    <p id="cf-p"></p>
    <div className="dlg-act"><button className="btn" id="cf-no" type="button">Cancel</button><button className="btn warn" id="cf-ok" type="button">OK</button></div>
  </div>
</dialog>

<dialog id="dlg-send" aria-label="Send photo">
  <div className="dlg-h">
    <h2>Send Photo</h2>
    <button className="icon" id="snd-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div id="snd-body">
    <div className="snd-img-frame">
      <img id="snd-img" alt="Preview" />
    </div>
  </div>
  <div className="dlg-b snd-composer-wrap">
    <div className="snd-composer-row">
      <input id="snd-cap" placeholder="Add a caption…" maxLength="1000" autoComplete="off" />
      <button className="snd-1x-toggle" id="snd-1x-btn" type="button" title="One-Time View (1×)">1×</button>
      <button className="snd-1x-toggle" id="snd-1x-btn" type="button" title="One-Time View (1×)">1×</button>
      <button className="send" id="snd-go" type="button" aria-label="Send photo"><svg className="ic"><use href="#i-up"/></svg></button>
    </div>
    <button className="btn" id="snd-no" type="button" hidden>Cancel</button>
  </div>
</dialog>

<dialog id="dlg-img" aria-label="Photo">
  <div className="dlg-h"><h2>Photo</h2><a id="iv-save" className="pbtn line" download="photo.jpg" hidden>Save</a><button className="icon" id="iv-x" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div id="iv-body"><img id="iv-img" alt="Photo" /><p id="iv-st" className="status"></p></div>
</dialog>

<dialog id="dlg-del" aria-label="Delete account">
  <div className="dlg-h"><h2>Delete account</h2></div>
  <div className="dlg-b">
    <p>This permanently removes your profile, photo and contacts. Messages you already sent stay in your friends’ chats. This can’t be undone.</p>
    <input id="del-pass" type="password" autoComplete="current-password" placeholder="Your password" />
    <input id="del-type" autoComplete="off" autoCapitalize="characters" spellCheck="false" placeholder="Type DELETE to confirm" />
    <p id="del-err" style={{ color: 'var(--danger)' }} role="alert"></p>
    <div className="dlg-act">
      <button className="btn" id="del-no" type="button">Cancel</button>
      <button className="btn warn" id="del-go" type="button" disabled>Delete account</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-app-update" aria-label="App Update">
  <div className="dlg-h"><h2>Update Available 🚀</h2><button className="icon" id="au-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="dlg-b">
    <div className="au-badge" id="au-ver">Version 2.1.0</div>
    <p id="au-notes" style={{ whiteSpace: 'pre-wrap', color: 'var(--text)', fontSize: '14px', lineHeight: '1.45' }}></p>
    <div id="au-prog-wrap" className="au-prog-wrap" hidden>
      <div className="au-prog-bar"><div className="au-prog-fill" id="au-prog-fill"></div></div>
      <div className="au-prog-lbl" id="au-prog-lbl">Downloading… 0%</div>
    </div>
    <div className="dlg-act">
      <button className="btn" id="au-later" type="button">Later</button>
      <button className="btn primary" id="au-go" type="button">Update Now</button>
    </div>
  </div>
</dialog>

<dialog id="dlg-admin-update" aria-label="Push App Update">
  <div className="dlg-h"><h2>Push App Update (APK)</h2><button className="icon" id="adu-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div className="dlg-b scroll">
    <p>Publish a new APK version to all Android users. Their app will automatically prompt them and install the update in-app.</p>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
      <input id="adu-code" type="number" min="1" placeholder="Build # (e.g. 2)" />
      <input id="adu-name" placeholder="Version (e.g. 2.1.0)" />
    </div>
    <input id="adu-url" type="url" placeholder="Direct HTTPS APK URL (e.g. GitHub Release .apk)" />
    <input id="adu-notes" maxLength="500" placeholder="What’s new in this update? (Release notes)" />
    <label className="toggle" style={{ padding: '6px 4px' }}>
      <span>Force mandatory update<small>Require users to update before chatting</small></span>
      <input type="checkbox" id="adu-force" /><i></i>
    </label>
    <p className="status bad" id="adu-err" role="alert"></p>
    <div className="dlg-act" style={{ justifyContent: 'space-between' }}>
      <button className="btn warn" id="adu-clear" type="button">Clear active</button>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button className="btn" id="adu-no" type="button">Cancel</button>
        <button className="btn primary" id="adu-go" type="button">Publish Update</button>
      </div>
    </div>
  </div>
</dialog>

<dialog id="dlg-call" aria-label="Call">
  <div className="call-stage">
    <video id="call-remote-video" autoPlay playsInline hidden></video>
    <audio id="call-remote-audio" autoPlay playsInline hidden></audio>
    <div className="call-local-pip" id="call-local-pip" hidden>
      <video id="call-local-video" autoPlay playsInline muted></video>
    </div>
    <div className="call-top-info">
      <div className="call-e2e-pill">🔒 End-to-end encrypted</div>
      <div className="call-peer-name" id="call-peer-name">Member</div>
      <div className="call-state-txt" id="call-state-txt">Calling…</div>
    </div>
    <div className="call-center-avatar" id="call-center-av-wrap">
      <div className="call-pulse-ring"></div>
      <div id="call-center-av"></div>
    </div>
    <div className="call-bottom-bar">
      <div className="call-incoming-row" id="call-incoming-bar" hidden>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <button type="button" className="call-big-circle decline" id="call-decline-btn">✕</button>
          <span style={{ fontSize: '13px', fontWeight: '600' }}>Decline</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <button type="button" className="call-big-circle accept" id="call-accept-btn">📞</button>
          <span style={{ fontSize: '13px', fontWeight: '600' }}>Accept</span>
        </div>
      </div>
      <div className="call-controls-pill" id="call-active-bar" hidden>
        <button type="button" className="call-ctrl-btn" id="call-mic-btn"><span className="call-ctrl-circle">🎙️</span><span id="call-mic-lbl">Mic</span></button>
        <button type="button" className="call-ctrl-btn on" id="call-spk-btn"><span className="call-ctrl-circle">🔊</span><span>Speaker</span></button>
        <button type="button" className="call-ctrl-btn" id="call-cam-btn" hidden><span className="call-ctrl-circle">📹</span><span>Video</span></button>
        <button type="button" className="call-ctrl-btn" id="call-flip-btn" hidden><span className="call-ctrl-circle">🔄</span><span>Flip</span></button>
        <button type="button" className="call-ctrl-btn end" id="call-end-btn"><span className="call-ctrl-circle">✕</span><span>End</span></button>
      </div>
    </div>
  </div>
</dialog>

<dialog id="dlg-namedrop" aria-label="Connect">
  <div className="namedrop-box" id="namedrop-box">
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', zIndex: 6 }}>
      <strong style={{ fontSize: '18px', fontWeight: '800' }}>Nearby Share</strong>
      <button className="icon" id="nd-close" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
    </div>
    <div className="connect-orbit-stage" id="connect-orbit-stage">
      <div className="airdrop-rings-wrap">
        <div className="ring"></div>
        <div className="ring"></div>
        <div className="ring"></div>
        <div className="ring"></div>
      </div>
      <div id="connect-orbit-nodes"></div>
      <div className="connect-center-me" id="connect-center-me" title="Tap to scan nearby">
        <div className="connect-center-ring" id="nd-av"></div>
        <div id="nd-un" style={{ fontSize: '12.5px', fontWeight: '800', color: 'var(--text)' }}></div>
      </div>
    </div>
    <div className="connect-extra-strip" id="connect-extra-strip" hidden></div>
    <p id="nd-status" style={{ fontSize: '12.5px', color: 'var(--muted)', fontWeight: '600', zIndex: 6 }}>Looking for nearby people…</p>
    <button type="button" className="btn primary" id="nd-pair-btn" style={{ width: '100%', height: '44px', fontSize: '13.5px', zIndex: 6 }}>Scan Nearby</button>
  </div>
</dialog>

<dialog id="dlg-forward" aria-label="Forward message">
  <div className="dlg-h"><h2>Forward to…</h2><button className="icon" id="fwd-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button></div>
  <div id="fwd-list" className="scroll" style={{ maxHeight: '340px', padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}></div>
</dialog>

<div id="tg-push-banner" role="alert" aria-live="assertive">
  <span id="tgp-av"></span>
  <div style={{ flex: '1', minWidth: '0' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
      <div id="tgp-title" style={{ fontWeight: '600', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}></div>
      <span style={{ fontSize: '11.5px', color: 'var(--faint)', flex: 'none' }}>now</span>
    </div>
    <div id="tgp-body" style={{ color: 'var(--muted)', fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '1px' }}></div>
  </div>
</div>
<div id="picker-backdrop" hidden></div>
<div id="picker" role="menu" hidden></div>
<div id="toast" role="status" aria-live="polite"></div>
    </div>
  );
}
