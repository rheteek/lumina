import React, { useEffect } from 'react';
import './firebaseConfig.js';

const LOGO_DATA_URI = "/logo.png?v=2.6";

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
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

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
const APP_NAME = 'Cognito';                      // the app's name — change it here (and in <title>)
const APP_VERSION_CODE = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionCode === 'function')
  ? (Number(window.CognitoAndroid.getVersionCode()) || 7)
  : 7;
const APP_VERSION_NAME = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionName === 'function')
  ? (String(window.CognitoAndroid.getVersionName() || '2.6.0'))
  : '2.6.0';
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
  statuses: new Map(),   // uid → { uid, ts, type: 'text'|'image', text?, bg?, img? }
  statusMeta: new Map(), // uid → { views: { viewerUid: ts }, likes: { viewerUid: true }, comments: [] }
  seenSt: new Set(),     // 'uid|ts' of viewed statuses
  posts: new Map(),      // postId → { id, uid, ts, text, img, iw, ih }
  postLikes: new Map(),  // postId → { uid: true }
  postComments: new Map(), // postId → [{ id, uid, text, ts }]
  peerSocial: new Map(), // uid → { followers: Set, following: Set, followersCount: number, followingCount: number }
  chatQ: '',             // search query inside Messages tab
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
  tab: 'home',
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

const PANELS = ['welcome', 'login', 'register', 'gate'];
const AUTH_HEAD = {
  welcome:  ['Cognito', 'A space for thoughts,<br>people and ideas.'],
  login:    ['Welcome Back <span class="wave">👋</span>', 'Login to your Cognito account'],
  register: ['Create Account', 'Join Cognito and be part of the community'],
  gate:     ['Almost there', 'Complete your profile'],
};
function showPanel(name) {
  if (name === 'login' && store.get('cognito.welcomed') !== '1') name = 'welcome';
  PANELS.forEach(p => { const e = $('#' + p); if (e) e.hidden = p !== name; });
  const tabs = $('#auth-tabs');
  if (tabs) {
    $('#tab-login').classList.toggle('on', name === 'login');
    $('#tab-register').classList.toggle('on', name === 'register');
  }
  const hd = AUTH_HEAD[name] || AUTH_HEAD.login;
  if ($('#auth-h1')) $('#auth-h1').innerHTML = hd[0];
  if ($('#auth-sub')) $('#auth-sub').innerHTML = hd[1];
  $('#auth').dataset.panel = name;
  $('#auth').hidden = false; $('#app').hidden = true; $('#boot').hidden = true;
}
$('#wl-start').addEventListener('click', () => { store.set('cognito.welcomed', '1'); setMsg('#r-err', ''); showPanel('register'); });
$('#wl-create').addEventListener('click', () => { store.set('cognito.welcomed', '1'); setMsg('#r-err', ''); showPanel('register'); });
$('#wl-login').addEventListener('click', () => { store.set('cognito.welcomed', '1'); authMsg(''); showPanel('login'); });
$('#soc-google').addEventListener('click', () => toast('Google sign-in is coming soon'));
$('#soc-apple').addEventListener('click', () => toast('Apple sign-in is coming soon'));
$('#soc-email').addEventListener('click', () => { const e = $('#email'); if (e) e.focus(); });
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
  try {
    const cred = await auth.signInWithEmailAndPassword(email, pass);
    if (cred && cred.user) await routeAuth(cred.user);
  }
  catch (err) { authMsg(errText(err)); }
  finally { btn.disabled = false; btn.textContent = 'Sign In'; }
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
  const conn = db.ref('.info/connected');
  const onConn = s => { if (s.val() === true) goOnline(); };
  conn.on('value', onConn); offs.push(() => conn.off('value', onConn));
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
    if ($('#dlg-st-view').open && stViewUid === uid) {
      if (!S.statuses.has(uid)) closeStatusView();
      else renderStatusSlide(uid);
    }
    if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === uid) renderStatusCommentsModal(uid);
    if (S.me && uid === S.me.uid) paintProfile();
    if (S.cur && S.cur.uid === uid) paintHeader();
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
    if ($('#dlg-st-views').open && stViewUid === uid) renderStatusViewers(uid);
    if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid === uid) renderStatusCommentsModal(uid);
    if (activeProfileUid === uid) renderUserProfileScreen(uid);
  };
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
  const u = s.val() || {}; u.uid = s.key; u.bio = typeof u.bio === 'string' ? u.bio : '';
  S.users.set(s.key, u);
  saveUsersToPhoneMemory();
  if (S.photos.has(s.key)) syncPhoto(u);          // already showing it → pick up changes
  refreshAvatars(s.key);
  if ($('#dlg-bg').open) refreshAdmin();
  if (activeProfileUid === s.key) renderUserProfileScreen(s.key);
  if ($('#dlg-st-views').open && stViewUid) renderStatusViewers(stViewUid);
  if ($('#dlg-st-comments') && $('#dlg-st-comments').open && commentSheetStatusUid) renderStatusCommentsModal(commentSheetStatusUid);
  if (S.cur && S.cur.uid === s.key) paintHeader();
  if (S.me && S.me.uid === s.key) paintProfile();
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
    } else {
      S.groups.delete(gid);
      if ($('#dlg-grp-info').open && curInfoGid === gid) $('#dlg-grp-info').close();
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
  $('#auth').hidden = true; $('#app').hidden = false;
  S.ready = false; S.kicked = false;

  // Req 3: Immediately hydrate users & chat index from Phone/LocalStorage Memory so UI renders with 0ms wait
  restoreIndexAndUsersFromPhoneMemory(S.me.uid);

  // Registry entry (name only — photos live in their own node; Req 7: remove any legacy bio)
  db.ref('users/' + S.me.uid + '/name').set(S.me.name).catch(onDenied);
  db.ref('users/' + S.me.uid + '/email').remove().catch(() => {});      // contact details are no longer public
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
    const v = s.val() || {}, prev = S.index.get(s.key);
    S.index.set(s.key, v);
    saveChatIndexToPhoneMemory();
    prefetchChatMessagesToPhoneMemory(s.key);
    if (v.last === 'Call connected' && v.from && v.from !== S.me.uid) {
      if (window.__cognitoOnRemoteCallConnected) window.__cognitoOnRemoteCallConnected(s.key);
    }
    const isNewIncoming = v.from && v.from !== S.me.uid && (!prev || v.ts !== prev.ts || (v.unread || 0) > (prev.unread || 0) || v.last !== prev.last);
    if (S.ready && isNewIncoming) incoming(s.key, v);
    if (activeProfileUid === s.key) renderUserProfileScreen(s.key);
    paintTitle(); schedule();
    if (S.ready) scheduleHousekeeping();
  };
  listen(chats, 'child_added', onIdx);
  listen(chats, 'child_changed', onIdx);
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
    if (typeof syncMySocialCounts === 'function') syncMySocialCounts();
    paintProfile(); paintReqs(); refreshActions(); paintComposer(); schedule();
  };
  listen(contacts, 'child_added', onContact);
  listen(contacts, 'child_removed', s => { S.contacts.delete(s.key); unwatchPresence(s.key); unwatchStatus(s.key); if (typeof syncMySocialCounts === 'function') syncMySocialCounts(); paintProfile(); refreshActions(); paintComposer(); schedule(); });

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
      S.users.set(peerUid, { uid: peerUid, name: v.name || v.username || 'Member', username: v.username || '', bio: v.bio || '' });
    }
    if (v.followers || v.following || typeof v.followersCount === 'number') {
      S.peerSocial.set(peerUid, {
        followers: new Set(Array.isArray(v.followers) ? v.followers : []),
        following: new Set(Array.isArray(v.following) ? v.following : []),
        followersCount: typeof v.followersCount === 'number' ? v.followersCount : (Array.isArray(v.followers) ? v.followers.length : 0),
        followingCount: typeof v.followingCount === 'number' ? v.followingCount : (Array.isArray(v.following) ? v.following.length : 0)
      });
      if (activeFeedProfileUid === peerUid && typeof renderFeedProfileScreen === 'function') renderFeedProfileScreen(peerUid);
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

  $('#b-me').replaceChildren(avw(S.me.uid, 30));
  if (typeof startPostsFeed === 'function') startPostsFeed();
  if (typeof syncMySocialCounts === 'function') setTimeout(syncMySocialCounts, 900);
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
  S.blocked.clear(); S.disabled.clear(); S.seen = 'contacts'; S.photoMode = 'everyone'; S.namePass = false; S.passes.clear(); S.tab = 'home'; S.q = ''; S.chatQ = ''; S.posts.clear(); S.postLikes.clear(); S.postComments.clear(); S.peerSocial.clear(); S.fq = ''; S.found = null; clearTimeout(lookupT);
  clearTimeout(hkT); purged.clear();
  localStatusComments.clear(); chatMessagesCache.clear(); prefetchedChats.clear();
  closeUserProfileScreen();
  closeGroupProfileScreen();
  rowEls.clear(); $('#list').textContent = ''; $('#results').textContent = ''; $('#q').value = ''; $('#fr-q').value = ''; stripSig = ''; $('#strip').textContent = '';
  showTab('chats');
  $('#app').hidden = true; $('#auth').hidden = false;
  $('#pass').value = ''; authMsg('');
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
let activeFeedProfileUid = null;
let settingsPageOpen = false;
let notificationsPageOpen = false;
let homeFeedTab = 'foryou'; // 'foryou' | 'following'
let exploreChip = 'foryou'; // 'foryou' | 'trending' | 'tech' | 'finance'
let messagesChip = 'all';   // 'all' | 'unread' | 'groups'
let notifChip = 'all';      // 'all' | 'likes' | 'comments' | 'mentions'
const savedPostIds = new Set();

function closeNotificationsScreen() {
  notificationsPageOpen = false;
  const screen = $('#v-notifications');
  if (screen) screen.hidden = true;
}
function openNotificationsScreen() {
  if (!S.me) return;
  notificationsPageOpen = true;
  if (typeof renderNotificationsScreen === 'function') renderNotificationsScreen();
  const screen = $('#v-notifications');
  if (screen) screen.hidden = false;
}
function closeFeedProfileScreen() {
  activeFeedProfileUid = null;
  const screen = $('#v-feed-profile');
  if (screen) screen.hidden = true;
}
function closeSettingsScreen() {
  settingsPageOpen = false;
  const screen = $('#v-settings');
  if (screen) screen.hidden = true;
}
function openSettingsScreen() {
  if (!S.me) return;
  settingsPageOpen = true;
  paintProfile();
  const screen = $('#v-settings');
  if (screen) screen.hidden = false;
}
function nav(hash) { history.pushState({ n: 1 }, '', hash); route(); }
function back()    {
  if (notificationsPageOpen) { closeNotificationsScreen(); return; }
  if (settingsPageOpen) { closeSettingsScreen(); return; }
  if (activeFeedProfileUid) { closeFeedProfileScreen(); return; }
  if (activeProfileUid) { closeUserProfileScreen(); return; }
  if (activeGroupProfileGid) { closeGroupProfileScreen(); return; }
  if (history.state && history.state.n) history.back();
  else { history.replaceState(null, '', '#/'); route(); }
}
function showTab(t) {
  if (t === 'create') {
    if (typeof openPostCreateModal === 'function') openPostCreateModal();
    return;
  }
  S.tab = t;
  // 5-icon bottom bar order from 28029.png: 0=home, 1=search(Explore), 2=create(+), 3=chats(Messages), 4=me(Profile)
  const idx = t === 'home' ? 0 : (t === 'search' ? 1 : (t === 'chats' ? 3 : (t === 'me' ? 4 : 0)));
  $('#nav').style.setProperty('--tab-idx', String(idx));
  if ($('#v-home')) $('#v-home').hidden = t !== 'home';
  $('#v-list').hidden = t !== 'chats';
  if ($('#v-search')) $('#v-search').hidden = t !== 'search';
  if ($('#v-people')) $('#v-people').hidden = t !== 'people';
  $('#v-profile').hidden = t !== 'me';
  $$('#nav .tab').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  if (t === 'search' && typeof renderExploreGrid === 'function') renderExploreGrid();
}
function route() {
  if (!S.me) return;
  closePicker();
  closeSettingsScreen();
  closeFeedProfileScreen();
  closeUserProfileScreen();
  closeGroupProfileScreen();
  const h = location.hash.replace(/^#\/?/, ''), app = $('#app'), m = h.match(/^u\/(.+)$/);
  if (m) { app.dataset.view = 'chat'; openChat(decodeURIComponent(m[1])); return; }
  app.dataset.view = 'list';
  if (h === 'me')     { nameDirty = false; bioDirty = false; showTab('me'); paintProfile(); if (typeof renderMyPosts === 'function') renderMyPosts(); return; }
  if (h === 'people') { showTab('people'); paintPeople(); return; }
  if (h === 'search') { showTab('search'); renderResults(); return; }
  if (h === 'chats')  { showTab('chats'); renderList(); if (mobile()) closeChat(); return; }
  showTab('home');
  renderStrip();
  if (typeof renderHomeFeed === 'function') renderHomeFeed();
  if (mobile()) closeChat();
}
window.addEventListener('popstate', route);
window.addEventListener('hashchange', route);
$$('#nav .tab').forEach(b => b.addEventListener('click', () => {
  triggerSingleTouchHaptic(8);
  if (b.dataset.t === 'create') {
    if (typeof openPostCreateModal === 'function') openPostCreateModal();
    return;
  }
  closeNotificationsScreen();
  closeSettingsScreen();
  closeFeedProfileScreen();
  closeUserProfileScreen();
  closeGroupProfileScreen();
  nav(b.dataset.t === 'home' ? '#/' : '#/' + b.dataset.t);
}));

/* ═══ Chat list & iOS 26 3-Bar Filter Dropdown (Req 4) ═════════════════ */
const rowEls = new Map();
let listRaf = 0, stripSig = '';
function schedule() {
  if (!listRaf) listRaf = raf(() => {
    listRaf = 0;
    renderList();
    renderStrip();
    if (S.tab === 'home' && typeof renderHomeFeed === 'function') renderHomeFeed();
    if (S.tab === 'me' && typeof renderMyPosts === 'function') renderMyPosts();
    if (S.tab === 'search') renderResults();
    if (S.tab === 'people') paintPeople();
    if (activeFeedProfileUid && typeof renderFeedProfileScreen === 'function') renderFeedProfileScreen(activeFeedProfileUid);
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
  const unread = (isViewing(r.uid) || stale) ? 0 : (r.unread || 0);
  const rn = el.querySelector('.rname');
  paintName(rn, r.uid);
  if (grp && !rn.querySelector('.grp-tag')) {
    const gt = document.createElement('span'); gt.className = 'grp-tag'; gt.textContent = 'GROUP';
    rn.appendChild(gt);
  }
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
  pv.classList.toggle('faint', none);
  const b = el.querySelector('.badge');
  b.hidden = !unread; b.textContent = unread > 99 ? '99+' : unread;
  el.classList.toggle('sel', !!(S.cur && S.cur.uid === r.uid));
  el.classList.toggle('pinned-row', pinned);
}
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
  const list = $('#list');
  if (!list) return;
  const cq = (S.chatQ || '').trim().replace(/^@/, '').toLowerCase();
  const matchChat = uid => {
    if (!cq) return true;
    const u = S.users.get(uid) || {};
    const idx = S.index.get(uid) || {};
    const hay = (nameOf(uid) + ' ' + (u.username || '') + ' ' + (idx.last || '')).toLowerCase();
    return hay.includes(cq);
  };
  const rows = [...S.index.entries()]
    .map(([uid, v]) => ({ uid, ...v }))
    .filter(r => {
      if (!matchChat(r.uid)) return false;
      if (messagesChip === 'unread') {
        const cid = chatId(S.me.uid, r.uid);
        return (r.unread || 0) > 0 && !isViewing(r.uid) && !expired(r.ts, cid);
      }
      if (messagesChip === 'groups') {
        return isGroup(r.uid);
      }
      return true;
    })
    .sort((a, b) => {
      const pa = a.pinned ? (typeof a.pinned === 'number' ? a.pinned : 1) : 0;
      const pb = b.pinned ? (typeof b.pinned === 'number' ? b.pinned : 1) : 0;
      if ((pa > 0) !== (pb > 0)) return pb > 0 ? 1 : -1;
      if (pa && pb && pa !== pb) return pb - pa;
      return (b.ts || 0) - (a.ts || 0);
    });

  // Also include followed contacts matching search query who don't have an active chat row yet
  if (cq) {
    const existingUids = new Set(rows.map(r => r.uid));
    S.contacts.forEach((_, uid) => {
      if (!existingUids.has(uid) && !S.blocked.has(uid) && !S.disabled.has(uid) && matchChat(uid)) {
        rows.push({ uid, last: 'Tap to start chatting', ts: 0, unread: 0 });
      }
    });
  }

  const keep = new Set();
  rows.forEach((r, i) => {
    let el = rowEls.get(r.uid);
    if (!el) { el = mkRow(r.uid); rowEls.set(r.uid, el); }
    fillRow(el, r); keep.add(r.uid);
    if (list.children[i] !== el) list.insertBefore(el, list.children[i] || null);
  });
  rowEls.forEach((el, uid) => { if (!keep.has(uid)) { el.remove(); rowEls.delete(uid); } });

  const empty = $('#list-empty');
  if (empty) {
    empty.hidden = rows.length > 0;
    if (!rows.length) {
      if (cq) empty.innerHTML = '<strong>No matching chats</strong>No conversations or followers match “' + cq.replace(/[<>&]/g, '') + '”.';
      else empty.innerHTML = '<strong>No conversations yet</strong>' + (S.contacts.size ? 'Search above or open the People tab to message someone you follow.' : 'Open the Search tab below to find and follow people.');
    }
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
function renderResults() {
  const box = $('#results');
  if (!box) return;
  const q = S.q.trim().replace(/^@/, '').toLowerCase();
  box.textContent = '';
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
    chats.forEach(uid => { const el = mkRow(uid); el.dataset.kind = 'chat'; fillRow(el, { uid, ...S.index.get(uid) }); box.appendChild(el); });
  }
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
const STATUS_VIEW_MS = 15000;
const ST_BGS = [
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
    .filter(u => {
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

function renderStrip() {
  const strip = $('#strip');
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
  if (sig === stripSig) return;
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
    $$('.bg-sw', stcBgsEl).forEach((x, i) => x.classList.toggle('on', i === stcBg));
  });
  stcBgsEl.appendChild(b);
});
function syncStcBtn() {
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
$('#stc-go').addEventListener('click', async () => {
  if (!S.me) return;
  const btn = $('#stc-go'); btn.disabled = true;
  const uid = S.me.uid;
  const payload = stcImg
    ? { uid, ts: TS, type: 'image', img: stcImg }
    : { uid, ts: TS, type: 'text', text: $('#stc-in').value.trim().slice(0, 60), bg: String(stcBg) };
  try {
    await db.ref('statusMeta/' + uid).remove().catch(() => {});
    await db.ref('statuses/' + uid).set(payload);
    localStatusComments.delete(uid);
    $('#dlg-st-create').close();
    toast(stcImg ? 'Photo status posted! 📸' : 'Note posted — hovering above your name! ✨');
  } catch (e) {
    onDenied(e);
    toast('Couldn’t post your status.', true);
    btn.disabled = false;
  }
});

/* ── Instagram-Style 15-Second Status Viewer (with Comments, Viewers & Likes Page) ── */
let stQueue = [], stIdx = 0, stViewUid = null, stRaf = 0, stElapsed = 0, stLastTick = 0, stPaused = false;
function stopStTimer() { cancelAnimationFrame(stRaf); stRaf = 0; }
function stepStTimer(now) {
  if (!$('#dlg-st-view').open) return;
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
}
function paintStatusFooter(uid) {
  if (!S.me) return;
  const mine = uid === S.me.uid;
  const meta = S.statusMeta.get(uid) || { views: {}, likes: {}, comments: [] };
  const viewsObj = meta.views || {}, likesObj = meta.likes || {}, comments = meta.comments || [];
  const vUids = new Set([...Object.keys(viewsObj), ...Object.keys(likesObj)]);
  vUids.delete(uid);
  const vCount = vUids.size;
  const lCount = Object.keys(likesObj).filter(k => k !== uid && likesObj[k]).length;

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
    const liked = !!likesObj[S.me.uid];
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

  if (!allUids.length) {
    const d = document.createElement('div'); d.className = 'empty';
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
    body.append(n, s);
    const openDmBtn = document.createElement('button');
    openDmBtn.type = 'button';
    openDmBtn.className = 'pbtn';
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
  $('#stv-time').textContent = seenText(st.ts);
  $('#stv-acts').hidden = uid !== S.me.uid;
  renderStatusCommentsPreview(uid);
  paintStatusFooter(uid);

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
  } else {
    const bgIdx = Math.min(ST_BGS.length - 1, Math.max(0, parseInt(st.bg || '0', 10) || 0));
    if (photoFrame) photoFrame.hidden = true;
    imgEl.hidden = true; imgEl.removeAttribute('src');
    if (noteCard) {
      noteCard.hidden = false;
      noteCard.style.background = ST_BGS[bgIdx];
    }
    if (noteAv) noteAv.replaceChildren(avw(uid, 64));
    txtEl.textContent = '“' + (st.text || '') + '”';
    txtEl.hidden = false;
    const uObj = S.users.get(uid) || {};
    if (noteUn) noteUn.textContent = '@' + (uObj.username || 'cognito');
  }
  paintStatusFooter(uid);

  // Start 15-second timer
  stopStTimer();
  stElapsed = 0; stPaused = false; stLastTick = performance.now();
  stRaf = raf(stepStTimer);
}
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
    stIdx = Math.max(0, stQueue.indexOf(uid));
  }
  if (!$('#dlg-st-view').open) $('#dlg-st-view').showModal();
  renderStatusSlide(stQueue[stIdx]);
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
    closeStatusView();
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
const stvDmIn = $('#stv-dm-in'), stvDmSend = $('#stv-dm-send');
if (stvDmIn && stvDmSend) {
  stvDmIn.addEventListener('focus', () => { stPaused = true; });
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
    stvDmSend.disabled = false;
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

$('#list').addEventListener('click', e => {
  if (Date.now() - rowLpAt < 700) return;
  const r = e.target.closest('.row');
  if (r) nav('#/u/' + encodeURIComponent(r.dataset.uid));
});
$('#q').addEventListener('input', e => {
  S.q = e.target.value;
  if ($('#q-clear')) $('#q-clear').hidden = !S.q.length;
  lookupUser(); renderResults();
});
if ($('#q-clear')) {
  $('#q-clear').addEventListener('click', () => {
    $('#q').value = ''; S.q = ''; $('#q-clear').hidden = true;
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
  if (r.dataset.kind === 'chat') nav('#/u/' + encodeURIComponent(r.dataset.uid)); else openFeedProfile(r.dataset.uid);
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
  else if (rel === 'contact') {
    out.push(mk('Following', 'line', uId => openFeedProfile(uId)));
  }
  else if (rel === 'incoming') { out.push(mk('Accept', '', acceptReq)); out.push(mk('Decline', 'line', declineReq)); }
  else if (rel.startsWith('sent')) {
    out.push(mk('Requested', 'ghost', null));
    if (big && rel === 'sent:pending') out.push(mk('Cancel', 'line', cancelRequest));
  } else out.push(mk('Follow', '', sendRequest));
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
    toast('Follow request sent to ' + firstName(nameOf(uid)) + '!');
  } catch {
    db.ref('nfcTap/' + me).update({
      uid: me,
      username: myU.username || '',
      name: S.me.name || myU.name || '',
      targetUid: uid,
      ts: TS
    }).catch(() => {});
    S.sent.set(uid, 'pending');
    toast('Follow request sent to ' + firstName(nameOf(uid)) + '!');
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
  S.accepting.add(uid);
  S.incoming.delete(uid); S.sent.set(uid, null); S.contacts.set(uid, nowMs());
  up['contacts/' + me + '/' + uid] = TS; up['contacts/' + uid + '/' + me] = TS; up['requests/' + me + '/' + uid] = null;
  try {
    await db.ref().update(up);
    db.ref('requests/' + uid + '/' + me).remove().catch(() => {});
  }
  catch (e) { S.accepting.delete(uid); onDenied(e); toast('Couldn’t accept the request.', true); }
  paintReqs(); paintPeople(); refreshActions(uid);
}
async function declineReq(uid) {
  S.incoming.delete(uid);
  try { await db.ref('requests/' + S.me.uid + '/' + uid).remove(); }
  catch (e) { onDenied(e); toast('Couldn’t decline the request.', true); }
  paintReqs(); paintPeople(); refreshActions(uid);
}

async function removeFriend(uid) {
  if (!(await ask('Unfollow ' + nameOf(uid) + '?', 'You won’t be able to message each other or view their followers list until you follow each other again.', 'Unfollow'))) { refreshActions(uid); return; }
  const me = S.me.uid, up = {};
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
if ($('#people-grp-btn')) $('#people-grp-btn').addEventListener('click', openGroupCreate);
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
function openGroupInfo(gid) {
  if (!isGroup(gid) || !S.me) return;
  giNameDirty = false; giBioDirty = false;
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
      connBox.appendChild(mkBtn('Unfollow', 'warnline', removeFriend));
    } else if (rel === 'incoming') {
      connBox.appendChild(mkBtn('Accept Follow', '', acceptReq));
      connBox.appendChild(mkBtn('Decline', 'line', declineReq));
    } else if (rel.startsWith('sent')) {
      connBox.appendChild(mkBtn('Requested', 'ghost', null));
      if (rel === 'sent:pending') connBox.appendChild(mkBtn('Cancel Request', 'line', cancelRequest));
    } else {
      connBox.appendChild(mkBtn('Follow', '', sendRequest));
    }
    const postCnt = [...S.posts.values()].filter(p => p.uid === uid).length;
    const fpSub = $('#up-feed-profile-sub');
    if (fpSub) fpSub.textContent = (postCnt ? postCnt + (postCnt === 1 ? ' post' : ' posts') + ' · ' : '') + 'View posts, bio, followers & following';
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
  });

  const fl = $('#fr-list'); fl.textContent = '';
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
    fl.appendChild(personRow(u, sub));
  });
  paintBadges();
}
$('#fr-q').addEventListener('input', e => { S.fq = e.target.value; paintPeople(); });
$('#v-people').addEventListener('click', e => {
  if (e.target.closest('.pact')) return;
  const r = e.target.closest('.row'); if (r) openFeedProfile(r.dataset.uid);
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
    notifyRaw(nameOf(uid), 'Requested to follow you', 'cognito-r-' + uid, null);
  } else {
    showInAppBanner(uid, nameOf(uid), 'Requested to follow you 👋');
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
      locBox.appendChild(line3);
    }
  } else {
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

  const on = (ref, evt, fn) => { ref.on(evt, fn, onDenied); c.offs.push(() => ref.off(evt, fn)); };

  const q = db.ref(base + '/messages').orderByChild('timestamp').limitToLast(PAGE);
  on(q, 'child_added', s => {
    if (s.key && (s.key.startsWith('cs_') || s.key.startsWith('csv_'))) return;
    const m = s.val(); if (!m || c.keys.has(s.key)) return;
    c.keys.add(s.key); m.key = s.key;
    if (typeof m.timestamp !== 'number') m.timestamp = Date.now();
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
    }
    if (m.edited && (m.text !== old.text || !old.edited)) {
      old.text = m.text; old.edited = true;
      rerender(); saveChatMessagesToPhoneMemory(c.cid, c.msgs); return;
    }
    if (old.timestamp === m.timestamp) return;    // server confirmed its timestamp
    old.timestamp = m.timestamp;
    const row = c.els.get(s.key);
    if (row) { row.dataset.ts = m.timestamp; row.querySelector('time').textContent = fmtTime(m.timestamp); tickState(row); }
    saveChatMessagesToPhoneMemory(c.cid, c.msgs);
  });
  on(q, 'child_removed', s => {
    if (!c.keys.has(s.key)) return;
    c.keys.delete(s.key);
    c.msgs = c.msgs.filter(x => x.key !== s.key);
    imgCache.delete(c.base + '/' + s.key);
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
    toBottom();
    msgsEl.style.opacity = '1';
    raf(() => { if (S.cur === c) toBottom(); });
    markRead();
    purgeChat(c.base); scheduleHousekeeping();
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
  syncTypingRow();
  const cAv = $('#c-av');
  // Stationary Name Tag Pill — ONLY the name is shown (nothing below the name!)
  if (el) { el.textContent = ''; el.hidden = true; }
  if (isGroup(c.uid)) {
    if (cAv) cAv.classList.remove('online-glow', 'indm-glow');
    if (whoEl) whoEl.classList.remove('online-pill', 'indm-pill');
    if (activeGroupProfileGid === c.uid) renderGroupProfileScreen(c.uid);
    return;
  }
  const p = S.presence.get(c.uid) || S.presencePub.get(c.uid) || {};
  const inDm = !!(c.partnerInChat || c.typing);
  const online = !!(isEffectiveOnline(c.uid, p) || inDm);
  if (cAv) {
    cAv.classList.toggle('online-glow', online);
    cAv.classList.remove('indm-glow');
  }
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
  syncTypingRow();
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
  }
  const meta = document.createElement('span'); meta.className = 'meta';
  if (row.dataset.poll === '1') meta.hidden = true;
  if (m.edited && !m.del) { const ed = document.createElement('em'); ed.className = 'ed-tag'; ed.textContent = 'edited'; meta.appendChild(ed); }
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
function paintReacts(key) {
  const c = S.cur; if (!c) return;
  const row = c.els.get(key); if (!row) return;
  if (row.classList.contains('gone')) { row.querySelector('.reacts').hidden = true; return; }
  if (row.dataset.poll === '1') syncPollCardVotes(row, key);
  const box = row.querySelector('.reacts'), counts = {};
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
sendBtn.addEventListener('pointerdown', e => e.preventDefault());       // keep keyboard open
sendBtn.addEventListener('click', () => send());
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
    notifyPeer(auth, { type: 'message', chat: c.cid, key });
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
  const ck = c.base + '/' + key, img = $('#iv-img'), st = $('#iv-st'), save = $('#iv-save');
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
  } catch (e) { onDenied(e); if (img.dataset.k === ck) st.textContent = 'Couldn’t load the full photo.'; }
}
$('#iv-x').addEventListener('click', () => $('#dlg-img').close());
$('#dlg-img').addEventListener('click', e => { if (e.target.id === 'dlg-img') $('#dlg-img').close(); });
$('#dlg-img').addEventListener('close', () => { const i = $('#iv-img'); i.removeAttribute('src'); i.dataset.k = ''; });

/* ── reactions + copy (long-press on touch, right-click on desktop) ── */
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
    const isPinned = c.pinnedMsg && c.pinnedMsg.key === key;
    acts.appendChild(mkAct(isPinned ? 'Unpin' : 'Pin', '#i-pin', false, () => {
      closePicker();
      if (isPinned) db.ref(c.base + '/pinned').remove().catch(onDenied);
      else db.ref(c.base + '/pinned').set({ key, uid: msgObj.uid, by: S.me.uid, ts: TS, text: formatMessagePreview(msgObj.text, !!msgObj.th).slice(0, 200) }).catch(onDenied);
    }));
  }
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

let hapticsSwitchLbl = null;
function triggerSingleTouchHaptic(ms) {
  try {
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms);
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
      if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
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
  } else if (pill && !b.classList.contains('heart-sync-active')) {
    pill.remove();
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
$('#ttl-note').addEventListener('click', () => {
  if (navigator.vibrate) navigator.vibrate(8);
  toggleChatTtlMode();
});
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
  if (isViewing(uid) && document.hasFocus()) return;
  const title = nameOf(uid);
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
  const slot = $('#pf-av');
  if (slot) {
    const old = slot.querySelector('.avw');
    if (!old) slot.prepend(avw(S.me.uid, 86));
  }
  if ($('#pf-title')) paintName($('#pf-title'), S.me.uid);
  if ($('#pf-admin')) $('#pf-admin').hidden = !S.isAdmin;
  const admHdr = $('#pf-admin-hdr'); if (admHdr) admHdr.hidden = !S.isAdmin;
  if ($('#pf-seen')) $('#pf-seen').value = S.seen;
  if ($('#pf-photo')) $('#pf-photo').value = S.photoMode;
  if ($('#pf-blocked-n')) $('#pf-blocked-n').textContent = S.blocked.size ? (S.blocked.size + ' blocked') : 'None';
  if (!nameDirty && $('#pf-name')) $('#pf-name').value = S.me.name;
  if ($('#pf-email')) $('#pf-email').textContent = S.me.email;
  const rec = S.users.get(S.me.uid) || {};
  if ($('#pf-top-un')) $('#pf-top-un').textContent = rec.username ? ('@' + rec.username) : 'Profile';
  if ($('#pf-hero-un')) {
    $('#pf-hero-un').textContent = rec.username ? ('@' + rec.username) : '';
    $('#pf-hero-un').hidden = !rec.username;
  }
  if ($('#pf-un')) $('#pf-un').textContent = rec.username ? '@' + rec.username : 'Not set';
  if ($('#pf-remove')) $('#pf-remove').hidden = !S.photos.get(S.me.uid);
  // Bio display on My Profile
  const myBio = (rec.bio || '').trim();
  const bioDisp = $('#pf-bio-display');
  if (bioDisp) {
    bioDisp.textContent = myBio || 'Tap Edit Bio to add a bio to your profile…';
    bioDisp.classList.toggle('faint', !myBio);
  }
  // Instagram stats: Posts, Followers, Following
  const myPostCnt = [...S.posts.values()].filter(p => p.uid === S.me.uid).length;
  const myFollowers = typeof getFollowersForUid === 'function' ? getFollowersForUid(S.me.uid) : [...S.contacts.keys()];
  const myFollowing = typeof getFollowingForUid === 'function' ? getFollowingForUid(S.me.uid) : [...S.contacts.keys()];
  if ($('#my-stat-posts')) $('#my-stat-posts').textContent = String(myPostCnt);
  if ($('#my-stat-followers')) $('#my-stat-followers').textContent = String(myFollowers.length);
  if ($('#my-stat-following')) $('#my-stat-following').textContent = String(myFollowing.length);
  if ($('#pf-link-txt')) $('#pf-link-txt').textContent = 'cognito.in/' + (rec.username || 'me');
  const stAvSlot = $('#st-pf-av');
  if (stAvSlot) stAvSlot.replaceChildren(avw(S.me.uid, 52));
  if ($('#st-pf-name')) paintName($('#st-pf-name'), S.me.uid);
  if ($('#st-pf-un')) $('#st-pf-un').textContent = rec.username ? ('@' + rec.username) : '@member';
  if (typeof syncNotifBadge === 'function') syncNotifBadge();
  updateSave();
  if ($('#pf-sound')) $('#pf-sound').checked = !!prefs.sound;
  const upSub = $('#pf-update-sub'), upBtn = $('#pf-update-pill');
  if (upSub) {
    const u = S.appUpdate;
    const hasNew = !!(u && u.versionCode && u.versionCode > APP_VERSION_CODE && u.apkUrl);
    upSub.textContent = hasNew ? ('Update v' + u.versionName + ' available') : ('Version ' + APP_VERSION_NAME + ' · Up to date');
    upSub.style.color = hasNew ? 'var(--accent-text)' : '';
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
  if (!(await ask('Remove profile photo?', 'Your current profile photo will be removed.', 'Remove'))) return;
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
      'turn:openrelay.metered.ca:443?transport=tcp',
      'turns:openrelay.metered.ca:443?transport=tcp'
    ],
    username: 'openrelayproject',
    credential: 'openrelayproject'
  }
];
// Optional: your own TURN (recommended, public relays are unreliable). Set in .env:
// VITE_TURN_URL=turn:your.host:3478  VITE_TURN_USER=...  VITE_TURN_PASS=...
try {
  const _tu = import.meta.env.VITE_TURN_URL;
  if (_tu) WEBRTC_ICE_SERVERS.unshift({
    urls: _tu.split(','),
    username: import.meta.env.VITE_TURN_USER || '',
    credential: import.meta.env.VITE_TURN_PASS || ''
  });
} catch {}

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

// Prefer Opus + tune it for clean speech (FEC, mono, 40kbps, 10ms packets)
function preferOpusSdp(sdp) {
  if (!sdp || typeof sdp !== 'string') return sdp;
  const lines = sdp.split(/\r?\n/);
  let mAudioIdx = -1, opusPt = null, rtpmapIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('m=audio ')) mAudioIdx = i;
    const m = lines[i].match(/^a=rtpmap:(\d+) opus\/48000/i);
    if (m) { opusPt = m[1]; rtpmapIdx = i; }
  }
  if (mAudioIdx === -1 || !opusPt) return sdp;
  const parts = lines[mAudioIdx].split(' ');
  if (parts.length > 3) {
    const pts = parts.slice(3).filter(pt => pt !== opusPt);
    lines[mAudioIdx] = [...parts.slice(0, 3), opusPt, ...pts].join(' ');
  }
  const want = { minptime: '10', useinbandfec: '1', stereo: '0', 'sprop-stereo': '0', maxaveragebitrate: '40000', maxplaybackrate: '48000' };
  const fIdx = lines.findIndex(l => l.startsWith('a=fmtp:' + opusPt + ' '));
  if (fIdx !== -1) {
    const cur = {};
    lines[fIdx].slice(('a=fmtp:' + opusPt + ' ').length).split(';').forEach(kv => {
      const [k, v] = kv.split('='); if (k) cur[k.trim()] = v;
    });
    Object.assign(cur, want);
    lines[fIdx] = 'a=fmtp:' + opusPt + ' ' + Object.entries(cur).map(([k, v]) => v === undefined ? k : k + '=' + v).join(';');
  } else {
    lines.splice(rtpmapIdx + 1, 0, 'a=fmtp:' + opusPt + ' ' + Object.entries(want).map(([k, v]) => k + '=' + v).join(';'));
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

async function acquireLocalMedia(isVideo) {
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const e = new Error('Calls need HTTPS'); e.name = 'InsecureContext'; throw e;
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
      sampleRate: 48000
    },
    video: isVideo ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false
  });
  stream.getAudioTracks().forEach(t => { try { t.contentHint = 'speech'; } catch {} });
  return stream;
}

function callMediaErrorMsg(err, isVideo) {
  const n = err && err.name;
  if (n === 'InsecureContext') return 'Calls only work on an HTTPS page.';
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'Allow microphone' + (isVideo ? ' and camera' : '') + ' in browser settings, then retry.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No microphone' + (isVideo ? '/camera' : '') + ' found.';
  if (n === 'NotReadableError') return 'Microphone/camera is being used by another app.';
  return 'Could not start the call. Check your connection.';
}

function playRemoteMedia() {
  const remAudio = $('#call-remote-audio');
  if (remAudio && remAudio.srcObject) { remAudio.muted = false; remAudio.volume = 1; remAudio.play().catch(() => {}); }
  const remVid = $('#call-remote-video');
  if (remVid && remVid.srcObject) { remVid.muted = true; remVid.play().catch(() => {}); }
}
// If the browser blocked autoplay, the first tap anywhere starts the sound
['click', 'touchend'].forEach(ev => document.addEventListener(ev, () => { if (activeWebCall) playRemoteMedia(); }, { passive: true }));

async function setupWebRtcPeerConnection(cid, callId, isCaller, isVideo, preStream) {
  cleanupWebRtcMedia();
  pendingRemoteIceCandidates = [];

  webLocalStream = preStream || await acquireLocalMedia(isVideo);

  if (isVideo) {
    const localVid = $('#call-local-video');
    if (localVid) {
      localVid.srcObject = webLocalStream;
      localVid.muted = true;
      localVid.play().catch(() => {});
    }
  }

  webPeerConnection = new RTCPeerConnection({ iceServers: WEBRTC_ICE_SERVERS, iceCandidatePoolSize: 4 });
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
    if (remAudio) remAudio.srcObject = webRemoteStream;
    if (isVideo || webRemoteStream.getVideoTracks().length > 0) {
      const remVid = $('#call-remote-video');
      if (remVid) {
        remVid.muted = true; // sound comes from the <audio> element only (avoids double voice/echo)
        remVid.srcObject = webRemoteStream;
        remVid.hidden = false;
      }
      if ($('#call-center-av-wrap')) $('#call-center-av-wrap').hidden = true;
    }
    playRemoteMedia();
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
    } else if (st === 'failed') {
      toast('Call connection failed (network/TURN). Try again.', true);
      endWebCall(false, false);
    } else if (st === 'disconnected') {
      const pc = webPeerConnection;
      setTimeout(() => {
        if (webPeerConnection === pc && pc.connectionState === 'disconnected' && activeWebCall) {
          toast('Call lost connection.', true);
          endWebCall(false, false);
        }
      }, 7000);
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
  playRemoteMedia();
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

  let seenNode = false;
  const onCallVal = async snap => {
    const val = snap.val();
    if (!activeWebCall || activeWebCall.callId !== callId) return;
    if (!val) {
      // Caller attaches this listener before the node is written; only treat
      // "missing" as ended if we had already seen the call exist.
      if (seenNode) endWebCall(true, false);
      return;
    }
    seenNode = true;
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
    const stream = await acquireLocalMedia(isVideo);
    await setupWebRtcPeerConnection(cid, callId, true, isVideo, stream);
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
    notifyPeer(auth, { type: 'call', chat: cid, callId });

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
    toast(callMediaErrorMsg(err, isVideo), true);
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
    const stream = await acquireLocalMedia(c.isVideo);
    const snap = await db.ref('chats/' + cid + '/calls/' + callId).once('value');
    const callData = snap.val() || {};
    if (!callData.offer || !callData.offer.sdp) {
      stream.getTracks().forEach(t => t.stop());
      toast('Call offer expired or ended.', true);
      endWebCall(true, false);
      return;
    }

    await setupWebRtcPeerConnection(cid, callId, false, c.isVideo, stream);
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
    toast(callMediaErrorMsg(err, c.isVideo), true);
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

/* ═══ Instagram Home Feed, Posts, Bio, Peer Feed Profile & Followers/Following List ═══ */
let myPostsViewMode = 'grid';
let fpPostsViewMode = 'grid';
let activeCommentsPostId = null;
let activeSharePostId = null;
let activeDetailPostId = null;
let activeFollowListUid = null;
let activeFollowListTab = 'followers';
let pcSelectedDataUrl = null;
let pcSelectedW = 0;
let pcSelectedH = 0;
const watchedPostMeta = new Map();

function postAge(ts) {
  if (!ts) return '';
  const d = Math.max(0, Math.floor((nowMs() - ts) / 1000));
  if (d < 60) return 'now';
  if (d < 3600) return Math.floor(d / 60) + 'm';
  if (d < 86400) return Math.floor(d / 3600) + 'h';
  if (d < 86400 * 7) return Math.floor(d / 86400) + 'd';
  return new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

function getFollowersForUid(uid) {
  if (!S.me) return [];
  if (uid === S.me.uid) {
    const set = new Set();
    S.contacts.forEach((_, u) => { if (!S.blocked.has(u) && !S.disabled.has(u)) set.add(u); });
    S.incoming.forEach((_, u) => { if (!S.blocked.has(u) && !S.disabled.has(u)) set.add(u); });
    return [...set];
  }
  const soc = S.peerSocial.get(uid);
  const set = new Set(soc && soc.followers ? [...soc.followers] : []);
  if (S.contacts.has(uid) || S.sent.get(uid) === 'pending') set.add(S.me.uid);
  return [...set].filter(u => !S.disabled.has(u));
}

function getFollowingForUid(uid) {
  if (!S.me) return [];
  if (uid === S.me.uid) {
    const set = new Set();
    S.contacts.forEach((_, u) => { if (!S.blocked.has(u) && !S.disabled.has(u)) set.add(u); });
    S.sent.forEach((st, u) => { if (st === 'pending' && !S.blocked.has(u) && !S.disabled.has(u)) set.add(u); });
    return [...set];
  }
  const soc = S.peerSocial.get(uid);
  const set = new Set(soc && soc.following ? [...soc.following] : []);
  if (S.contacts.has(uid) || S.incoming.has(uid)) set.add(S.me.uid);
  return [...set].filter(u => !S.disabled.has(u));
}

function getFollowersCountForUid(uid) {
  const list = getFollowersForUid(uid);
  if (uid === (S.me && S.me.uid)) return list.length;
  const soc = S.peerSocial.get(uid);
  return Math.max(list.length, soc && typeof soc.followersCount === 'number' ? soc.followersCount : 0);
}

function getFollowingCountForUid(uid) {
  const list = getFollowingForUid(uid);
  if (uid === (S.me && S.me.uid)) return list.length;
  const soc = S.peerSocial.get(uid);
  return Math.max(list.length, soc && typeof soc.followingCount === 'number' ? soc.followingCount : 0);
}

function syncMySocialCounts() {
  if (!S.me) return;
  const me = S.me.uid;
  const myU = S.users.get(me) || {};
  const followers = getFollowersForUid(me);
  const following = getFollowingForUid(me);
  db.ref('nfcTap/' + me).update({
    uid: me,
    username: myU.username || '',
    name: S.me.name || myU.name || '',
    bio: myU.bio || '',
    followers,
    following,
    followersCount: followers.length,
    followingCount: following.length
  }).catch(() => {});
}

function fetchPeerSocial(uid) {
  if (!uid || !S.me || uid === S.me.uid) return;
  db.ref('nfcTap/' + uid).once('value').then(s => {
    const v = s.val() || {};
    if (v.followers || v.following || typeof v.followersCount === 'number') {
      S.peerSocial.set(uid, {
        followers: new Set(Array.isArray(v.followers) ? v.followers : []),
        following: new Set(Array.isArray(v.following) ? v.following : []),
        followersCount: typeof v.followersCount === 'number' ? v.followersCount : (Array.isArray(v.followers) ? v.followers.length : 0),
        followingCount: typeof v.followingCount === 'number' ? v.followingCount : (Array.isArray(v.following) ? v.following.length : 0)
      });
      if (activeFeedProfileUid === uid) renderFeedProfileScreen(uid);
    }
  }).catch(() => {});
  db.ref('contacts/' + uid).once('value').then(s => {
    const val = s.val();
    if (val && typeof val === 'object') {
      const uids = Object.keys(val);
      const prev = S.peerSocial.get(uid) || { followers: new Set(), following: new Set(), followersCount: 0, followingCount: 0 };
      uids.forEach(u => { prev.followers.add(u); prev.following.add(u); });
      prev.followersCount = Math.max(prev.followersCount, prev.followers.size);
      prev.followingCount = Math.max(prev.followingCount, prev.following.size);
      S.peerSocial.set(uid, prev);
      if (activeFeedProfileUid === uid) renderFeedProfileScreen(uid);
    }
  }).catch(() => {});
}

function watchPostInteractions(postId) {
  if (!postId || watchedPostMeta.has(postId)) return;
  const lRef = db.ref('postLikes/' + postId);
  const cRef = db.ref('postComments/' + postId);
  const onL = s => {
    const map = {};
    if (s.exists()) s.forEach(ch => { if (ch.val() === true) map[ch.key] = true; });
    S.postLikes.set(postId, map);
    refreshPostUiEverywhere(postId);
  };
  const onC = s => {
    const list = [];
    if (s.exists()) {
      s.forEach(ch => {
        const v = ch.val() || {};
        if (v.uid && v.text) {
          watchUser(v.uid);
          list.push({ id: ch.key, uid: v.uid, text: v.text, ts: v.ts || 0 });
        }
      });
      list.sort((a, b) => a.ts - b.ts);
    }
    S.postComments.set(postId, list);
    refreshPostUiEverywhere(postId);
  };
  lRef.on('value', onL, () => {});
  cRef.on('value', onC, () => {});
  watchedPostMeta.set(postId, () => { lRef.off('value', onL); cRef.off('value', onC); });
}

function startPostsFeed() {
  if (!S.me) return;
  const q = db.ref('posts').orderByChild('ts').limitToLast(60);
  const onP = s => {
    const v = s.val() || {};
    if (!v.uid) return;
    watchUser(v.uid);
    S.posts.set(s.key, {
      id: s.key,
      uid: v.uid,
      ts: v.ts || 0,
      text: v.text || '',
      img: v.img || '',
      iw: v.iw || 0,
      ih: v.ih || 0
    });
    watchPostInteractions(s.key);
    paintProfile();
    schedule();
  };
  listen(q, 'child_added', onP);
  listen(q, 'child_changed', onP);
  listen(q, 'child_removed', s => {
    S.posts.delete(s.key);
    S.postLikes.delete(s.key);
    S.postComments.delete(s.key);
    const off = watchedPostMeta.get(s.key);
    if (off) { off(); watchedPostMeta.delete(s.key); }
    paintProfile();
    schedule();
  });
  offs.push(() => { watchedPostMeta.forEach(fn => fn()); watchedPostMeta.clear(); });
}

function refreshPostUiEverywhere(postId) {
  if (S.tab === 'home') renderHomeFeed();
  if (S.tab === 'me' && myPostsViewMode === 'feed') renderMyPosts();
  if (activeFeedProfileUid && fpPostsViewMode === 'feed') renderFeedProfileScreen(activeFeedProfileUid);
  if ($('#dlg-post-comments') && $('#dlg-post-comments').open && activeCommentsPostId === postId) renderPostCommentsModal(postId);
  if ($('#dlg-post-detail') && $('#dlg-post-detail').open && activeDetailPostId === postId) renderPostDetailModal(postId);
}

async function togglePostLike(postId) {
  if (!S.me || !postId) return;
  triggerSingleTouchHaptic(10);
  const myUid = S.me.uid;
  const cur = { ...(S.postLikes.get(postId) || {}) };
  const liked = !!cur[myUid];
  if (liked) delete cur[myUid];
  else cur[myUid] = true;
  S.postLikes.set(postId, cur);
  refreshPostUiEverywhere(postId);
  try {
    await db.ref('postLikes/' + postId + '/' + myUid).set(liked ? null : true);
  } catch (e) { onDenied(e); }
}

async function addPostComment(postId, rawText) {
  const clean = String(rawText || '').trim().slice(0, 300);
  if (!clean || !S.me || !postId) return;
  const cid = db.ref('postComments/' + postId).push().key || ('pc_' + Date.now());
  const list = [...(S.postComments.get(postId) || []), { id: cid, uid: S.me.uid, text: clean, ts: nowMs() }];
  S.postComments.set(postId, list);
  refreshPostUiEverywhere(postId);
  try {
    await db.ref('postComments/' + postId + '/' + cid).set({ uid: S.me.uid, text: clean, ts: TS });
  } catch (e) { onDenied(e); toast('Couldn’t post comment.', true); }
}

async function deletePost(postId) {
  if (!S.me || !postId) return;
  if (!(await ask('Delete this post?', 'This will permanently remove the post and all its likes and comments.', 'Delete'))) return;
  try {
    await db.ref().update({
      ['posts/' + postId]: null,
      ['postLikes/' + postId]: null,
      ['postComments/' + postId]: null
    });
    if ($('#dlg-post-detail') && $('#dlg-post-detail').open && activeDetailPostId === postId) $('#dlg-post-detail').close();
    toast('Post deleted');
  } catch (e) { onDenied(e); toast('Couldn’t delete post.', true); }
}

function buildInstagramPostCard(post) {
  const card = document.createElement('article');
  card.className = 'ig-post-card';
  card.dataset.postId = post.id;

  const u = S.users.get(post.uid) || { uid: post.uid };
  const likesMap = S.postLikes.get(post.id) || {};
  const isLiked = !!(S.me && likesMap[S.me.uid]);
  const likeCount = Object.values(likesMap).filter(Boolean).length;
  const comments = S.postComments.get(post.id) || [];
  const canDelete = S.me && (post.uid === S.me.uid || S.isAdmin);
  const isSaved = savedPostIds.has(post.id);

  // Header matching 28029.png Phone 2: Avatar (with online glow) + Name + "2h ago" + "..." menu
  const hdr = document.createElement('div');
  hdr.className = 'ig-post-hdr';
  const authorBtn = document.createElement('button');
  authorBtn.type = 'button';
  authorBtn.className = 'ig-post-author';
  const avNode = avw(post.uid, 38);
  if (isOnline(post.uid)) avNode.classList.add('online-glow');
  authorBtn.appendChild(avNode);
  const meta = document.createElement('div');
  meta.className = 'ig-post-meta';
  const nm = document.createElement('div');
  nm.className = 'ig-post-name';
  paintName(nm, post.uid);
  const sub = document.createElement('div');
  sub.className = 'ig-post-sub';
  const ageTxt = postAge(post.ts);
  sub.textContent = ageTxt === 'now' ? 'Just now' : (ageTxt ? ageTxt + ' ago' : '');
  meta.append(nm, sub);
  authorBtn.appendChild(meta);
  authorBtn.addEventListener('click', () => openFeedProfile(post.uid));
  hdr.appendChild(authorBtn);

  const moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'icon ig-post-del';
  moreBtn.title = canDelete ? 'Delete or manage post' : 'Share post';
  moreBtn.innerHTML = '<svg class="ic" style="width:18px;height:18px;transform:rotate(90deg)"><use href="#i-more"/></svg>';
  moreBtn.addEventListener('click', () => {
    if (canDelete) deletePost(post.id);
    else openSharePostToDmModal(post.id);
  });
  hdr.appendChild(moreBtn);
  card.appendChild(hdr);

  // Rounded-corner Image (matching 28029.png Phone 2) with double-tap to like
  if (post.img) {
    const mediaWrap = document.createElement('div');
    mediaWrap.className = 'ig-post-media';
    const img = document.createElement('img');
    img.src = safeImgSrc(post.img);
    img.alt = post.text || 'Post photo';
    img.loading = 'lazy';
    const heartPop = document.createElement('div');
    heartPop.className = 'ig-dbltap-heart';
    heartPop.innerHTML = '<svg class="ic"><use href="#i-heart"/></svg>';
    let lastTap = 0;
    mediaWrap.addEventListener('click', () => {
      const now = Date.now();
      if (now - lastTap < 320) {
        if (!isLiked) togglePostLike(post.id);
        heartPop.classList.remove('pop');
        void heartPop.offsetWidth;
        heartPop.classList.add('pop');
      }
      lastTap = now;
    });
    mediaWrap.append(img, heartPop);
    card.appendChild(mediaWrap);
  }

  // Caption ABOVE action bar (matching 28029.png Phone 2: "Somewhere in the Himalayas...")
  if (post.text) {
    const body = document.createElement('div');
    body.className = 'ig-post-body';
    const cap = document.createElement('div');
    cap.className = 'ig-post-caption';
    cap.textContent = post.text;
    body.appendChild(cap);
    card.appendChild(body);
  }

  // Bottom Action Bar matching 28029.png Phone 2: Heart + count | Comment + count | Share/Repost + count | Bookmark on right
  const acts = document.createElement('div');
  acts.className = 'ig-post-actions';

  const leftActs = document.createElement('div');
  leftActs.className = 'ig-post-actions-left';

  const likeBtn = document.createElement('button');
  likeBtn.type = 'button';
  likeBtn.className = 'ig-act-btn' + (isLiked ? ' liked' : '');
  likeBtn.innerHTML = '<svg class="ic"><use href="#i-heart"/></svg><span>' + (likeCount || 0) + '</span>';
  likeBtn.addEventListener('click', () => togglePostLike(post.id));

  const cmtBtn = document.createElement('button');
  cmtBtn.type = 'button';
  cmtBtn.className = 'ig-act-btn';
  cmtBtn.innerHTML = '<svg class="ic"><use href="#i-chat"/></svg><span>' + (comments.length || 0) + '</span>';
  cmtBtn.addEventListener('click', () => openPostCommentsModal(post.id));

  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'ig-act-btn';
  shareBtn.title = 'Share to DM';
  shareBtn.innerHTML = '<svg class="ic"><use href="#i-repost"/></svg><span>Share</span>';
  shareBtn.addEventListener('click', () => openSharePostToDmModal(post.id));

  leftActs.append(likeBtn, cmtBtn, shareBtn);

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'ig-act-btn bookmark' + (isSaved ? ' saved' : '');
  saveBtn.title = 'Save post';
  saveBtn.innerHTML = '<svg class="ic"><use href="#i-bookmark"/></svg>';
  saveBtn.addEventListener('click', () => {
    triggerSingleTouchHaptic(8);
    if (savedPostIds.has(post.id)) {
      savedPostIds.delete(post.id);
      saveBtn.classList.remove('saved');
    } else {
      savedPostIds.add(post.id);
      saveBtn.classList.add('saved');
      toast('Saved to bookmarks');
    }
    if (S.tab === 'me' && myPostsViewMode === 'saved') renderMyPosts();
  });

  acts.append(leftActs, saveBtn);
  card.appendChild(acts);

  return card;
}

function renderHomeFeed() {
  const box = $('#home-feed-list');
  if (!box || !S.me) return;
  if ($('#home-tab-foryou')) $('#home-tab-foryou').classList.toggle('on', homeFeedTab === 'foryou');
  if ($('#home-tab-following')) $('#home-tab-following').classList.toggle('on', homeFeedTab === 'following');

  const visible = [...S.posts.values()]
    .filter(p => {
      if (S.blocked.has(p.uid) || S.disabled.has(p.uid)) return false;
      if (homeFeedTab === 'following') return p.uid === S.me.uid || S.contacts.has(p.uid);
      return true;
    })
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  box.textContent = '';
  if (!visible.length) {
    const emp = document.createElement('div');
    emp.className = 'empty';
    emp.innerHTML = homeFeedTab === 'following'
      ? '<strong>No posts from people you follow</strong>Switch to For You or follow more people on Explore.'
      : '<strong>No posts in your feed yet</strong>Tap the + icon to share your first photo or moment.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn primary';
    btn.style.marginTop = '10px';
    btn.textContent = '+ Create Post';
    btn.addEventListener('click', openPostCreateModal);
    emp.appendChild(btn);
    box.appendChild(emp);
    return;
  }
  visible.forEach(p => box.appendChild(buildInstagramPostCard(p)));
}

function renderExploreGrid() {
  const gridBox = $('#explore-grid-box');
  if (!gridBox || !S.me) return;
  const q = (S.q || '').trim();
  gridBox.hidden = !!q;
  if (q) return;
  const posts = [...S.posts.values()]
    .filter(p => !S.blocked.has(p.uid) && !S.disabled.has(p.uid))
    .sort((a, b) => {
      if (exploreChip === 'trending') {
        const la = Object.values(S.postLikes.get(a.id) || {}).filter(Boolean).length;
        const lb = Object.values(S.postLikes.get(b.id) || {}).filter(Boolean).length;
        if (lb !== la) return lb - la;
      }
      return (b.ts || 0) - (a.ts || 0);
    });
  gridBox.textContent = '';
  if (!posts.length) {
    const emp = document.createElement('div');
    emp.className = 'empty';
    emp.innerHTML = '<strong>Explore Cognito</strong>Search people by @username above or share a photo to appear in Explore.';
    gridBox.appendChild(emp);
    return;
  }
  const grid = document.createElement('div');
  grid.className = 'cognito-explore-grid';
  posts.forEach(p => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'cognito-explore-tile';
    if (p.img) {
      const img = document.createElement('img');
      img.src = safeImgSrc(p.img);
      img.alt = p.text || 'Explore photo';
      img.loading = 'lazy';
      tile.appendChild(img);
    } else {
      const sp = document.createElement('span');
      sp.className = 'ig-grid-txt';
      sp.textContent = p.text;
      tile.appendChild(sp);
    }
    tile.addEventListener('click', () => openPostDetailModal(p.id));
    grid.appendChild(tile);
  });
  gridBox.appendChild(grid);
}

function syncNotifBadge() {
  if (!S.me) return;
  let count = S.incoming.size;
  S.posts.forEach(p => {
    if (p.uid === S.me.uid) {
      const lks = Object.keys(S.postLikes.get(p.id) || {}).filter(u => u !== S.me.uid);
      const cmts = (S.postComments.get(p.id) || []).filter(c => c.uid !== S.me.uid);
      count += lks.length + cmts.length;
    }
  });
  const b = $('#home-notif-badge');
  if (b) {
    b.hidden = count <= 0;
    b.textContent = count > 99 ? '99+' : String(count);
  }
}

function renderNotificationsScreen() {
  const box = $('#notif-list-box');
  if (!box || !S.me) return;
  $$('#v-notifications .cognito-pill-chip').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.nf === notifChip);
  });
  box.textContent = '';
  const items = [];
  // 1. Incoming follow requests
  if (notifChip === 'all' || notifChip === 'mentions') {
    S.incoming.forEach((meta, uid) => {
      items.push({ type: 'follow_req', uid, ts: (meta && meta.ts) || nowMs() });
    });
    S.contacts.forEach((ts, uid) => {
      items.push({ type: 'followed', uid, ts: typeof ts === 'number' ? ts : 0 });
    });
  }
  // 2. Likes and comments on my posts
  S.posts.forEach(p => {
    if (p.uid !== S.me.uid) return;
    if (notifChip === 'all' || notifChip === 'likes') {
      const lmap = S.postLikes.get(p.id) || {};
      Object.keys(lmap).forEach(uid => {
        if (uid !== S.me.uid && lmap[uid]) {
          items.push({ type: 'like', uid, post: p, ts: p.ts || 0 });
        }
      });
    }
    if (notifChip === 'all' || notifChip === 'comments') {
      (S.postComments.get(p.id) || []).forEach(c => {
        if (c.uid !== S.me.uid) {
          items.push({ type: 'comment', uid: c.uid, comment: c, post: p, ts: c.ts || 0 });
        }
      });
    }
  });
  items.sort((a, b) => (b.ts || 0) - (a.ts || 0));

  if (!items.length) {
    const emp = document.createElement('div');
    emp.className = 'empty';
    emp.innerHTML = '<strong>No notifications yet</strong>Likes, comments, and new followers will appear here.';
    box.appendChild(emp);
    return;
  }

  const hdr = document.createElement('div');
  hdr.className = 'notif-sec-hdr';
  hdr.textContent = 'Today';
  box.appendChild(hdr);

  items.forEach(it => {
    watchUser(it.uid);
    const row = document.createElement('div');
    row.className = 'notif-item-row';
    const avWrap = document.createElement('div');
    avWrap.className = 'notif-av-wrap';
    avWrap.appendChild(avw(it.uid, 44));
    const badge = document.createElement('span');
    badge.className = 'notif-mini-badge ' + it.type;
    badge.innerHTML = it.type === 'like'
      ? '<svg class="ic"><use href="#i-heart"/></svg>'
      : (it.type === 'comment' ? '<svg class="ic"><use href="#i-chat"/></svg>' : '<svg class="ic"><use href="#i-user"/></svg>');
    avWrap.appendChild(badge);
    avWrap.addEventListener('click', () => { closeNotificationsScreen(); openFeedProfile(it.uid); });

    const body = document.createElement('div');
    body.className = 'notif-body';
    const nm = document.createElement('strong');
    nm.textContent = nameOf(it.uid) + ' ';
    nm.addEventListener('click', () => { closeNotificationsScreen(); openFeedProfile(it.uid); });
    body.appendChild(nm);

    if (it.type === 'like') {
      body.appendChild(document.createTextNode('liked your post. '));
    } else if (it.type === 'comment') {
      body.appendChild(document.createTextNode('commented: “' + (it.comment.text || '') + '” '));
    } else if (it.type === 'follow_req') {
      body.appendChild(document.createTextNode('requested to follow you. '));
    } else {
      body.appendChild(document.createTextNode('started following you. '));
    }
    const tm = document.createElement('span');
    tm.className = 'notif-time';
    tm.textContent = postAge(it.ts);
    body.appendChild(tm);

    row.append(avWrap, body);

    if (it.type === 'follow_req') {
      const act = document.createElement('button');
      act.type = 'button';
      act.className = 'pbtn';
      act.textContent = 'Accept';
      act.addEventListener('click', async () => {
        await acceptReq(it.uid);
        renderNotificationsScreen();
      });
      row.appendChild(act);
    } else if (it.post && it.post.img) {
      const th = document.createElement('img');
      th.className = 'notif-post-thumb';
      th.src = safeImgSrc(it.post.img);
      th.alt = '';
      th.addEventListener('click', () => openPostDetailModal(it.post.id));
      row.appendChild(th);
    }
    box.appendChild(row);
  });
}

function renderPostsCollection(container, postsList, mode) {
  if (!container) return;
  container.textContent = '';
  if (!postsList.length) {
    const emp = document.createElement('div');
    emp.className = 'empty';
    emp.style.padding = '28px 16px';
    emp.innerHTML = '<strong>No posts yet</strong>Photos and updates shared on the feed will appear here.';
    container.appendChild(emp);
    return;
  }
  if (mode === 'grid') {
    const grid = document.createElement('div');
    grid.className = 'ig-profile-grid';
    postsList.forEach(p => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'ig-grid-tile';
      if (p.img) {
        const img = document.createElement('img');
        img.src = safeImgSrc(p.img);
        img.alt = p.text || 'Post';
        img.loading = 'lazy';
        tile.appendChild(img);
      } else {
        const txt = document.createElement('span');
        txt.className = 'ig-grid-txt';
        txt.textContent = p.text;
        tile.appendChild(txt);
      }
      tile.addEventListener('click', () => openPostDetailModal(p.id));
      grid.appendChild(tile);
    });
    container.appendChild(grid);
  } else {
    const list = document.createElement('div');
    list.className = 'ig-profile-feed-list';
    postsList.forEach(p => list.appendChild(buildInstagramPostCard(p)));
    container.appendChild(list);
  }
}

function renderMyPosts() {
  if (!S.me) return;
  const myPosts = [...S.posts.values()]
    .filter(p => p.uid === S.me.uid)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const savedList = [...S.posts.values()]
    .filter(p => savedPostIds.has(p.id))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  if ($('#my-stat-posts')) $('#my-stat-posts').textContent = String(myPosts.length);
  if ($('#my-view-grid')) $('#my-view-grid').classList.toggle('on', myPostsViewMode === 'grid');
  if ($('#my-view-feed')) $('#my-view-feed').classList.toggle('on', myPostsViewMode === 'feed');
  if ($('#my-view-saved')) $('#my-view-saved').classList.toggle('on', myPostsViewMode === 'saved');
  const activeList = myPostsViewMode === 'saved' ? savedList : myPosts;
  const mode = myPostsViewMode === 'feed' ? 'feed' : 'grid';
  renderPostsCollection($('#my-posts-box'), activeList, mode);
}

/* ── Peer Instagram-Style Feed Profile (#v-feed-profile) ── */
function openFeedProfile(uid) {
  if (!uid || !S.me) return;
  if (isGroup(uid)) { openGroupInfo(uid); return; }
  if (uid === S.me.uid) {
    closeSettingsScreen();
    closeFeedProfileScreen();
    closeUserProfileScreen();
    closeGroupProfileScreen();
    nav('#/me');
    return;
  }
  closePicker();
  closeChatDropdown();
  activeFeedProfileUid = uid;
  watchUser(uid);
  watchPresence(uid);
  watchStatus(uid);
  ensureSent(uid);
  fetchPeerSocial(uid);
  const screen = $('#v-feed-profile');
  if (screen) screen.hidden = false;
  renderFeedProfileScreen(uid);
}

function renderFeedProfileScreen(uid) {
  if (!uid || activeFeedProfileUid !== uid || !S.me) return;
  const screen = $('#v-feed-profile');
  if (!screen || screen.hidden) return;
  const u = S.users.get(uid) || { uid };
  const stTxt = activeStatusText(uid);
  const stObj = S.statuses.get(uid);
  const hasActiveSt = !!(stObj && stObj.ts && !expiredStatus(stObj.ts));
  const peerPosts = [...S.posts.values()].filter(p => p.uid === uid).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const followersCnt = getFollowersCountForUid(uid);
  const followingCnt = getFollowingCountForUid(uid);
  const rel = relOf(uid);
  const isAccepted = S.contacts.has(uid);

  if ($('#fp-top-un')) $('#fp-top-un').textContent = u.username ? ('@' + u.username) : nameOf(uid);

  const avWrap = $('#fp-av-wrap');
  if (avWrap) {
    avWrap.textContent = '';
    if (stTxt) {
      const hb = document.createElement('button');
      hb.type = 'button';
      hb.className = 'prof-st-bubble';
      hb.textContent = stTxt.replace(/^💭\s*/, '').trim();
      hb.addEventListener('click', ev => { ev.stopPropagation(); if (hasActiveSt) openStatusView(uid); });
      avWrap.appendChild(hb);
    }
    const avEl = avw(uid, 84);
    avEl.addEventListener('click', () => {
      if (hasActiveSt) openStatusView(uid);
      else openPhoto(uid);
    });
    avWrap.appendChild(avEl);
  }

  if ($('#fp-stat-posts')) $('#fp-stat-posts').textContent = String(peerPosts.length);
  if ($('#fp-stat-followers')) $('#fp-stat-followers').textContent = String(followersCnt);
  if ($('#fp-stat-following')) $('#fp-stat-following').textContent = String(followingCnt);

  if ($('#fp-name')) paintName($('#fp-name'), uid);
  if ($('#fp-un')) $('#fp-un').textContent = u.username ? ('@' + u.username) : '';
  const bioEl = $('#fp-bio');
  if (bioEl) {
    const bioTxt = (u.bio || '').trim();
    bioEl.textContent = bioTxt;
    bioEl.hidden = !bioTxt;
  }

  // Action buttons: Follow / Following / Requested / Message
  const actBox = $('#fp-actions');
  if (actBox) {
    actBox.textContent = '';
    const mk = (lbl, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + cls;
      b.style.flex = '1';
      b.style.height = '40px';
      b.style.fontSize = '13.5px';
      b.textContent = lbl;
      if (!fn) b.disabled = true;
      else b.addEventListener('click', () => fn(uid));
      return b;
    };
    if (rel === 'blocked') {
      actBox.appendChild(mk('Unblock', '', unblockUser));
    } else if (isAccepted) {
      actBox.appendChild(mk('Following ✓', '', removeFriend));
      actBox.appendChild(mk('Message', 'primary', targetId => {
        closeFeedProfileScreen();
        closeUserProfileScreen();
        nav('#/u/' + encodeURIComponent(targetId));
      }));
    } else if (rel === 'incoming') {
      actBox.appendChild(mk('Accept Follow', 'primary', acceptReq));
      actBox.appendChild(mk('Decline', '', declineReq));
    } else if (rel.startsWith('sent')) {
      actBox.appendChild(mk('Requested', '', null));
      if (rel === 'sent:pending') actBox.appendChild(mk('Cancel', '', cancelRequest));
    } else {
      actBox.appendChild(mk('Follow', 'primary', sendRequest));
    }
  }

  if ($('#fp-view-grid')) $('#fp-view-grid').classList.toggle('on', fpPostsViewMode === 'grid');
  if ($('#fp-view-feed')) $('#fp-view-feed').classList.toggle('on', fpPostsViewMode === 'feed');
  renderPostsCollection($('#fp-posts-box'), peerPosts, fpPostsViewMode);
}

/* ── Followers & Following List Modal (#dlg-follow-list) ── */
function openFollowListModal(uid, initialTab = 'followers') {
  if (!uid || !S.me) return;
  const isMe = uid === S.me.uid;
  const isAccepted = isMe || S.contacts.has(uid);
  if (!isAccepted) {
    const u = S.users.get(uid) || {};
    toast('Follow ' + (u.username ? '@' + u.username : firstName(nameOf(uid))) + ' and get accepted to view their followers & following list');
    return;
  }
  activeFollowListUid = uid;
  activeFollowListTab = initialTab;
  renderFollowListModal();
  const dlg = $('#dlg-follow-list');
  if (dlg && !dlg.open) dlg.showModal();
}

function renderFollowListModal() {
  if (!activeFollowListUid || !S.me) return;
  const uid = activeFollowListUid;
  const followers = getFollowersForUid(uid);
  const following = getFollowingForUid(uid);
  followers.forEach(u => watchUser(u));
  following.forEach(u => watchUser(u));

  const tabFollowersBtn = $('#fl-tab-followers');
  const tabFollowingBtn = $('#fl-tab-following');
  if (tabFollowersBtn) {
    tabFollowersBtn.textContent = 'Followers (' + followers.length + ')';
    tabFollowersBtn.classList.toggle('on', activeFollowListTab === 'followers');
  }
  if (tabFollowingBtn) {
    tabFollowingBtn.textContent = 'Following (' + following.length + ')';
    tabFollowingBtn.classList.toggle('on', activeFollowListTab === 'following');
  }

  const listBox = $('#fl-list');
  if (!listBox) return;
  listBox.textContent = '';
  const items = activeFollowListTab === 'followers' ? followers : following;
  if (!items.length) {
    const emp = document.createElement('div');
    emp.className = 'empty';
    emp.style.padding = '28px 14px';
    emp.innerHTML = activeFollowListTab === 'followers'
      ? '<strong>No followers yet</strong>People who follow this account will appear here.'
      : '<strong>Not following anyone yet</strong>Accounts followed will appear here.';
    listBox.appendChild(emp);
    return;
  }
  items.forEach(targetUid => {
    const u = S.users.get(targetUid) || { uid: targetUid };
    const r = personRow(u, '@' + (u.username || 'member'));
    r.addEventListener('click', e => {
      if (e.target.closest('.pact')) return;
      if ($('#dlg-follow-list') && $('#dlg-follow-list').open) $('#dlg-follow-list').close();
      openFeedProfile(targetUid);
    });
    listBox.appendChild(r);
  });
}

/* ── Create Post Modal (#dlg-post-create) ── */
function openPostCreateModal() {
  if (!S.me) return;
  pcSelectedDataUrl = null;
  pcSelectedW = 0;
  pcSelectedH = 0;
  if ($('#pc-caption')) $('#pc-caption').value = '';
  if ($('#pc-img-prev')) { $('#pc-img-prev').src = ''; $('#pc-img-prev').hidden = true; }
  if ($('#pc-preview-tile')) $('#pc-preview-tile').hidden = true;
  if ($('#pc-pick-placeholder')) $('#pc-pick-placeholder').hidden = false;
  if ($('#pc-submit')) $('#pc-submit').disabled = true;
  if ($('#pc-author-av')) $('#pc-author-av').replaceChildren(avw(S.me.uid, 42));
  if ($('#pc-author-name')) paintName($('#pc-author-name'), S.me.uid);
  const dlg = $('#dlg-post-create');
  if (dlg && !dlg.open) dlg.showModal();
}

function syncPostCreateBtn() {
  const cap = ($('#pc-caption') ? $('#pc-caption').value.trim() : '');
  if ($('#pc-submit')) $('#pc-submit').disabled = !(pcSelectedDataUrl || cap);
}

async function submitNewPost() {
  if (!S.me) return;
  const cap = ($('#pc-caption') ? $('#pc-caption').value.trim().slice(0, 500) : '');
  if (!pcSelectedDataUrl && !cap) return;
  const btn = $('#pc-submit');
  if (btn) btn.disabled = true;
  try {
    const postId = db.ref('posts').push().key || ('p_' + Date.now());
    const payload = { uid: S.me.uid, ts: TS };
    if (cap) payload.text = cap;
    if (pcSelectedDataUrl) {
      payload.img = pcSelectedDataUrl;
      payload.iw = pcSelectedW || 720;
      payload.ih = pcSelectedH || 720;
    }
    await db.ref('posts/' + postId).set(payload);
    if ($('#dlg-post-create') && $('#dlg-post-create').open) $('#dlg-post-create').close();
    toast('Post shared to feed ✨');
  } catch (e) {
    onDenied(e);
    toast('Couldn’t publish post.', true);
    if (btn) btn.disabled = false;
  }
}

/* ── Post Comments Modal (#dlg-post-comments) ── */
function openPostCommentsModal(postId) {
  if (!postId || !S.me) return;
  activeCommentsPostId = postId;
  renderPostCommentsModal(postId);
  const dlg = $('#dlg-post-comments');
  if (dlg && !dlg.open) dlg.showModal();
}

function renderPostCommentsModal(postId) {
  const list = $('#pcm-list');
  if (!list) return;
  const cmts = S.postComments.get(postId) || [];
  list.textContent = '';
  if (!cmts.length) {
    const emp = document.createElement('div');
    emp.className = 'empty';
    emp.style.padding = '22px 12px';
    emp.innerHTML = '<strong>No comments yet</strong>Start the conversation below.';
    list.appendChild(emp);
    return;
  }
  cmts.forEach(c => {
    const row = document.createElement('div');
    row.className = 'pcm-row';
    const av = avw(c.uid, 34);
    av.style.cursor = 'pointer';
    av.addEventListener('click', () => {
      if ($('#dlg-post-comments').open) $('#dlg-post-comments').close();
      openFeedProfile(c.uid);
    });
    const body = document.createElement('div');
    body.className = 'pcm-body';
    const top = document.createElement('div');
    top.className = 'pcm-top';
    const nm = document.createElement('strong');
    const u = S.users.get(c.uid) || {};
    nm.textContent = u.username ? '@' + u.username : nameOf(c.uid);
    const tm = document.createElement('span');
    tm.textContent = postAge(c.ts);
    top.append(nm, tm);
    const txt = document.createElement('div');
    txt.className = 'pcm-txt';
    txt.textContent = c.text;
    body.append(top, txt);
    row.append(av, body);
    list.appendChild(row);
  });
}

/* ── Share Post to DM Modal (#dlg-post-share) ── */
function openSharePostToDmModal(postId) {
  if (!postId || !S.me) return;
  activeSharePostId = postId;
  const box = $('#psh-list');
  if (!box) return;
  box.textContent = '';
  const targets = [...new Set([...S.index.keys(), ...S.contacts.keys()])]
    .filter(u => u && u !== S.me.uid && !S.blocked.has(u) && !S.disabled.has(u));
  if (!targets.length) {
    const emp = document.createElement('div');
    emp.className = 'empty';
    emp.style.padding = '20px 12px';
    emp.innerHTML = '<strong>No chats yet</strong>Follow someone first to share posts in DM.';
    box.appendChild(emp);
  } else {
    targets.forEach(tUid => {
      const row = document.createElement('div');
      row.className = 'row';
      row.style.padding = '8px 10px';
      const body = document.createElement('span');
      body.className = 'rbody';
      const n = document.createElement('span');
      n.className = 'rname';
      paintName(n, tUid);
      const s = document.createElement('span');
      s.className = 'rprev';
      const u = S.users.get(tUid) || {};
      s.textContent = isGroup(tUid) ? 'Group' : ('@' + (u.username || 'member'));
      body.append(n, s);
      const sendBtn = document.createElement('button');
      sendBtn.type = 'button';
      sendBtn.className = 'pbtn';
      sendBtn.textContent = 'Send';
      sendBtn.addEventListener('click', async () => {
        sendBtn.disabled = true;
        await sharePostToChatTarget(tUid, postId);
        if ($('#dlg-post-share') && $('#dlg-post-share').open) $('#dlg-post-share').close();
      });
      row.append(avw(tUid, 42), body, sendBtn);
      box.appendChild(row);
    });
  }
  const dlg = $('#dlg-post-share');
  if (dlg && !dlg.open) dlg.showModal();
}

async function sharePostToChatTarget(targetUid, postId) {
  const p = S.posts.get(postId);
  if (!p || !S.me || !targetUid) return;
  const authorU = S.users.get(p.uid) || {};
  const authorHandle = authorU.username ? ('@' + authorU.username) : nameOf(p.uid);
  const sharedText = p.text ? ('📸 Post by ' + authorHandle + ': ' + p.text) : ('📸 Shared a post by ' + authorHandle);
  const me = S.me.uid;
  const grp = isGroup(targetUid);
  const cid = grp ? targetUid : chatId(me, targetUid);
  const base = 'chats/' + cid;
  const key = db.ref(base + '/messages').push().key;
  const msg = { uid: me, ts: TS, text: sharedText.slice(0, 1000) };
  if (p.img) {
    msg.th = p.img;
    msg.iw = p.iw || 720;
    msg.ih = p.ih || 720;
  }
  const up = {
    [base + '/messages/' + key]: msg,
    ['userChats/' + me + '/' + targetUid + '/last']: '📸 Shared a post',
    ['userChats/' + me + '/' + targetUid + '/ts']: TS,
    ['userChats/' + me + '/' + targetUid + '/from']: me,
    ['userChats/' + me + '/' + targetUid + '/unread']: 0
  };
  if (grp) {
    const g = S.groups.get(targetUid);
    Object.keys((g && g.members) || {}).forEach(m => {
      if (m !== me && !S.blocked.has(m)) {
        up['userChats/' + m + '/' + targetUid + '/last'] = '📸 Shared a post';
        up['userChats/' + m + '/' + targetUid + '/ts'] = TS;
        up['userChats/' + m + '/' + targetUid + '/from'] = me;
        up['userChats/' + m + '/' + targetUid + '/senderName'] = S.me.name;
        up['userChats/' + m + '/' + targetUid + '/unread'] = firebase.database.ServerValue.increment(1);
      }
    });
  } else {
    up['userChats/' + targetUid + '/' + me + '/last'] = '📸 Shared a post';
    up['userChats/' + targetUid + '/' + me + '/ts'] = TS;
    up['userChats/' + targetUid + '/' + me + '/from'] = me;
    up['userChats/' + targetUid + '/' + me + '/unread'] = firebase.database.ServerValue.increment(1);
  }
  try {
    await db.ref().update(up);
    if (p.img) await db.ref(base + '/images/' + key).set(p.img).catch(() => {});
    toast('Shared post to ' + firstName(nameOf(targetUid)) + ' ✈️');
  } catch (e) {
    onDenied(e);
    toast('Couldn’t share post.', true);
  }
}

/* ── Post Detail Modal (#dlg-post-detail) ── */
function openPostDetailModal(postId) {
  if (!postId || !S.me) return;
  activeDetailPostId = postId;
  renderPostDetailModal(postId);
  const dlg = $('#dlg-post-detail');
  if (dlg && !dlg.open) dlg.showModal();
}

function renderPostDetailModal(postId) {
  const box = $('#pdet-body');
  if (!box) return;
  box.textContent = '';
  const post = S.posts.get(postId);
  if (!post) return;
  box.appendChild(buildInstagramPostCard(post));
}

/* ── Wire Event Listeners for New Instagram Home, Profile, Settings, and Modals ── */
if ($('#chat-q')) {
  $('#chat-q').addEventListener('input', e => {
    S.chatQ = e.target.value;
    if ($('#chat-q-clear')) $('#chat-q-clear').hidden = !S.chatQ;
    renderList();
  });
}
if ($('#chat-q-clear')) {
  $('#chat-q-clear').addEventListener('click', () => {
    S.chatQ = '';
    if ($('#chat-q')) $('#chat-q').value = '';
    $('#chat-q-clear').hidden = true;
    renderList();
  });
}
if ($('#home-new-post-btn')) $('#home-new-post-btn').addEventListener('click', () => { triggerSingleTouchHaptic(8); openPostCreateModal(); });
if ($('#home-notif-btn')) $('#home-notif-btn').addEventListener('click', () => { triggerSingleTouchHaptic(8); openNotificationsScreen(); });
if ($('#notif-back-btn')) $('#notif-back-btn').addEventListener('click', () => { triggerSingleTouchHaptic(8); closeNotificationsScreen(); });
if ($('#home-tab-foryou')) $('#home-tab-foryou').addEventListener('click', () => { triggerSingleTouchHaptic(8); homeFeedTab = 'foryou'; renderHomeFeed(); });
if ($('#home-tab-following')) $('#home-tab-following').addEventListener('click', () => { triggerSingleTouchHaptic(8); homeFeedTab = 'following'; renderHomeFeed(); });

$$('#v-search .cognito-pill-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    triggerSingleTouchHaptic(8);
    exploreChip = btn.dataset.ec || 'foryou';
    $$('#v-search .cognito-pill-chip').forEach(b => b.classList.toggle('on', b.dataset.ec === exploreChip));
    renderExploreGrid();
  });
});

$$('#v-list .cognito-pill-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    triggerSingleTouchHaptic(8);
    messagesChip = btn.dataset.mc || 'all';
    $$('#v-list .cognito-pill-chip').forEach(b => b.classList.toggle('on', b.dataset.mc === messagesChip));
    renderList();
  });
});

$$('#v-notifications .cognito-pill-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    triggerSingleTouchHaptic(8);
    notifChip = btn.dataset.nf || 'all';
    renderNotificationsScreen();
  });
});

if ($('#chat-new-grp-btn')) $('#chat-new-grp-btn').addEventListener('click', openGroupCreate);
if ($('#home-composer-bar')) $('#home-composer-bar').addEventListener('click', openPostCreateModal);
if ($('#pf-top-new-post-btn')) $('#pf-top-new-post-btn').addEventListener('click', openPostCreateModal);
if ($('#pf-new-post-btn')) $('#pf-new-post-btn').addEventListener('click', openPostCreateModal);
if ($('#pf-open-settings-btn')) $('#pf-open-settings-btn').addEventListener('click', () => { triggerSingleTouchHaptic(8); openSettingsScreen(); });
if ($('#settings-back-btn')) $('#settings-back-btn').addEventListener('click', () => { triggerSingleTouchHaptic(8); closeSettingsScreen(); });
if ($('#pf-connect-btn')) $('#pf-connect-btn').addEventListener('click', openNameDropModal);
if ($('#my-view-saved')) $('#my-view-saved').addEventListener('click', () => { myPostsViewMode = 'saved'; renderMyPosts(); });

// Settings accordion rows in 28033.png Phone 1
if ($('#st-row-account')) $('#st-row-account').addEventListener('click', () => {
  const d = $('#st-account-drawer');
  if (d) d.hidden = !d.hidden;
});
if ($('#st-profile-card')) $('#st-profile-card').addEventListener('click', () => {
  const d = $('#st-account-drawer');
  if (d) d.hidden = !d.hidden;
});
if ($('#st-row-privacy')) $('#st-row-privacy').addEventListener('click', () => {
  const d = $('#st-privacy-drawer');
  if (d) d.hidden = !d.hidden;
});
if ($('#st-row-notifs')) $('#st-row-notifs').addEventListener('click', () => {
  const d = $('#st-notifs-drawer');
  if (d) d.hidden = !d.hidden;
});
if ($('#st-row-appearance')) $('#st-row-appearance').addEventListener('click', () => {
  if ($('#theme-btn')) $('#theme-btn').click();
});
if ($('#st-row-storage')) $('#st-row-storage').addEventListener('click', () => {
  const d = $('#st-storage-drawer');
  if (d) d.hidden = !d.hidden;
});
if ($('#st-row-language')) $('#st-row-language').addEventListener('click', () => {
  openNameDropModal();
});
if ($('#st-row-help')) $('#st-row-help').addEventListener('click', () => {
  const d = $('#st-help-drawer');
  if (d) d.hidden = !d.hidden;
});
if ($('#st-row-about')) $('#st-row-about').addEventListener('click', () => {
  toast('Cognito · Connect • Share • Explore');
});

// Chat Settings (28033.png Phone 2) Audio & Video call buttons
if ($('#up-call-audio')) $('#up-call-audio').addEventListener('click', () => {
  if (activeProfileUid && window.__cognitoStartCall) {
    const u = activeProfileUid;
    closeUserProfileScreen();
    window.__cognitoStartCall(u, 'audio');
  }
});
if ($('#up-call-video')) $('#up-call-video').addEventListener('click', () => {
  if (activeProfileUid && window.__cognitoStartCall) {
    const u = activeProfileUid;
    closeUserProfileScreen();
    window.__cognitoStartCall(u, 'video');
  }
});
if ($('#up-chat-theme-row')) $('#up-chat-theme-row').addEventListener('click', () => {
  if ($('#theme-btn')) $('#theme-btn').click();
  toast('Chat theme updated ✨');
});
if ($('#up-chat-wall-row')) $('#up-chat-wall-row').addEventListener('click', () => {
  toast('Obsidian Aurora wallpaper active');
});
if ($('#up-chat-color-row')) $('#up-chat-color-row').addEventListener('click', () => {
  toast('Cognito Violet accent active 💜');
});

// Create Post option rows (28033.png Phone 3)
if ($('#pc-opt-photos')) $('#pc-opt-photos').addEventListener('click', () => $('#pc-file').click());
if ($('#pc-opt-camera')) $('#pc-opt-camera').addEventListener('click', () => $('#pc-file').click());
if ($('#pc-opt-tag')) $('#pc-opt-tag').addEventListener('click', () => {
  const inp = $('#pc-caption');
  if (inp) { inp.value = (inp.value ? inp.value + ' @' : '@'); inp.focus(); syncPostCreateBtn(); }
});
if ($('#pc-opt-loc')) $('#pc-opt-loc').addEventListener('click', () => {
  const inp = $('#pc-caption');
  if (inp) { inp.value = (inp.value ? inp.value + ' 📍 India' : '📍 India'); inp.focus(); syncPostCreateBtn(); }
});
if ($('#pc-opt-hash')) $('#pc-opt-hash').addEventListener('click', () => {
  const inp = $('#pc-caption');
  if (inp) { inp.value = (inp.value ? inp.value + ' #cognito' : '#cognito'); inp.focus(); syncPostCreateBtn(); }
});
if ($('#pc-opt-feel')) $('#pc-opt-feel').addEventListener('click', () => {
  const inp = $('#pc-caption');
  if (inp) { inp.value = (inp.value ? inp.value + ' ✨' : '✨ '); inp.focus(); syncPostCreateBtn(); }
});
if ($('#pc-remove-img')) $('#pc-remove-img').addEventListener('click', e => {
  e.stopPropagation();
  pcSelectedDataUrl = null;
  if ($('#pc-img-prev')) { $('#pc-img-prev').src = ''; $('#pc-img-prev').hidden = true; }
  if ($('#pc-preview-tile')) $('#pc-preview-tile').hidden = true;
  syncPostCreateBtn();
});

if ($('#pf-edit-bio-btn')) {
  $('#pf-edit-bio-btn').addEventListener('click', () => {
    if (!S.me) return;
    const rec = S.users.get(S.me.uid) || {};
    const wrap = $('#pf-bio-edit-wrap');
    if (wrap) {
      wrap.hidden = !wrap.hidden;
      if (!wrap.hidden && $('#pf-bio-in')) {
        $('#pf-bio-in').value = rec.bio || '';
        $('#pf-bio-in').focus();
      }
    }
  });
}
if ($('#pf-bio-cancel')) {
  $('#pf-bio-cancel').addEventListener('click', () => {
    if ($('#pf-bio-edit-wrap')) $('#pf-bio-edit-wrap').hidden = true;
  });
}
if ($('#pf-bio-save')) {
  $('#pf-bio-save').addEventListener('click', async () => {
    if (!S.me) return;
    const val = ($('#pf-bio-in') ? $('#pf-bio-in').value.trim().slice(0, 160) : '');
    try {
      await db.ref('users/' + S.me.uid + '/bio').set(val);
      const u = S.users.get(S.me.uid) || { uid: S.me.uid };
      u.bio = val;
      S.users.set(S.me.uid, u);
      if ($('#pf-bio-edit-wrap')) $('#pf-bio-edit-wrap').hidden = true;
      paintProfile();
      syncMySocialCounts();
      toast('Bio saved ✨');
    } catch (e) { onDenied(e); toast('Couldn’t save bio.', true); }
  });
}

if ($('#my-stat-followers-btn')) $('#my-stat-followers-btn').addEventListener('click', () => { if (S.me) openFollowListModal(S.me.uid, 'followers'); });
if ($('#my-stat-following-btn')) $('#my-stat-following-btn').addEventListener('click', () => { if (S.me) openFollowListModal(S.me.uid, 'following'); });
if ($('#my-view-grid')) $('#my-view-grid').addEventListener('click', () => { myPostsViewMode = 'grid'; renderMyPosts(); });
if ($('#my-view-feed')) $('#my-view-feed').addEventListener('click', () => { myPostsViewMode = 'feed'; renderMyPosts(); });

if ($('#fp-back')) $('#fp-back').addEventListener('click', () => { triggerSingleTouchHaptic(8); closeFeedProfileScreen(); });
if ($('#fp-stat-followers-btn')) $('#fp-stat-followers-btn').addEventListener('click', () => { if (activeFeedProfileUid) openFollowListModal(activeFeedProfileUid, 'followers'); });
if ($('#fp-stat-following-btn')) $('#fp-stat-following-btn').addEventListener('click', () => { if (activeFeedProfileUid) openFollowListModal(activeFeedProfileUid, 'following'); });
if ($('#fp-view-grid')) $('#fp-view-grid').addEventListener('click', () => { fpPostsViewMode = 'grid'; if (activeFeedProfileUid) renderFeedProfileScreen(activeFeedProfileUid); });
if ($('#fp-view-feed')) $('#fp-view-feed').addEventListener('click', () => { fpPostsViewMode = 'feed'; if (activeFeedProfileUid) renderFeedProfileScreen(activeFeedProfileUid); });

if ($('#up-open-feed-profile-card')) $('#up-open-feed-profile-card').addEventListener('click', () => { if (activeProfileUid) openFeedProfile(activeProfileUid); });
if ($('#up-name')) $('#up-name').addEventListener('click', () => { if (activeProfileUid) openFeedProfile(activeProfileUid); });
if ($('#up-un')) $('#up-un').addEventListener('click', () => { if (activeProfileUid) openFeedProfile(activeProfileUid); });

if ($('#fl-x')) $('#fl-x').addEventListener('click', () => $('#dlg-follow-list').close());
if ($('#fl-tab-followers')) $('#fl-tab-followers').addEventListener('click', () => { activeFollowListTab = 'followers'; renderFollowListModal(); });
if ($('#fl-tab-following')) $('#fl-tab-following').addEventListener('click', () => { activeFollowListTab = 'following'; renderFollowListModal(); });

if ($('#pc-x')) $('#pc-x').addEventListener('click', () => $('#dlg-post-create').close());
if ($('#pc-cancel')) $('#pc-cancel').addEventListener('click', () => $('#dlg-post-create').close());
if ($('#pc-pick-btn')) $('#pc-pick-btn').addEventListener('click', () => $('#pc-file').click());
if ($('#pc-caption')) $('#pc-caption').addEventListener('input', syncPostCreateBtn);
if ($('#pc-submit')) $('#pc-submit').addEventListener('click', submitNewPost);
if ($('#pc-file')) {
  $('#pc-file').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const prep = await prepareImage(f);
      pcSelectedDataUrl = prep.full;
      pcSelectedW = prep.w;
      pcSelectedH = prep.h;
      if ($('#pc-img-prev')) { $('#pc-img-prev').src = pcSelectedDataUrl; $('#pc-img-prev').hidden = false; }
      if ($('#pc-preview-tile')) $('#pc-preview-tile').hidden = false;
      if ($('#pc-pick-placeholder')) $('#pc-pick-placeholder').hidden = true;
      syncPostCreateBtn();
    } catch { toast('Couldn’t read image.', true); }
  });
}

if ($('#pcm-x')) $('#pcm-x').addEventListener('click', () => $('#dlg-post-comments').close());
if ($('#pcm-send')) {
  const sendPcm = async () => {
    const inp = $('#pcm-in');
    const txt = inp ? inp.value.trim() : '';
    if (!txt || !activeCommentsPostId) return;
    inp.value = '';
    await addPostComment(activeCommentsPostId, txt);
  };
  $('#pcm-send').addEventListener('click', sendPcm);
  if ($('#pcm-in')) $('#pcm-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendPcm(); } });
}
if ($('#psh-x')) $('#psh-x').addEventListener('click', () => $('#dlg-post-share').close());
if ($('#pdet-x')) $('#pdet-x').addEventListener('click', () => $('#dlg-post-detail').close());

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
  <symbol id="i-chevron" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></symbol>
  <symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></symbol>
  <symbol id="i-down" viewBox="0 0 24 24"><path d="M12 5v14M5 12l7 7 7-7"/></symbol>
  <symbol id="i-cam" viewBox="0 0 24 24"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></symbol>
  <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
  <symbol id="i-chat" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.3-4.4A8 8 0 1 1 21 12z"/><circle cx="8.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="12" r="1" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17.2 14.5c2.6.1 4.4 1.9 4.9 4.5"/></symbol>
  <symbol id="i-verified" viewBox="0 0 24 24"><path d="M12.00 1.70 L15.33 3.96 L19.28 4.72 L20.04 8.67 L22.30 12.00 L20.04 15.33 L19.28 19.28 L15.33 20.04 L12.00 22.30 L8.67 20.04 L4.72 19.28 L3.96 15.33 L1.70 12.00 L3.96 8.67 L4.72 4.72 L8.67 3.96Z" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/><path d="M8.1 12.4l2.7 2.7 5.2-5.6" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></symbol>
  <symbol id="i-image" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3L16 12l4 4"/></symbol>
  <symbol id="i-more" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-reply" viewBox="0 0 24 24"><path d="M9 17l-5-5 5-5"/><path d="M4 12h11a5 5 0 0 1 5 5v2"/></symbol>
  <symbol id="i-edit" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></symbol>
  <symbol id="i-compose" viewBox="0 0 24 24"><path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></symbol>
  <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></symbol>
  <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></symbol>
  <symbol id="i-eye-off" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.5 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="m1 1 22 22"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></symbol>
  <symbol id="i-pin" viewBox="0 0 24 24"><path d="M15 4.5l-4 4L7 10l-1.5 1.5 7 7L14 17l1.5-4 4-4M9 15l-4.5 4.5M14.5 4L20 9.5"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="i-plus-box" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8v8M8 12h8"/></symbol>
  <symbol id="i-bookmark" viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></symbol>
  <symbol id="i-repost" viewBox="0 0 24 24"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></symbol>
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
  <symbol id="i-home" viewBox="0 0 24 24"><path d="M3.5 10.2 12 3.2l8.5 7V19.2a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6Z"/><path d="M9.5 20.8v-6.6a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2v6.6"/></symbol>
  <symbol id="i-send" viewBox="0 0 24 24"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></symbol>
  <symbol id="i-grid" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></symbol>
  <symbol id="i-feed" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-menu" viewBox="0 0 24 24"><line x1="4" y1="7" x2="20" y2="7" strokeWidth="2.2"/><line x1="4" y1="12" x2="20" y2="12" strokeWidth="2.2"/><line x1="4" y1="17" x2="20" y2="17" strokeWidth="2.2"/></symbol>
  <symbol id="i-location" viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></symbol>
  <symbol id="i-link" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></symbol>
  <symbol id="i-phone" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></symbol>
  <symbol id="i-video" viewBox="0 0 24 24"><path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="3"/></symbol>
  <symbol id="i-palette" viewBox="0 0 24 24"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.43-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.12a1.64 1.64 0 0 1 1.67-1.67h1.99c3.05 0 5.55-2.5 5.55-5.55C21.97 5.81 17.46 2 12 2z"/></symbol>
  <symbol id="i-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></symbol>
  <symbol id="i-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></symbol>
  <symbol id="i-database" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></symbol>
  <symbol id="i-ban" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></symbol>
  <symbol id="i-hash" viewBox="0 0 24 24"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></symbol>
  <symbol id="i-smile" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></symbol>
  <symbol id="i-nfc" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="10" r="2.5"/><path d="M7.5 16.5c1.2-1.8 2.8-2.7 4.5-2.7s3.3.9 4.5 2.7"/></symbol>
</defs></svg>

<div id="boot"><div className="boot-inner"><img className="mark" alt="" src="/logo.png?v=4" /><div className="boot-word">Cognito</div><div className="boot-tag">Connect · Share · Explore</div></div></div>


<main id="auth" hidden>
  <div id="auth-box">
    <div className="auth-brand">
      <img className="mark" alt="Cognito" src="/logo.png?v=4" />
      <h1 id="auth-h1">Cognito</h1>
      <p id="auth-sub">Connect • Share • Explore</p>
    </div>

    <div className="auth-tabs" id="auth-tabs" hidden>
      <button type="button" id="tab-login" className="on">Sign In</button>
      <button type="button" id="tab-register">Create Account</button>
    </div>

    <div id="welcome" className="panel" hidden>
      <button className="btn primary auth-submit-btn" id="wl-start" type="button">Get Started →</button>
      <button className="btn outline auth-submit-btn" id="wl-create" type="button">Create Account</button>
      <p className="alt">Already have an account? <button className="link" id="wl-login" type="button">Log In</button></p>
    </div>

    <form id="login" className="panel" noValidate>
      <div className="inp-wrap"><svg className="ic"><use href="#i-mail"/></svg><input id="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="off" spellCheck="false" placeholder="Email address" aria-label="Email address" /></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="pass" type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" /><button type="button" className="pw-eye" data-for="pass" aria-label="Show password"><svg className="ic"><use href="#i-eye"/></svg></button></div>
      <p className="status bad" id="auth-err" role="alert"></p>
      <div className="auth-forgot-row"><button className="link" id="forgot" type="button">Forgot password?</button></div>
      <button className="btn primary auth-submit-btn" id="auth-btn" type="submit">Log In</button>
      <div className="auth-or"><span>or continue with</span></div>
      <div className="auth-social">
        <button type="button" className="soc-btn" id="soc-google" aria-label="Continue with Google"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9a6 6 0 1 1 0-12c1.9 0 3.1.8 3.8 1.5l2.6-2.5A9.6 9.6 0 0 0 12 2.4a9.6 9.6 0 1 0 0 19.2c5.5 0 9.2-3.9 9.2-9.3 0-.6-.1-1.1-.2-1.6z"/></svg></button>
        <button type="button" className="soc-btn" id="soc-apple" aria-label="Continue with Apple"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5a4.3 4.3 0 0 0-3.4-1.8c-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8a4.5 4.5 0 0 0-3.8 2.3c-1.6 2.8-.4 7 1.2 9.2.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.8-2.2a9.7 9.7 0 0 0 1.3-2.6 4 4 0 0 1-2.5-3.8zM14.1 6a3.9 3.9 0 0 0 .9-2.8 4 4 0 0 0-2.6 1.4 3.7 3.7 0 0 0-.9 2.7 3.3 3.3 0 0 0 2.6-1.3z"/></svg></button>
        <button type="button" className="soc-btn" id="soc-email" aria-label="Continue with Email"><svg className="ic"><use href="#i-mail"/></svg></button>
      </div>
      <p className="alt">Don’t have an account? <button className="link" id="go-register" type="button">Sign Up</button></p>
    </form>

    <form id="register" className="panel" noValidate hidden>
      <div className="inp-wrap"><svg className="ic"><use href="#i-user"/></svg><input id="r-name" autoComplete="name" maxLength="40" placeholder="Full Name" aria-label="Full name" /></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-at"/></svg><input id="r-user" autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength="20" placeholder="username (3–20 chars)" aria-label="Username" /><span id="r-un-badge" className="un-live-badge" hidden></span></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-mail"/></svg><input id="r-email" type="email" autoComplete="email" inputMode="email" autoCapitalize="off" spellCheck="false" placeholder="Email address" aria-label="Email address" /></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="r-pass" type="password" autoComplete="new-password" placeholder="Password (at least 8 chars)" aria-label="Password" /><button type="button" className="pw-eye" data-for="r-pass" aria-label="Show password"><svg className="ic"><use href="#i-eye"/></svg></button></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="r-pass2" type="password" autoComplete="new-password" placeholder="Confirm password" aria-label="Confirm password" /><button type="button" className="pw-eye" data-for="r-pass2" aria-label="Show password"><svg className="ic"><use href="#i-eye"/></svg></button></div>
      <p className="status bad" id="r-err" role="alert"></p>
      <button className="btn primary auth-submit-btn" id="r-btn" type="submit">Sign Up</button>
      <p className="auth-terms">By continuing, you agree to our<br/><a href="#terms" className="link">Terms &amp; Privacy Policy</a></p>
      <p className="alt">Already have an account? <button className="link" id="go-login" type="button">Log In</button></p>
    </form>

    <form id="gate" className="panel" noValidate hidden>
      <h1 style={{ fontSize: '21px', textAlign: 'center' }}>Complete your profile</h1>
      <p className="sub" style={{ textAlign: 'center' }}>Choose your display name and unique @username.</p>
      <div className="inp-wrap"><svg className="ic"><use href="#i-user"/></svg><input id="g-name" autoComplete="name" maxLength="40" placeholder="Your full name" aria-label="Your name" /></div>
      <div className="inp-wrap"><svg className="ic"><use href="#i-at"/></svg><input id="g-user" autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength="20" placeholder="Username (e.g. hrithik)" aria-label="Username" /></div>
      <p className="status" id="g-msg" role="alert"></p>
      <button className="btn primary auth-submit-btn" id="g-btn" type="submit">Continue</button>
      <button className="link" id="g-out" type="button" style={{ alignSelf: 'center' }}>Use a different account</button>
    </form>

  </div>
</main>


<div id="app" hidden data-view="list">
  <nav id="nav" aria-label="Main">
    <button className="tab on" id="t-home" data-t="home" type="button" aria-label="Home"><svg className="ic"><use href="#i-home"/></svg></button>
    <button className="tab" id="t-search" data-t="search" type="button" aria-label="Explore"><svg className="ic"><use href="#i-search"/></svg><b className="tbadge" id="tb-people" hidden></b></button>
    <button className="tab" id="t-create" data-t="create" type="button" aria-label="Create Post"><svg className="ic"><use href="#i-plus-box"/></svg></button>
    <button className="tab" id="t-chats" data-t="chats" type="button" aria-label="Messages"><svg className="ic"><use href="#i-chat"/></svg><b className="tbadge" id="tb-chats" hidden></b></button>
    <button className="tab" id="b-me" data-t="me" type="button" aria-label="Your profile"><svg className="ic"><use href="#i-user"/></svg></button>
  </nav>

  <aside id="side">

    {/* ── 1. HOME SCREEN (28029.png Phone 2) ── */}
    <section id="v-home" className="page">
      <header className="bar cognito-home-bar">
        <div className="cog-brand"><img className="mark" alt="Cognito" src="/logo.png?v=4" /><span>Cognito</span></div>
        <div className="cognito-top-actions">
          <button className="cognito-icon-btn" id="home-new-post-btn" type="button" title="Create Post" aria-label="Create Post">
            <svg className="ic"><use href="#i-plus-box"/></svg>
          </button>
          <button className="cognito-icon-btn" id="home-notif-btn" type="button" title="Notifications" aria-label="Notifications">
            <svg className="ic"><use href="#i-bell"/></svg>
            <b className="cognito-notif-dot" id="home-notif-badge" hidden></b>
          </button>
        </div>
      </header>
      <div className="cognito-feed-tabs">
        <button type="button" className="cognito-feed-tab on" id="home-tab-foryou">For You</button>
        <button type="button" className="cognito-feed-tab" id="home-tab-following">Following</button>
      </div>
      <div className="scroll" style={{ paddingBottom: '100px' }}>
        <div id="strip" aria-label="Stories and status updates"></div>
        <div id="home-feed-list" className="ig-feed-wrap"></div>
      </div>
    </section>

    {/* ── 2. MESSAGES SCREEN (28029.png Phone 4) ── */}
    <section id="v-list" className="page" hidden>
      <header className="bar">
        <h1>Messages</h1>
        <button className="cognito-icon-btn" id="chat-new-grp-btn" type="button" title="New Group / Compose" aria-label="New Group">
          <svg className="ic"><use href="#i-compose"/></svg>
        </button>
      </header>
      <div id="chat-searchrow" className="ios26-search">
        <svg className="ic search-ic"><use href="#i-search"/></svg>
        <input id="chat-q" type="search" placeholder="Search conversations..." autoComplete="off" autoCapitalize="off" spellCheck="false" aria-label="Search conversations" />
        <button type="button" id="chat-q-clear" className="ios26-clear" hidden aria-label="Clear search">✕</button>
      </div>
      <div className="cognito-pills-row" id="msg-chips-row">
        <button type="button" className="cognito-pill-chip on" id="msg-chip-all" data-mc="all">All</button>
        <button type="button" className="cognito-pill-chip" id="msg-chip-unread" data-mc="unread">Unread</button>
        <button type="button" className="cognito-pill-chip" id="msg-chip-groups" data-mc="groups">Groups</button>
      </div>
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

    {/* ── 3. EXPLORE / SEARCH SCREEN (28029.png Phone 3) ── */}
    <section id="v-search" className="page" hidden>
      <header className="bar"><h1>Explore</h1></header>
      <div id="searchrow" className="ios26-search">
        <svg className="ic search-ic"><use href="#i-search"/></svg>
        <input id="q" type="search" placeholder="Search people, posts, or topics..." autoComplete="off" autoCapitalize="off" spellCheck="false" aria-label="Search people, posts, or topics" />
        <button type="button" id="q-clear" className="ios26-clear" hidden aria-label="Clear search">✕</button>
      </div>
      <div className="cognito-pills-row" id="explore-chips-row">
        <button type="button" className="cognito-pill-chip on" data-ec="foryou">For You</button>
        <button type="button" className="cognito-pill-chip" data-ec="trending">Trending</button>
        <button type="button" className="cognito-pill-chip" data-ec="tech">Tech</button>
        <button type="button" className="cognito-pill-chip" data-ec="finance">Finance</button>
      </div>
      <div className="scroll" style={{ paddingBottom: '100px' }}>
        <div id="explore-grid-box"></div>
        <div id="results"></div>
      </div>
    </section>

    {/* Hidden People section kept for backward compatibility */}
    <section id="v-people" className="page" hidden>
      <button type="button" id="people-grp-btn" hidden></button>
      <input id="fr-q" type="search" hidden />
      <button type="button" id="fr-q-clear" hidden></button>
      <div id="req-block" hidden><span id="rq-n"></span><div id="req-list"></div></div>
      <span id="fr-n" hidden></span>
      <div id="fr-list" hidden></div>
      <div id="fr-empty" hidden></div>
    </section>

    {/* ── 4. PROFILE SCREEN (28029.png Phone 5) ── */}
    <section id="v-profile" className="page" hidden>
      <div className="scroll" style={{ paddingBottom: '108px' }}>
        <div className="cognito-profile-banner">
          <div className="cognito-banner-topbar">
            <span id="pf-top-un" className="cognito-banner-handle"></span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <button className="cognito-banner-ic-btn" id="pf-open-settings-btn" type="button" title="Settings" aria-label="Open Settings">
                <svg className="ic" style={{ transform: 'rotate(90deg)' }}><use href="#i-more"/></svg>
              </button>
            </div>
          </div>
        </div>

        <div className="cognito-profile-body">
          <div className="cognito-profile-av-overlap">
            <button className="avbtn" id="pf-av" aria-label="Change photo">
              <span className="cam"><svg className="ic"><use href="#i-cam"/></svg></span>
            </button>
            <input type="file" id="pf-file" accept="image/*" hidden />
          </div>

          <div className="cognito-profile-identity">
            <div className="pf-name-big" id="pf-title"></div>
            <div className="pf-hero-un" id="pf-hero-un" hidden></div>
            <div id="pf-bio-display" className="ig-bio-text"></div>

            <div id="pf-bio-edit-wrap" className="ig-bio-edit-wrap" hidden>
              <textarea id="pf-bio-in" rows="2" maxLength="160" placeholder="Write a bio (up to 160 chars)…"></textarea>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', gap: '10px' }}>
                  <button className="link" id="pf-change" type="button">Change photo</button>
                  <button className="link danger" id="pf-remove" type="button" hidden>Remove photo</button>
                </div>
                <div style={{ display: 'inline-flex', gap: '8px' }}>
                  <button type="button" className="btn" id="pf-bio-cancel" style={{ height: '34px', padding: '0 12px', fontSize: '12.5px' }}>Cancel</button>
                  <button type="button" className="btn primary" id="pf-bio-save" style={{ height: '34px', padding: '0 14px', fontSize: '12.5px' }}>Save</button>
                </div>
              </div>
            </div>

            <div className="cognito-profile-meta-row">
              <span className="cognito-meta-item"><svg className="ic"><use href="#i-location"/></svg><span>India</span></span>
              <span className="cognito-meta-item link"><svg className="ic"><use href="#i-link"/></svg><span id="pf-web-link">cognito.in/me</span></span>
            </div>
          </div>

          <div className="cognito-stats-bar">
            <div className="cognito-stat-col">
              <strong id="my-stat-posts">0</strong>
              <span>Posts</span>
            </div>
            <div className="cognito-stat-div"></div>
            <button type="button" className="cognito-stat-col clickable" id="my-stat-followers-btn">
              <strong id="my-stat-followers">0</strong>
              <span>Followers</span>
            </button>
            <div className="cognito-stat-div"></div>
            <button type="button" className="cognito-stat-col clickable" id="my-stat-following-btn">
              <strong id="my-stat-following">0</strong>
              <span>Following</span>
            </button>
          </div>

          <div className="cognito-profile-actions-row">
            <button type="button" className="cognito-edit-pf-btn" id="pf-edit-bio-btn">Edit Profile</button>
            <button type="button" className="cognito-sq-ic-btn" id="pf-connect-btn" title="Nearby Connect (NFC Radar)" aria-label="Nearby Connect">
              <svg className="ic"><use href="#i-nfc"/></svg>
            </button>
          </div>

          <div className="cognito-profile-tabs" id="my-posts-view-toggle">
            <button type="button" className="cognito-pf-tab on" id="my-view-grid" aria-label="Grid"><svg className="ic"><use href="#i-grid"/></svg></button>
            <button type="button" className="cognito-pf-tab" id="my-view-feed" aria-label="Posts"><svg className="ic"><use href="#i-feed"/></svg></button>
            <button type="button" className="cognito-pf-tab" id="my-view-saved" aria-label="Saved"><svg className="ic"><use href="#i-bookmark"/></svg></button>
          </div>

          <div id="my-posts-box"></div>
        </div>
      </div>
    </section>

    {/* ── 5. SETTINGS SCREEN (28033.png Phone 1) ── */}
    <section id="v-settings" className="page" hidden>
      <header className="bar cognito-sub-topbar">
        <button type="button" className="cognito-icon-btn" id="settings-back-btn" aria-label="Back to Profile">
          <svg className="ic"><use href="#i-back"/></svg>
        </button>
        <h1 className="cognito-sub-title">Settings</h1>
        <button className="cognito-icon-btn" id="theme-btn" type="button" title="Switch theme" aria-label="Switch theme">
          <svg className="ic" id="theme-ic"><use href="#i-moon"/></svg>
        </button>
      </header>
      <div className="pad scroll" style={{ paddingBottom: '110px' }}>
        <div className="cognito-st-profile-row" id="st-profile-card">
          <div id="st-pf-av"></div>
          <div className="cognito-st-pf-info">
            <div className="cognito-st-pf-name" id="st-pf-name"></div>
            <div className="cognito-st-pf-un" id="st-pf-un">@username</div>
          </div>
          <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
        </div>

        <div className="cognito-st-card">
          {/* 1. Account */}
          <button type="button" className="cognito-st-item" id="st-row-account">
            <span className="cognito-st-ic"><svg className="ic"><use href="#i-user"/></svg></span>
            <span className="cognito-st-txt">
              <strong>Account</strong>
              <small>Profile, username, email, password</small>
            </span>
            <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
          </button>
          <div className="cognito-st-drawer" id="st-account-drawer" hidden>
            <label className="field"><span>Name</span><input id="pf-name" maxLength="40" autoComplete="name" placeholder="Your name" /><button className="btn primary" id="pf-save" type="button" hidden>Save</button></label>
            <div className="field"><span>Username</span><div className="val" id="pf-un"></div><button className="btn" id="pf-un-btn" type="button">Change</button></div>
            <div className="field"><span>Email</span><div className="val" id="pf-email"></div><button className="btn" id="pf-em-btn" type="button">Change</button></div>
            <button className="row-btn" id="pf-reset" type="button"><span>Send password reset email</span></button>
            <button className="row-btn danger" id="pf-del" type="button"><span>Delete account</span><small>Permanent</small></button>
          </div>

          {/* 2. Privacy & Security */}
          <button type="button" className="cognito-st-item" id="st-row-privacy">
            <span className="cognito-st-ic"><svg className="ic"><use href="#i-shield"/></svg></span>
            <span className="cognito-st-txt">
              <strong>Privacy &amp; Security</strong>
              <small>Who can see your content, blocked users</small>
            </span>
            <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
          </button>
          <div className="cognito-st-drawer" id="st-privacy-drawer" hidden>
            <label className="field sel2"><span>Last seen &amp; online</span><select id="pf-seen"><option value="everyone">Everyone</option><option value="contacts">Followers</option><option value="nobody">Only me</option></select></label>
            <label className="field sel2"><span>Profile photo</span><select id="pf-photo"><option value="everyone">Everyone</option><option value="contacts">Followers</option><option value="nobody">Only me</option></select></label>
            <button className="row-btn" id="pf-blocked" type="button"><span>Blocked users</span><small id="pf-blocked-n">None</small></button>
          </div>

          {/* 3. Notifications */}
          <button type="button" className="cognito-st-item" id="st-row-notifs">
            <span className="cognito-st-ic"><svg className="ic"><use href="#i-bell"/></svg></span>
            <span className="cognito-st-txt">
              <strong>Notifications</strong>
              <small>Push, chat, likes, mentions</small>
            </span>
            <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
          </button>
          <div className="cognito-st-drawer" id="st-notifs-drawer" hidden>
            <label className="toggle"><span>Message sound<small>Play a tone for incoming messages</small></span><input type="checkbox" id="pf-sound" /><i></i></label>
          </div>

          {/* 4. Appearance */}
          <button type="button" className="cognito-st-item" id="st-row-appearance">
            <span className="cognito-st-ic"><svg className="ic"><use href="#i-moon"/></svg></span>
            <span className="cognito-st-txt">
              <strong>Appearance</strong>
              <small>Theme, dark mode, accent color</small>
            </span>
            <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
          </button>

          {/* 5. Data & Storage */}
          <button type="button" className="cognito-st-item" id="st-row-storage">
            <span className="cognito-st-ic"><svg className="ic"><use href="#i-database"/></svg></span>
            <span className="cognito-st-txt">
              <strong>Data &amp; Storage</strong>
              <small>Media, cache, downloads</small>
            </span>
            <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
          </button>
          <div className="cognito-st-drawer" id="st-storage-drawer" hidden>
            <div className="field" id="pf-check-update" style={{ cursor: 'pointer' }}>
              <div style={{ flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '14.5px', fontWeight: '500', color: 'var(--text)' }}>App updates</span>
                <small id="pf-update-sub" style={{ fontSize: '12px', color: 'var(--muted)' }}>Version 3.5.0 · Up to date</small>
              </div>
              <button className="btn" id="pf-update-pill" type="button">Check</button>
            </div>
          </div>

          {/* 6. Language & Nearby Connect */}
          <button type="button" className="cognito-st-item" id="st-row-language">
            <span className="cognito-st-ic"><svg className="ic"><use href="#i-globe"/></svg></span>
            <span className="cognito-st-txt">
              <strong>Language &amp; Nearby Connect</strong>
              <small>App language (English) · NFC Radar</small>
            </span>
            <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
          </button>
          <div id="pf-namedrop-row" hidden><button id="pf-namedrop-btn" type="button"></button></div>

          {/* 7. Help & Support */}
          <button type="button" className="cognito-st-item" id="st-row-help">
            <span className="cognito-st-ic"><svg className="ic"><use href="#i-help"/></svg></span>
            <span className="cognito-st-txt">
              <strong>Help &amp; Support</strong>
              <small>FAQs, contact us, report a problem</small>
            </span>
            <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
          </button>
          <div className="cognito-st-drawer" id="st-help-drawer" hidden>
            <div id="pf-admin-hdr" hidden></div>
            <div id="pf-admin" hidden>
              <button className="row-btn" id="pf-bg" type="button"><span>Manage users &amp; badges</span><small>Admin</small></button>
              <button className="row-btn" id="pf-admin-update" type="button"><span>Push app update (APK)</span><small>OTA Updater</small></button>
            </div>
          </div>

          {/* 8. About Cognito */}
          <button type="button" className="cognito-st-item" id="st-row-about">
            <span className="cognito-st-ic"><img src="/logo.png?v=4" alt="" style={{ width: '24px', height: '16px', objectFit: 'contain' }} /></span>
            <span className="cognito-st-txt">
              <strong>About Cognito</strong>
              <small>App version, terms, privacy policy</small>
            </span>
            <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
          </button>
        </div>

        <button className="cognito-logout-btn" id="pf-out" type="button">
          <svg className="ic"><use href="#i-logout"/></svg>
          <span>Log Out</span>
        </button>
      </div>
    </section>

    {/* ── 6. NOTIFICATIONS SCREEN (28033.png Phone 4) ── */}
    <section id="v-notifications" className="page" hidden>
      <header className="bar cognito-sub-topbar">
        <button type="button" className="cognito-icon-btn" id="notif-back-btn" aria-label="Back">
          <svg className="ic"><use href="#i-back"/></svg>
        </button>
        <h1 className="cognito-sub-title">Notifications</h1>
        <button type="button" className="cognito-icon-btn" aria-label="More">
          <svg className="ic" style={{ transform: 'rotate(90deg)' }}><use href="#i-more"/></svg>
        </button>
      </header>
      <div className="cognito-pills-row">
        <button type="button" className="cognito-pill-chip on" data-nf="all">All</button>
        <button type="button" className="cognito-pill-chip" data-nf="likes">Likes</button>
        <button type="button" className="cognito-pill-chip" data-nf="comments">Comments</button>
        <button type="button" className="cognito-pill-chip" data-nf="mentions">Mentions</button>
      </div>
      <div id="notif-list-box" className="scroll" style={{ padding: '6px 14px 104px' }}></div>
    </section>

  </aside>

  {/* ── APPLE iMESSAGE CONVERSATION VIEW (#conv) — KEPT 100% INTACT ── */}
  <section id="chat">
    <div id="chat-empty">
      <img className="mark" alt="" src="/logo.png?v=4" />
      <strong data-app="">Cognito</strong>
      <span>Select a conversation to start messaging.</span>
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
          <button className="chat-call-btn" id="c-call-audio" type="button" title="Voice Call" aria-label="Voice Call"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></button>
          <button className="chat-call-btn" id="c-call-video" type="button" title="Video Call" aria-label="Video Call"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="3"/></svg></button>
        </div>
      </header>
      <div id="chat-dropdown" className="app-dropdown" role="menu" hidden>
        <button className="dd-item" id="cm-pin" type="button"><span>Pin chat</span><svg className="ic"><use href="#i-pin"/></svg></button>
        <button className="dd-item" id="cm-ttl" hidden type="button"><span>Disappearing messages: Off</span><span className="dd-ic">Off</span></button>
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
        <div id="ttl-note" hidden></div>
        <div id="more-wrap" hidden><button id="more" type="button">Load earlier messages</button></div>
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
        <input type="file" id="img-file" accept="image/*" hidden />
        <textarea id="in" rows="1" placeholder="Message…" maxLength="4000" aria-label="Message" enterKeyHint="enter"></textarea>
        <button className="send" id="send" type="button" aria-label="Send" disabled hidden><svg className="ic"><use href="#i-up"/></svg></button>
        <button id="send-heart" type="button" aria-label="Send purple heart">💜</button>
      </footer>
    </div>
  </section>

  {/* ── 7. CHAT SETTINGS SCREEN (28033.png Phone 2) ── */}
  <section id="v-user-profile" hidden aria-label="Chat Settings">
    <header className="up-topbar">
      <button type="button" className="cognito-icon-btn" id="up-back" aria-label="Back"><svg className="ic"><use href="#i-back"/></svg></button>
      <span className="up-topbar-title">Chat Settings</span>
      <span style={{ width: '38px' }}></span>
    </header>
    <div className="up-hero">
      <div className="up-av-wrap" id="up-av-wrap"></div>
      <div className="up-name" id="up-name" style={{ cursor: 'pointer' }}></div>
      <div className="up-un" id="up-un" style={{ cursor: 'pointer' }}></div>
      <div className="up-seen-pill" id="up-seen-pill"></div>
    </div>

    <div className="cognito-cs-actions">
      <button type="button" className="cognito-cs-circle-btn" id="up-call-audio">
        <span className="cognito-cs-circle"><svg className="ic"><use href="#i-phone"/></svg></span>
        <span>Audio</span>
      </button>
      <button type="button" className="cognito-cs-circle-btn" id="up-call-video">
        <span className="cognito-cs-circle"><svg className="ic"><use href="#i-video"/></svg></span>
        <span>Video</span>
      </button>
      <button type="button" className="cognito-cs-circle-btn" id="up-open-feed-profile-card">
        <span className="cognito-cs-circle"><svg className="ic"><use href="#i-user"/></svg></span>
        <span>Profile</span>
      </button>
    </div>

    <div hidden>
      <button type="button" id="up-tile-msg"></button>
      <button type="button" id="up-tile-pin"></button>
      <button type="button" id="up-tile-ttl"></button>
    </div>

    <div className="up-card cognito-cs-card">
      <div className="cognito-cs-card-hdr">Customize Chat</div>
      <button type="button" className="up-opt-row" id="up-chat-theme-row">
        <svg className="ic"><use href="#i-image"/></svg>
        <span className="up-opt-body"><span className="up-opt-title">Chat Theme</span></span>
        <span className="cognito-theme-swatch"></span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <button type="button" className="up-opt-row" id="up-chat-wall-row">
        <svg className="ic"><use href="#i-image"/></svg>
        <span className="up-opt-body"><span className="up-opt-title">Wallpaper</span></span>
        <span className="cognito-wall-swatch"></span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <button type="button" className="up-opt-row" id="up-chat-color-row">
        <svg className="ic"><use href="#i-palette"/></svg>
        <span className="up-opt-body"><span className="up-opt-title">Chat Color</span></span>
        <span className="cognito-color-dot"></span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
    </div>

    <div className="up-card cognito-cs-card">
      <label className="toggle up-opt-row">
        <svg className="ic"><use href="#i-bell"/></svg>
        <span className="up-opt-body"><span className="up-opt-title">Mute Notifications</span></span>
        <input type="checkbox" id="up-mute-cb" /><i></i>
      </label>
      <button type="button" className="up-opt-row" id="up-tile-photo">
        <svg className="ic"><use href="#i-image"/></svg>
        <span className="up-opt-body"><span className="up-opt-title">Media, Links &amp; Docs</span></span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <label className="toggle up-opt-row" id="up-opt-pin-row">
        <svg className="ic"><use href="#i-pin"/></svg>
        <span className="up-opt-body"><span className="up-opt-title">Pinned Conversation</span></span>
        <input type="checkbox" id="up-opt-pin-cb" /><i></i>
      </label>
      <label className="toggle up-opt-row" id="up-opt-ttl-row" hidden>
        <span id="up-opt-ttl-sub"></span>
        <input type="checkbox" id="up-opt-ttl-cb" /><i></i>
      </label>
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

    <div className="up-card cognito-cs-card">
      <div className="up-card-pad">
        <div className="up-card-hdr"><span>FOLLOW STATUS</span></div>
        <div className="up-conn-btns" id="up-conn-btns"></div>
      </div>
    </div>

    <div className="up-card cognito-cs-card">
      <button type="button" className="up-opt-row" id="up-opt-block-row">
        <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-ban"/></svg>
        <span className="up-opt-title" id="up-opt-block-lbl" style={{ color: 'var(--danger)' }}>Block User</span>
      </button>
      <button type="button" className="up-opt-row" id="up-opt-del-row">
        <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-trash"/></svg>
        <span className="up-opt-title" style={{ color: 'var(--danger)' }}>Clear Chat</span>
      </button>
    </div>
  </section>

  {/* ── 8. PEER PROFILE SCREEN (#v-feed-profile — 28029.png Phone 5) ── */}
  <section id="v-feed-profile" hidden aria-label="User Profile">
    <div className="scroll" style={{ width: '100%', maxWidth: '540px', margin: '0 auto', paddingBottom: '96px' }}>
      <div className="cognito-profile-banner">
        <div className="cognito-banner-topbar">
          <button type="button" className="cognito-banner-ic-btn" id="fp-back" aria-label="Back">
            <svg className="ic"><use href="#i-back"/></svg>
          </button>
          <span className="cognito-banner-handle" id="fp-top-un">Profile</span>
          <span style={{ width: '36px' }}></span>
        </div>
      </div>

      <div className="cognito-profile-body">
        <div className="cognito-profile-av-overlap" id="fp-av-wrap"></div>

        <div className="cognito-profile-identity">
          <div className="pf-name-big" id="fp-name"></div>
          <div className="pf-hero-un" id="fp-un"></div>
          <div id="fp-bio" className="ig-bio-text" hidden></div>
        </div>

        <div className="cognito-stats-bar">
          <div className="cognito-stat-col">
            <strong id="fp-stat-posts">0</strong>
            <span>Posts</span>
          </div>
          <div className="cognito-stat-div"></div>
          <button type="button" className="cognito-stat-col clickable" id="fp-stat-followers-btn">
            <strong id="fp-stat-followers">0</strong>
            <span>Followers</span>
          </button>
          <div className="cognito-stat-div"></div>
          <button type="button" className="cognito-stat-col clickable" id="fp-stat-following-btn">
            <strong id="fp-stat-following">0</strong>
            <span>Following</span>
          </button>
        </div>

        <div className="cognito-profile-actions-row" id="fp-actions"></div>

        <div className="cognito-profile-tabs">
          <button type="button" className="cognito-pf-tab on" id="fp-view-grid" aria-label="Grid"><svg className="ic"><use href="#i-grid"/></svg></button>
          <button type="button" className="cognito-pf-tab" id="fp-view-feed" aria-label="Posts"><svg className="ic"><use href="#i-feed"/></svg></button>
        </div>

        <div id="fp-posts-box"></div>
      </div>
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
      <button type="button" className="up-tile" id="gp-tile-ttl" hidden><svg className="ic"><use href="#i-clock"/></svg><span>24h off</span></button>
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
      <label className="toggle up-opt-row" id="gp-opt-ttl-row" hidden>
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

<dialog id="dlg-msg" aria-label="Unsend message">
  <div className="dlg-h"><h2>Unsend message?</h2></div>
  <div className="dlg-b">
    <button className="btn warn" id="dm-all" type="button">Unsend</button>
    <button className="btn" id="dm-me" type="button" hidden>Remove</button>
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
  <div className="dlg-b">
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
    <div className="dlg-act">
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
    </div>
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
  <footer id="stv-foot">
    <button type="button" id="stv-viewers-btn" className="stv-mine-activity-pill" hidden>
      <svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-eye"/></svg>
      <span id="stv-viewers-cnt">0 views</span>
      <svg className="ic" style={{ width: '16px', height: '16px', opacity: '0.8' }}><use href="#i-up"/></svg>
    </button>
    <div id="stv-peer-bar" className="stv-peer-bar" hidden>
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
          <button type="button" className="call-big-circle decline" id="call-decline-btn" aria-label="Decline"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: 'rotate(135deg)' }}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></button>
          <span style={{ fontSize: '13px', fontWeight: '600' }}>Decline</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <button type="button" className="call-big-circle accept" id="call-accept-btn" aria-label="Accept"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></button>
          <span style={{ fontSize: '13px', fontWeight: '600' }}>Accept</span>
        </div>
      </div>
      <div className="call-controls-pill" id="call-active-bar" hidden>
        <button type="button" className="call-ctrl-btn" id="call-mic-btn"><span className="call-ctrl-circle"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/></svg></span><span id="call-mic-lbl">Mic</span></button>
        <button type="button" className="call-ctrl-btn on" id="call-spk-btn"><span className="call-ctrl-circle"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg></span><span>Speaker</span></button>
        <button type="button" className="call-ctrl-btn" id="call-cam-btn" hidden><span className="call-ctrl-circle"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="3"/></svg></span><span>Video</span></button>
        <button type="button" className="call-ctrl-btn" id="call-flip-btn" hidden><span className="call-ctrl-circle"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-15.5-6.2L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.2L21 16"/><path d="M16 16h5v5"/></svg></span><span>Flip</span></button>
        <button type="button" className="call-ctrl-btn end" id="call-end-btn"><span className="call-ctrl-circle"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: 'rotate(135deg)' }}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></span><span>End</span></button>
      </div>
    </div>
  </div>
</dialog>

{/* ── NFC / AIRDROP RADAR CONNECT MODAL (#dlg-namedrop) — KEPT 100% INTACT ── */}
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

<dialog id="dlg-follow-list" aria-label="Followers and Following">
  <div className="dlg-h">
    <h2>Connections</h2>
    <button className="icon" id="fl-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div className="ig-view-toggle-bar" style={{ margin: '0 14px 8px' }}>
    <button type="button" className="ig-view-tab on" id="fl-tab-followers">Followers (0)</button>
    <button type="button" className="ig-view-tab" id="fl-tab-following">Following (0)</button>
  </div>
  <div id="fl-list" className="scroll" style={{ maxHeight: '360px', padding: '6px 12px 14px', display: 'flex', flexDirection: 'column', gap: '6px' }}></div>
</dialog>

{/* ── 9. CREATE POST SCREEN / MODAL (#dlg-post-create — 28033.png Phone 3) ── */}
<dialog id="dlg-post-create" aria-label="Create Post" className="cognito-full-sheet">
  <div className="cognito-pc-topbar">
    <button className="cognito-icon-btn" id="pc-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-back"/></svg></button>
    <h2>Create Post</h2>
    <button className="cognito-post-pill-btn" id="pc-submit" type="button" disabled>Post</button>
    <button id="pc-cancel" type="button" hidden></button>
  </div>
  <div className="dlg-b scroll cognito-pc-body">
    <div className="cognito-pc-author-row">
      <div id="pc-author-av"></div>
      <div className="cognito-pc-author-meta">
        <div className="cognito-pc-author-name" id="pc-author-name"></div>
        <span className="cognito-pc-aud-pill"><svg className="ic" style={{ width: '12px', height: '12px' }}><use href="#i-globe"/></svg> Public ▾</span>
      </div>
    </div>

    <textarea id="pc-caption" rows="3" maxLength="500" placeholder="What’s on your mind?" className="cognito-pc-textarea"></textarea>

    <input type="file" id="pc-file" accept="image/*" hidden />
    <div className="cognito-pc-media-strip">
      <div className="cognito-pc-thumb-tile" id="pc-preview-tile" hidden>
        <img id="pc-img-prev" alt="Post preview" hidden />
        <button type="button" className="cognito-pc-rm-btn" id="pc-remove-img" aria-label="Remove photo">✕</button>
      </div>
      <button type="button" className="cognito-pc-add-tile" id="pc-pick-btn" aria-label="Add photo">
        <span id="pc-pick-placeholder">+</span>
      </button>
    </div>

    <div className="cognito-pc-options">
      <button type="button" className="cognito-pc-opt-row" id="pc-opt-photos">
        <svg className="ic"><use href="#i-image"/></svg>
        <span>Add Photos / Videos</span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <button type="button" className="cognito-pc-opt-row" id="pc-opt-camera">
        <svg className="ic"><use href="#i-cam"/></svg>
        <span>Take a Photo</span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <button type="button" className="cognito-pc-opt-row" id="pc-opt-tag">
        <svg className="ic"><use href="#i-users"/></svg>
        <span>Tag People</span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <button type="button" className="cognito-pc-opt-row" id="pc-opt-loc">
        <svg className="ic"><use href="#i-location"/></svg>
        <span>Add Location</span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <button type="button" className="cognito-pc-opt-row" id="pc-opt-hash">
        <svg className="ic"><use href="#i-hash"/></svg>
        <span>Add Hashtags</span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <button type="button" className="cognito-pc-opt-row" id="pc-opt-feel">
        <svg className="ic"><use href="#i-smile"/></svg>
        <span>Add Feeling / Activity</span>
        <svg className="ic cognito-chev"><use href="#i-chevron"/></svg>
      </button>
      <div className="cognito-pc-opt-row">
        <svg className="ic"><use href="#i-users"/></svg>
        <span>Audience</span>
        <span style={{ color: 'var(--muted)', fontSize: '13.5px', fontWeight: '500' }}>Public ▾</span>
      </div>
    </div>
  </div>
</dialog>

<dialog id="dlg-post-comments" aria-label="Post Comments">
  <div className="dlg-h">
    <h2>Comments</h2>
    <button className="icon" id="pcm-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div className="dlg-b">
    <div id="pcm-list" className="scroll" style={{ maxHeight: '280px', display: 'flex', flexDirection: 'column', gap: '10px' }}></div>
    <div className="up-cmt-row">
      <input id="pcm-in" maxLength="300" placeholder="Add a comment…" autoComplete="off" />
      <button type="button" className="up-cmt-send" id="pcm-send" aria-label="Send comment"><svg className="ic" style={{ width: '18px', height: '18px' }}><use href="#i-up"/></svg></button>
    </div>
  </div>
</dialog>

<dialog id="dlg-post-share" aria-label="Share Post to DM">
  <div className="dlg-h">
    <h2>Share Post to Chat</h2>
    <button className="icon" id="psh-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div id="psh-list" className="scroll" style={{ maxHeight: '340px', padding: '8px 12px 14px', display: 'flex', flexDirection: 'column', gap: '6px' }}></div>
</dialog>

<dialog id="dlg-post-detail" aria-label="Post">
  <div className="dlg-h">
    <h2>Post</h2>
    <button className="icon" id="pdet-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
  </div>
  <div id="pdet-body" className="scroll" style={{ maxHeight: '76dvh', padding: '8px 10px 14px' }}></div>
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
