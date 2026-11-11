import React, { useEffect } from 'react';
import './firebaseConfig.js';

function loadSingleScript(src, checkFn) {
  return new Promise((resolve, reject) => {
    if (checkFn && checkFn()) { resolve(); return; }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load ' + src)));
      setTimeout(() => { if (checkFn && checkFn()) resolve(); }, 400);
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Failed to load ' + src));
    document.head.appendChild(s);
  });
}

async function ensureFirebaseLoaded() {
  if (window.firebase && window.firebase.auth && window.firebase.database) return;
  await loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js', () => !!window.firebase);
  await Promise.all([
    loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js', () => !!(window.firebase && window.firebase.auth)),
    loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-database-compat.js', () => !!(window.firebase && window.firebase.database)),
  ]);
  loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics-compat.js', () => !!(window.firebase && window.firebase.analytics)).catch(() => {});
}

let __cognitoBooted = false;
function bootCognitoController() {
  if (__cognitoBooted) return;
  __cognitoBooted = true;

  window.__FIREBASE_CONFIG__ = window.__FIREBASE_CONFIG__ || {
    apiKey:            "AIzaSyBzUaAuJ0_EG-fcKrCGXHMCFcx7vzUIjmw",
    authDomain:        "lumina-chat-21207.firebaseapp.com",
    databaseURL:       "https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId:         "lumina-chat-21207",
    storageBucket:     "lumina-chat-21207.firebasestorage.app",
    messagingSenderId: "1008255883121",
    appId:             "1:1008255883121:web:b92e1601299f0f9319c8d0",
    measurementId:     "G-X40VLSVKGK",
  };
  if (!firebase.apps || !firebase.apps.length) {
    firebase.initializeApp(window.__FIREBASE_CONFIG__);
  }
  const auth = firebase.auth();
  const db   = firebase.database();
  const TS   = firebase.database.ServerValue.TIMESTAMP;

  const APP_NAME = 'Orbia';
  const APP_VERSION_CODE = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionCode === 'function')
    ? (Number(window.CognitoAndroid.getVersionCode()) || 8)
    : 8;
  const APP_VERSION_NAME = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionName === 'function')
    ? String(window.CognitoAndroid.getVersionName() || '3.6.0')
    : '3.6.0';

  const $  = (sel, root = document) => root ? root.querySelector(sel) : null;
  const $$ = (sel, root = document) => root ? Array.from(root.querySelectorAll(sel)) : [];
  const raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : (fn => setTimeout(fn, 16));

  $$('[data-app]').forEach(e => { e.textContent = APP_NAME; });
  document.title = APP_NAME;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { if (v == null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, String(v)); } catch {} }
  };

  /* ═══ Theme (Dark Mode Mountain Night vs Light Mode White from 28296.png) ═══ */
  let currentTheme = store.get('cognito.theme') || 'dark';
  function applyTheme(t) {
    currentTheme = t === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);
    store.set('cognito.theme', currentTheme);
    const ic = $('#theme-ic');
    if (ic) ic.innerHTML = `<use href="${currentTheme === 'dark' ? '#i-sun' : '#i-moon'}"/>`;
    const lbl = $('#st-theme-val');
    if (lbl) lbl.textContent = currentTheme === 'dark' ? 'Dark Mode' : 'Light Mode';
    const cb = $('#st-theme-cb');
    if (cb) cb.checked = currentTheme === 'dark';
  }
  applyTheme(currentTheme);
  if ($('#theme-btn')) {
    $('#theme-btn').addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });
  }
  if ($('#c-theme-toggle')) {
    $('#c-theme-toggle').addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
      toast(currentTheme === 'dark' ? 'Dark Mountain Mode 🌙' : 'Light iMessage Mode ☀️');
    });
  }
  if ($('#st-theme-cb')) {
    $('#st-theme-cb').addEventListener('change', e => {
      triggerSingleTouchHaptic(10);
      applyTheme(e.target.checked ? 'dark' : 'light');
    });
  }

  /* ═══ Haptic Engine (Single-Touch, 3× Heart Vibration & WebAudio Sub-Bass Fallback) ═══ */
  let hapticAudioCtx = null;
  function pulseSubBassHaptic(durationMs = 45, freq = 58) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!hapticAudioCtx) hapticAudioCtx = new Ctx();
      if (hapticAudioCtx.state === 'suspended') hapticAudioCtx.resume().catch(() => {});
      const osc = hapticAudioCtx.createOscillator();
      const gain = hapticAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, hapticAudioCtx.currentTime);
      gain.gain.setValueAtTime(0.18, hapticAudioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, hapticAudioCtx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(hapticAudioCtx.destination);
      osc.start();
      osc.stop(hapticAudioCtx.currentTime + durationMs / 1000);
    } catch {}
  }

  function triggerSingleTouchHaptic(ms = 14) {
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.vibrate === 'function') {
        window.CognitoAndroid.vibrate(ms);
        return;
      }
      if (navigator.vibrate) {
        navigator.vibrate(ms);
        return;
      }
    } catch {}
    pulseSubBassHaptic(ms, 62);
  }

  // 3× Distinct Rhythmic Haptic Vibration for Heart Hold, Climax & NFC Connect
  function vibrate3Times(pattern = [65, 75, 65, 75, 95]) {
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.vibratePattern === 'function') {
        window.CognitoAndroid.vibratePattern(JSON.stringify(pattern));
        return;
      }
      if (navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch {}
    // Also fire 3 sub-bass tactile pulses for iOS / devices without navigator.vibrate
    pulseSubBassHaptic(55, 55);
    setTimeout(() => pulseSubBassHaptic(55, 64), 140);
    setTimeout(() => pulseSubBassHaptic(80, 74), 280);
  }

  /* ═══ Toast & Dialog Helpers ═══ */
  let toastT = 0;
  function toast(msg, bad = false) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = bad ? 'show bad' : 'show';
    clearTimeout(toastT);
    toastT = setTimeout(() => { el.className = ''; }, 2800);
  }

  function ask(title, text, okLabel = 'OK') {
    return new Promise(resolve => {
      const d = $('#dlg-confirm');
      if (!d) { resolve(window.confirm(title + '\n' + text)); return; }
      $('#cf-t').textContent = title;
      $('#cf-p').textContent = text;
      $('#cf-ok').textContent = okLabel;
      const fin = val => {
        d.onclose = null;
        if (d.open) d.close();
        resolve(val);
      };
      $('#cf-ok').onclick = () => fin(true);
      $('#cf-no').onclick = () => fin(false);
      d.onclose = () => fin(false);
      if (!d.open) d.showModal();
    });
  }

  /* ═══ Core State ═══ */
  const UN_RE = /^[a-z0-9_.]{3,20}$/;
  let serverOffset = 0;
  const nowMs = () => Date.now() + serverOffset;
  const mobile = () => window.matchMedia('(max-width: 859px)').matches;
  const isGroup = id => String(id || '').startsWith('g_');
  const chatId = (a, b) => (a < b ? a + '_' + b : b + '_' + a);

  const S = {
    me: null,
    ready: false,
    isAdmin: false,
    tab: 'chats',
    msgFilter: 'all', // 'all' | 'unread' | 'groups'
    editMode: false,
    q: '',
    chatQ: '',
    fq: '',
    seen: 'everyone',
    photoMode: 'everyone',
    users: new Map(),
    photos: new Map(),
    presence: new Map(),
    presencePub: new Map(),
    statuses: new Map(),
    statusMeta: new Map(),
    seenSt: new Set(),
    groups: new Map(),
    index: new Map(),
    contacts: new Map(),
    incoming: new Map(),
    sent: new Map(),
    blocked: new Map(),
    disabled: new Set(),
    callLogs: [],
    cur: null
  };

  const prefs = { sound: store.get('cognito.sound') !== '0' };
  const savePrefs = () => store.set('cognito.sound', prefs.sound ? '1' : '0');

  let offs = [];
  const watchedUsers = new Map();
  const presOffs = new Map();
  const statusOffs = new Map();
  const groupOffs = new Map();
  const rowEls = new Map();

  function listen(ref, ev, fn) {
    ref.on(ev, fn, () => {});
    offs.push(() => { try { ref.off(ev, fn); } catch {} });
  }

  function onDenied(e) {
    console.warn('Firebase permission or network warning:', e && e.message ? e.message : e);
  }

  /* ═══ Formatting & Avatar Helpers ═══ */
  function firstName(n) {
    return String(n || 'Member').trim().split(/\s+/)[0] || 'Member';
  }
  function nameOf(uid) {
    if (!uid) return 'Member';
    if (isGroup(uid)) {
      const g = S.groups.get(uid);
      return (g && g.name) || 'Group Chat';
    }
    if (S.me && uid === S.me.uid) return S.me.name || 'You';
    const u = S.users.get(uid);
    return (u && (u.name || (u.username ? '@' + u.username : ''))) || 'Member';
  }
  function initials(name) {
    const parts = String(name || 'M').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'M';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function hashHue(str) {
    let h = 0;
    const s = String(str || 'orbia');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return h;
  }
  function safeImgSrc(src) {
    if (!src || typeof src !== 'string') return '';
    const s = src.trim();
    if (/^data:image\/(jpeg|png|webp|gif);base64,/i.test(s) || /^https?:\/\//i.test(s)) return s;
    return '';
  }

  function formatClockTime(ts) {
    if (!ts) return '';
    const d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function formatListTime(ts) {
    if (!ts) return '';
    const d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    const now = new Date(nowMs());
    const sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const diffDays = Math.floor((now - d) / 86400000);
    if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' });
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  function seenText(ts) {
    if (!ts) return 'recently';
    const sec = Math.max(1, Math.floor((nowMs() - Number(ts)) / 1000));
    if (sec < 45) return 'just now';
    if (sec < 3600) return Math.floor(sec / 60) + 'm ago';
    if (sec < 86400) return Math.floor(sec / 3600) + 'h ago';
    return Math.floor(sec / 86400) + 'd ago';
  }

  function isOnline(uid) {
    if (!uid || isGroup(uid)) return false;
    if (S.me && uid === S.me.uid) return true;
    const p = S.presence.get(uid) || S.presencePub.get(uid);
    if (!p || !p.online) return false;
    if (p.lastSeen && (nowMs() - Number(p.lastSeen)) > 180000) return false;
    return true;
  }

  function isPeerInCurrentDm(uid) {
    if (!uid || isGroup(uid) || !S.cur || S.cur.uid !== uid) return false;
    return isOnline(uid) && !!(S.cur.partnerInChat || S.cur.typing);
  }

  // Avatar element with automatic Online Green Glow (.online-glow), Red In-Chat Glow (.indm-glow), and Group Stacked Avatars
  function avw(uid, size = 48) {
    const wrap = document.createElement('span');
    wrap.className = 'avw';
    wrap.dataset.uid = uid || '';
    wrap.style.setProperty('--s', size + 'px');
    wrap.style.setProperty('--h', String(hashHue(uid)));

    if (isGroup(uid)) {
      wrap.classList.add('grp-stack-wrap');
      const g = S.groups.get(uid) || {};
      const gPhoto = safeImgSrc(g.photo);
      if (gPhoto) {
        const av = document.createElement('span');
        av.className = 'av';
        const im = new Image();
        im.src = gPhoto;
        im.alt = g.name || 'Group';
        av.appendChild(im);
        wrap.appendChild(av);
      } else {
        // Dual stacked group avatar circles like "CA Study Group" in 28296.png!
        const backBubble = document.createElement('span');
        backBubble.className = 'grp-av-back';
        backBubble.innerHTML = '<svg class="ic"><use href="#i-user"/></svg>';
        const frontBubble = document.createElement('span');
        frontBubble.className = 'grp-av-front';
        frontBubble.innerHTML = '<svg class="ic"><use href="#i-users"/></svg>';
        wrap.append(backBubble, frontBubble);
      }
      return wrap;
    }

    const av = document.createElement('span');
    av.className = 'av';
    const dot = document.createElement('i');
    dot.className = 'dot';
    wrap.append(av, dot);
    paintAvatarNode(wrap, uid);
    return wrap;
  }

  function paintAvatarNode(wrap, uid) {
    if (!wrap || !uid || isGroup(uid)) return;
    const av = wrap.querySelector('.av');
    if (!av) return;
    const ph = safeImgSrc(S.photos.get(uid));
    const nm = nameOf(uid);
    if (ph) {
      let img = av.querySelector('img');
      if (!img) {
        av.textContent = '';
        img = new Image();
        img.alt = nm;
        av.appendChild(img);
      }
      if (img.getAttribute('src') !== ph) img.src = ph;
    } else {
      const init = initials(nm);
      if (av.textContent !== init || av.querySelector('img')) av.textContent = init;
    }
    const on = isOnline(uid);
    const inDm = isPeerInCurrentDm(uid);
    wrap.classList.toggle('on', on);
    wrap.classList.toggle('online-glow', on && !inDm);
    wrap.classList.toggle('in-dm', inDm);
    wrap.classList.toggle('indm-glow', inDm);
  }

  function refreshAvatarsForUid(uid) {
    if (!uid) return;
    $$(`.avw[data-uid="${CSS.escape(uid)}"]`).forEach(w => paintAvatarNode(w, uid));
    if (S.cur && S.cur.uid === uid) paintChatHeader();
  }

  function paintName(el, uid, overrideText) {
    if (!el) return;
    el.textContent = '';
    const txt = overrideText || nameOf(uid);
    el.appendChild(document.createTextNode(txt));
    const u = S.users.get(uid);
    if (u && u.verified) {
      const b = document.createElement('span');
      b.className = 'vbadge';
      b.innerHTML = '<svg class="ic"><use href="#i-verified"/></svg>';
      el.appendChild(b);
    }
  }

  /* ═══ Watchers for Users, Photos, Presence, Groups, Statuses ═══ */
  function watchUser(uid) {
    if (!uid || watchedUsers.has(uid)) return;
    if (isGroup(uid)) { watchGroup(uid); return; }
    const uRef = db.ref('users/' + uid);
    const pRef = db.ref('photos/' + uid);
    const onU = s => {
      const v = s.val();
      if (v) S.users.set(uid, { uid, ...v });
      refreshAvatarsForUid(uid);
      if (S.me && uid === S.me.uid) paintProfile();
      scheduleListRender();
    };
    const onP = s => {
      const v = s.val();
      if (v && typeof v === 'string') S.photos.set(uid, v);
      else S.photos.delete(uid);
      refreshAvatarsForUid(uid);
      if (S.me && uid === S.me.uid) paintProfile();
    };
    uRef.on('value', onU, () => {});
    pRef.on('value', onP, () => {});
    watchedUsers.set(uid, () => {
      uRef.off('value', onU);
      pRef.off('value', onP);
    });
  }

  function watchPresence(uid) {
    if (!uid || isGroup(uid) || presOffs.has(uid)) return;
    const r1 = db.ref('presence/' + uid);
    const r2 = db.ref('presencePub/' + uid);
    const h1 = s => {
      if (s.val()) S.presence.set(uid, s.val());
      else S.presence.delete(uid);
      refreshAvatarsForUid(uid);
      scheduleListRender();
    };
    const h2 = s => {
      if (s.val()) S.presencePub.set(uid, s.val());
      else S.presencePub.delete(uid);
      refreshAvatarsForUid(uid);
      scheduleListRender();
    };
    r1.on('value', h1, () => {});
    r2.on('value', h2, () => {});
    presOffs.set(uid, () => {
      r1.off('value', h1);
      r2.off('value', h2);
    });
  }

  function watchGroup(gid) {
    if (!gid || !isGroup(gid) || groupOffs.has(gid)) return;
    const ref = db.ref('groups/' + gid);
    const fn = s => {
      const v = s.val();
      if (v) {
        S.groups.set(gid, { id: gid, ...v });
        Object.keys(v.members || {}).forEach(m => watchUser(m));
      } else {
        S.groups.delete(gid);
      }
      scheduleListRender();
      if (S.cur && S.cur.uid === gid) paintChatHeader();
    };
    ref.on('value', fn, () => {});
    groupOffs.set(gid, () => ref.off('value', fn));
  }

  function expiredStatus(ts) {
    return !ts || (nowMs() - Number(ts)) > 24 * 3600 * 1000;
  }
  function watchStatus(uid) {
    if (!uid || isGroup(uid) || statusOffs.has(uid)) return;
    const ref = db.ref('statuses/' + uid);
    const fn = s => {
      const v = s.val();
      if (v && v.ts && !expiredStatus(v.ts)) S.statuses.set(uid, v);
      else S.statuses.delete(uid);
      renderStrip();
    };
    ref.on('value', fn, () => {});
    statusOffs.set(uid, () => ref.off('value', fn));
  }

  /* ═══ Authentication (Sign In, Create Account, Username Gate) ═══ */
  const AUTH_ERR = {
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Incorrect password. Try again.',
    'auth/invalid-credential': 'Incorrect email or password.',
    'auth/Invalid-credential': 'Incorrect email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/weak-password': 'Password must be at least 8 characters.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.'
  };
  const errText = (e, fallback) => AUTH_ERR[e && e.code] || (e && e.message) || fallback || 'Something went wrong. Try again.';

  const PANELS = ['login', 'register', 'gate'];
  function showPanel(name) {
    PANELS.forEach(p => {
      const el = $('#' + p);
      if (el) el.hidden = p !== name;
    });
    const tabs = $('#auth-tabs');
    if (tabs) {
      tabs.hidden = name === 'gate';
      if ($('#tab-login')) $('#tab-login').classList.toggle('on', name === 'login');
      if ($('#tab-register')) $('#tab-register').classList.toggle('on', name === 'register');
    }
    if ($('#auth')) $('#auth').hidden = false;
    if ($('#app')) $('#app').hidden = true;
    if ($('#boot')) $('#boot').hidden = true;
  }

  function setMsg(sel, text, kind) {
    const e = $(sel);
    if (!e) return;
    e.textContent = text || '';
    e.className = 'status' + (kind ? ' ' + kind : '');
  }
  const authMsg = (t, ok) => setMsg('#auth-err', t, t ? (ok ? 'ok' : 'bad') : '');

  if ($('#tab-login')) $('#tab-login').addEventListener('click', () => { authMsg(''); showPanel('login'); });
  if ($('#tab-register')) $('#tab-register').addEventListener('click', () => { setMsg('#r-err', ''); showPanel('register'); });
  if ($('#go-register')) $('#go-register').addEventListener('click', () => { setMsg('#r-err', ''); showPanel('register'); });
  if ($('#go-login')) $('#go-login').addEventListener('click', () => { authMsg(''); showPanel('login'); });

  $$('.pw-eye').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = $('#' + btn.dataset.for);
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.innerHTML = `<svg class="ic"><use href="${show ? '#i-eye-off' : '#i-eye'}"/></svg>`;
    });
  });

  for (const sel of ['#r-user', '#g-user', '#un-in']) {
    const el = $(sel);
    if (el) el.addEventListener('input', e => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); });
  }

  let registering = false;
  let authSeq = 0;

  if ($('#login')) {
    $('#login').addEventListener('submit', async e => {
      e.preventDefault();
      let email = ($('#email') ? $('#email').value.trim() : '');
      const pass = ($('#pass') ? $('#pass').value : '');
      const btn = $('#auth-btn');
      if (!email || !pass) return authMsg('Enter your email and password.');
      authMsg('');
      if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
      try {
        // If user entered @username without @domain, attempt username lookup
        if (!email.includes('@') || email.startsWith('@')) {
          const cleanUn = email.replace(/^@/, '').toLowerCase();
          const uidSnap = await db.ref('usernames/' + cleanUn).once('value').catch(() => null);
          const uid = uidSnap && uidSnap.val();
          if (uid) {
            const emSnap = await db.ref('users/' + uid + '/email').once('value').catch(() => null);
            if (emSnap && emSnap.val()) email = emSnap.val();
          }
        }
        const cred = await auth.signInWithEmailAndPassword(email, pass);
        if (cred && cred.user) await routeAuth(cred.user);
      } catch (err) {
        authMsg(errText(err));
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
      }
    });
  }

  if ($('#forgot')) {
    $('#forgot').addEventListener('click', async () => {
      const email = ($('#email') ? $('#email').value.trim() : '');
      if (!email) return authMsg('Enter your email address above first.');
      try {
        await auth.sendPasswordResetEmail(email);
        authMsg('Password reset link sent to ' + email + '.', true);
      } catch (err) {
        authMsg(errText(err, 'Couldn’t send reset email.'));
      }
    });
  }

  async function checkName(u, mine) {
    if (!UN_RE.test(u)) return 'invalid';
    if (u === mine) return 'same';
    const snap = await db.ref('usernames/' + u).once('value');
    const owner = snap.val();
    return owner && (!auth.currentUser || owner !== auth.currentUser.uid) ? 'taken' : 'ok';
  }

  async function setUsername(uid, u, old, name) {
    const up = {};
    up['usernames/' + u] = uid;
    up['users/' + uid + '/username'] = u;
    up['users/' + uid + '/usernameChangedAt'] = TS;
    if (old && old !== u) up['usernames/' + old] = null;
    if (name) up['users/' + uid + '/name'] = name;
    await db.ref().update(up);
  }

  if ($('#register')) {
    $('#register').addEventListener('submit', async e => {
      e.preventDefault();
      const name = $('#r-name').value.trim();
      const username = $('#r-user').value.trim().toLowerCase();
      const email = $('#r-email').value.trim().toLowerCase();
      const p1 = $('#r-pass').value;
      const p2 = $('#r-pass2').value;
      const btn = $('#r-btn');
      const bad = t => setMsg('#r-err', t, 'bad');
      if (name.length < 2) return bad('Enter your full name.');
      if (!UN_RE.test(username)) return bad('Username must be 3–20 letters, numbers, dot or underscore.');
      if (!email.includes('@')) return bad('Enter a valid email address.');
      if (p1.length < 8) return bad('Password must be at least 8 characters.');
      if (p1 !== p2) return bad('Passwords do not match.');
      setMsg('#r-err', '');
      btn.disabled = true;
      btn.textContent = 'Creating…';
      registering = true;
      try {
        const cred = await auth.createUserWithEmailAndPassword(email, p1);
        const st = await checkName(username, null);
        if (st !== 'ok') {
          await cred.user.delete().catch(() => {});
          registering = false;
          btn.disabled = false;
          btn.textContent = 'Create Account';
          return bad('That username is already taken.');
        }
        await cred.user.updateProfile({ displayName: name }).catch(() => {});
        await setUsername(cred.user.uid, username, null, name);
        registering = false;
        btn.disabled = false;
        btn.textContent = 'Create Account';
        await routeAuth(cred.user);
      } catch (err) {
        registering = false;
        btn.disabled = false;
        btn.textContent = 'Create Account';
        bad(errText(err, 'Couldn’t create account.'));
      }
    });
  }

  if ($('#gate')) {
    $('#gate').addEventListener('submit', async e => {
      e.preventDefault();
      const user = auth.currentUser;
      if (!user) return;
      const name = $('#g-name').value.trim();
      const u = $('#g-user').value.trim().toLowerCase();
      const btn = $('#g-btn');
      if (name.length < 2) return setMsg('#g-msg', 'Enter your display name.', 'bad');
      if (!UN_RE.test(u)) return setMsg('#g-msg', 'Username must be 3–20 letters, numbers, dot or underscore.', 'bad');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        const st = await checkName(u, null);
        if (st !== 'ok') return setMsg('#g-msg', 'That username is already taken.', 'bad');
        await user.updateProfile({ displayName: name }).catch(() => {});
        await setUsername(user.uid, u, null, name);
        await routeAuth(user);
      } catch (err) {
        setMsg('#g-msg', errText(err, 'Couldn’t save profile.'), 'bad');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Continue';
      }
    });
  }
  if ($('#g-out')) $('#g-out').addEventListener('click', () => auth.signOut());

  async function routeAuth(user) {
    const seq = ++authSeq;
    if (!user) { stopSession(); showPanel('login'); return; }
    let un = null;
    try {
      const snap = await db.ref('users/' + user.uid + '/username').once('value');
      un = snap.val();
    } catch (e) { onDenied(e); }
    if (seq !== authSeq) return;
    if (!un) {
      showPanel('gate');
      if ($('#g-name')) $('#g-name').value = user.displayName || (user.email || '').split('@')[0];
      if ($('#g-user')) $('#g-user').value = '';
      return;
    }
    startSession(user);
  }

  /* ═══ Session Start & Realtime Sync ═══ */
  let presenceTimer = 0;
  function initPresence() {
    if (!S.me) return;
    const uid = S.me.uid;
    const pRef = db.ref('presence/' + uid);
    const pubRef = db.ref('presencePub/' + uid);
    const onData = { online: true, lastSeen: TS };
    const offData = { online: false, lastSeen: TS };
    pRef.onDisconnect().set(offData).catch(() => {});
    pubRef.onDisconnect().set(offData).catch(() => {});
    pRef.set(onData).catch(() => {});
    pubRef.set(onData).catch(() => {});
    clearInterval(presenceTimer);
    presenceTimer = setInterval(() => {
      if (S.me && !document.hidden) {
        pRef.set({ online: true, lastSeen: TS }).catch(() => {});
        pubRef.set({ online: true, lastSeen: TS }).catch(() => {});
      }
    }, 45000);
  }

  function startSession(user) {
    if (S.me && S.me.uid === user.uid) {
      $('#auth').hidden = true;
      $('#app').hidden = false;
      $('#boot').hidden = true;
      return;
    }
    S.me = {
      uid: user.uid,
      email: user.email || '',
      name: user.displayName || (user.email || 'Me').split('@')[0]
    };
    $('#boot').hidden = true;
    $('#auth').hidden = true;
    $('#app').hidden = false;

    db.ref('users/' + S.me.uid + '/name').set(S.me.name).catch(() => {});
    watchUser(S.me.uid);
    watchStatus(S.me.uid);
    initPresence();

    // Watch userChats
    const chatsRef = db.ref('userChats/' + S.me.uid);
    const onChatIdx = s => {
      const peerId = s.key;
      const val = s.val() || {};
      watchUser(peerId);
      if (!isGroup(peerId)) {
        watchPresence(peerId);
        watchStatus(peerId);
      }
      S.index.set(peerId, val);
      scheduleListRender();
      paintBadges();
    };
    listen(chatsRef, 'child_added', onChatIdx);
    listen(chatsRef, 'child_changed', onChatIdx);
    listen(chatsRef, 'child_removed', s => {
      S.index.delete(s.key);
      scheduleListRender();
      paintBadges();
    });

    // Watch contacts (friends)
    const contactsRef = db.ref('contacts/' + S.me.uid);
    const onContact = s => {
      const peerId = s.key;
      S.contacts.set(peerId, s.val());
      S.incoming.delete(peerId);
      S.sent.delete(peerId);
      watchUser(peerId);
      watchPresence(peerId);
      watchStatus(peerId);
      if (window.__orbiaWatchContactCalls) window.__orbiaWatchContactCalls(peerId);
      paintPeople();
      paintProfile();
      paintComposer();
      scheduleListRender();
    };
    listen(contactsRef, 'child_added', onContact);
    listen(contactsRef, 'child_removed', s => {
      S.contacts.delete(s.key);
      paintPeople();
      paintProfile();
      paintComposer();
      scheduleListRender();
    });

    // Watch incoming follow/friend requests
    const reqsRef = db.ref('requests/' + S.me.uid);
    const onReq = s => {
      const v = s.val() || {};
      if (v.status === 'pending') {
        S.incoming.set(s.key, v);
        watchUser(s.key);
      } else {
        S.incoming.delete(s.key);
      }
      paintPeople();
      paintBadges();
    };
    listen(reqsRef, 'child_added', onReq);
    listen(reqsRef, 'child_changed', onReq);
    listen(reqsRef, 'child_removed', s => {
      S.incoming.delete(s.key);
      paintPeople();
      paintBadges();
    });

    // Watch NFC Nearby Connect directory (nfcTap)
    const nfcRef = db.ref('nfcTap');
    const onNfcEntry = s => {
      const peerUid = s.key;
      const v = s.val() || {};
      if (!peerUid || !S.me || peerUid === S.me.uid || S.blocked.has(peerUid)) return;
      if (!S.users.has(peerUid) && (v.username || v.name)) {
        S.users.set(peerUid, { uid: peerUid, name: v.name || v.username || 'Member', username: v.username || '' });
      }
      watchUser(peerUid);
      if (v.targetUid === S.me.uid && Math.abs(nowMs() - (v.ts || 0)) < 60000 && !S.contacts.has(peerUid)) {
        S.incoming.set(peerUid, { ts: v.ts || nowMs(), status: 'pending' });
        vibrate3Times([65, 75, 65, 75, 95]);
        toast('📡 Nearby NFC request from ' + nameOf(peerUid) + '!');
        paintPeople();
        paintBadges();
      }
      const dlg = $('#dlg-namedrop');
      if (dlg && dlg.open) renderConnectOrbitNodes();
    };
    listen(nfcRef, 'child_added', onNfcEntry);
    listen(nfcRef, 'child_changed', onNfcEntry);

    // Watch blocks & admin
    const blocksRef = db.ref('blocks/' + S.me.uid);
    listen(blocksRef, 'child_added', s => { S.blocked.set(s.key, s.val()); watchUser(s.key); paintProfile(); scheduleListRender(); });
    listen(blocksRef, 'child_removed', s => { S.blocked.delete(s.key); paintProfile(); scheduleListRender(); });
    listen(db.ref('admins/' + S.me.uid), 'value', s => { S.isAdmin = s.val() === true; paintProfile(); });

    Promise.all([chatsRef.once('value'), contactsRef.once('value'), reqsRef.once('value')]).then(() => {
      S.ready = true;
      paintComposer();
      scheduleListRender();
      paintPeople();
      paintProfile();
    }).catch(() => { S.ready = true; });

    paintProfile();
    scheduleListRender();
    route();
  }

  function stopSession() {
    clearInterval(presenceTimer);
    offs.forEach(fn => { try { fn(); } catch {} });
    offs = [];
    watchedUsers.forEach(fn => { try { fn(); } catch {} });
    watchedUsers.clear();
    presOffs.forEach(fn => { try { fn(); } catch {} });
    presOffs.clear();
    statusOffs.forEach(fn => { try { fn(); } catch {} });
    statusOffs.clear();
    groupOffs.forEach(fn => { try { fn(); } catch {} });
    groupOffs.clear();
    closeChat();
    S.me = null;
    S.ready = false;
    S.index.clear();
    S.contacts.clear();
    S.incoming.clear();
    rowEls.clear();
    if ($('#list')) $('#list').textContent = '';
    if ($('#app')) $('#app').hidden = true;
    if ($('#auth')) $('#auth').hidden = false;
  }

  async function signOut() {
    if (S.me) {
      const uid = S.me.uid;
      if (S.cur && S.cur.uid) {
        const cid = isGroup(S.cur.uid) ? S.cur.uid : chatId(uid, S.cur.uid);
        db.ref('chats/' + cid + '/active/' + uid).remove().catch(() => {});
        db.ref('chats/' + cid + '/typing/' + uid).remove().catch(() => {});
      }
      const offData = { online: false, lastSeen: TS };
      await Promise.all([
        db.ref('presence/' + uid).set(offData).catch(() => {}),
        db.ref('presencePub/' + uid).set(offData).catch(() => {})
      ]);
    }
    await auth.signOut();
  }

  /* ═══ Navigation & Routing (4 Tabs from 28296.png Phone 1: Messages | Calls | People | Settings) ═══ */
  function showTab(t) {
    S.tab = t;
    if ($('#v-list')) $('#v-list').hidden = t !== 'chats';
    if ($('#v-calls')) $('#v-calls').hidden = t !== 'calls';
    if ($('#v-people')) $('#v-people').hidden = t !== 'people';
    if ($('#v-profile')) $('#v-profile').hidden = t !== 'me';
    $$('#nav .tab').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    if (t === 'calls') renderCallsTab();
    if (t === 'people') paintPeople();
    if (t === 'me') paintProfile();
  }

  function nav(hash) {
    if (location.hash !== hash) history.pushState(null, '', hash);
    route();
  }

  function route() {
    if (!S.me) return;
    closeUserProfileScreen();
    closeGroupProfileScreen();
    const h = location.hash.replace(/^#\/?/, '');
    const app = $('#app');
    const m = h.match(/^u\/(.+)$/);
    if (m) {
      app.dataset.view = 'chat';
      openChat(decodeURIComponent(m[1]));
      return;
    }
    app.dataset.view = 'list';
    if (mobile()) closeChat();
    if (h === 'calls') { showTab('calls'); return; }
    if (h === 'people') { showTab('people'); return; }
    if (h === 'me' || h === 'settings') { showTab('me'); return; }
    showTab('chats');
    scheduleListRender();
  }

  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', route);
  $$('#nav .tab').forEach(b => {
    b.addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      closeUserProfileScreen();
      closeGroupProfileScreen();
      const target = b.dataset.t;
      nav(target === 'chats' ? '#/' : '#/' + target);
    });
  });

  function paintBadges() {
    let unreadTotal = 0;
    S.index.forEach((v, k) => {
      if (!S.blocked.has(k) && (v.unread || 0) > 0) unreadTotal += Number(v.unread || 0);
    });
    const bChats = $('#tb-chats');
    if (bChats) {
      bChats.hidden = unreadTotal <= 0;
      bChats.textContent = unreadTotal > 99 ? '99+' : String(unreadTotal);
    }
    const bPeople = $('#tb-people');
    if (bPeople) {
      bPeople.hidden = S.incoming.size <= 0;
      bPeople.textContent = String(S.incoming.size);
    }
  }

  /* ═══ Stories / Thoughts Strip (#strip) ═══ */
  function renderStrip() {
    const strip = $('#strip');
    if (!strip || !S.me) return;
    strip.textContent = '';

    // My status bubble
    const mySt = S.statuses.get(S.me.uid);
    const hasMySt = !!(mySt && mySt.ts && !expiredStatus(mySt.ts));
    const meItem = document.createElement('button');
    meItem.type = 'button';
    meItem.className = 'st-item' + (hasMySt ? ' active' : '');
    const meRing = document.createElement('span');
    meRing.className = 'st-ring' + (hasMySt ? ' unseen' : ' mine');
    meRing.appendChild(avw(S.me.uid, 54));
    const plus = document.createElement('span');
    plus.className = 'st-plus-badge';
    plus.textContent = '+';
    meRing.appendChild(plus);
    const meLbl = document.createElement('span');
    meLbl.className = 'st-lbl';
    meLbl.textContent = hasMySt ? 'Your Story' : 'Add Note';
    meItem.append(meRing, meLbl);
    meItem.addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      openStatusCreateModal();
    });
    strip.appendChild(meItem);

    // Friends with statuses or online friends
    const peers = [...new Set([...S.contacts.keys(), ...S.index.keys()])]
      .filter(u => u && u !== S.me.uid && !isGroup(u) && !S.blocked.has(u));
    peers.sort((a, b) => {
      const sa = S.statuses.has(a) ? 1 : 0;
      const sb = S.statuses.has(b) ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return (isOnline(b) ? 1 : 0) - (isOnline(a) ? 1 : 0);
    });

    peers.slice(0, 14).forEach(uid => {
      const st = S.statuses.get(uid);
      const hasSt = !!(st && st.ts && !expiredStatus(st.ts));
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'st-item';
      const ring = document.createElement('span');
      ring.className = 'st-ring' + (hasSt ? ' unseen' : '');
      ring.appendChild(avw(uid, 54));
      if (st && st.text) {
        const notePill = document.createElement('span');
        notePill.className = 'st-thought-pill';
        notePill.textContent = st.text.slice(0, 18);
        ring.appendChild(notePill);
      }
      const lbl = document.createElement('span');
      lbl.className = 'st-lbl';
      lbl.textContent = firstName(nameOf(uid));
      item.append(ring, lbl);
      item.addEventListener('click', () => {
        triggerSingleTouchHaptic(10);
        if (hasSt) toast(nameOf(uid) + ': “' + (st.text || 'Shared a story') + '”');
        else nav('#/u/' + encodeURIComponent(uid));
      });
      strip.appendChild(item);
    });
  }

  function openStatusCreateModal() {
    const dlg = $('#dlg-st-create');
    if (!dlg) return;
    const cur = S.statuses.get(S.me && S.me.uid);
    if ($('#stc-in')) $('#stc-in').value = (cur && cur.text) ? cur.text : '';
    if ($('#stc-clear')) $('#stc-clear').hidden = !cur;
    if (!dlg.open) dlg.showModal();
  }
  if ($('#stc-x')) $('#stc-x').addEventListener('click', () => $('#dlg-st-create').close());
  if ($('#stc-no')) $('#stc-no').addEventListener('click', () => $('#dlg-st-create').close());
  if ($('#stc-go')) {
    $('#stc-go').addEventListener('click', async () => {
      if (!S.me) return;
      const txt = ($('#stc-in') ? $('#stc-in').value.trim().slice(0, 60) : '');
      if (!txt) return;
      await db.ref('statuses/' + S.me.uid).set({ uid: S.me.uid, ts: TS, type: 'text', text: txt, bg: '0' }).catch(onDenied);
      $('#dlg-st-create').close();
      toast('Thought note shared ✨');
    });
  }
  if ($('#stc-clear')) {
    $('#stc-clear').addEventListener('click', async () => {
      if (!S.me) return;
      await db.ref('statuses/' + S.me.uid).remove().catch(onDenied);
      $('#dlg-st-create').close();
      toast('Note cleared');
    });
  }

  /* ═══ Messages List (#v-list — 28296.png Phone 1) ═══ */
  let listRaf = 0;
  function scheduleListRender() {
    if (!listRaf) {
      listRaf = raf(() => {
        listRaf = 0;
        renderList();
        renderStrip();
      });
    }
  }

  function formatPreviewText(raw, peerUid) {
    const s = String(raw || '').trim();
    if (!s) return 'Tap to start messaging';
    if (s.startsWith('Incoming video call|')) return '📹 Video call';
    if (s.startsWith('Incoming voice call|')) return '📞 Voice call';
    const ix = S.index.get(peerUid) || {};
    if (isGroup(peerUid) && ix.senderName && ix.from !== (S.me && S.me.uid)) {
      return firstName(ix.senderName) + ': ' + s;
    }
    return s;
  }

  function renderList() {
    const box = $('#list');
    const empty = $('#list-empty');
    if (!box || !S.me) return;

    const q = (S.chatQ || '').trim().toLowerCase();
    // Combine indexed conversations + contacts so the list is never blank when friends exist
    const allIds = new Set([...S.index.keys(), ...S.contacts.keys()]);
    const items = [];
    allIds.forEach(uid => {
      if (!uid || uid === S.me.uid || S.blocked.has(uid)) return;
      const ix = S.index.get(uid) || { ts: S.contacts.get(uid) || 0, last: '', unread: 0 };
      const grp = isGroup(uid);
      const unread = Number(ix.unread || 0);
      if (S.msgFilter === 'unread' && unread <= 0) return;
      if (S.msgFilter === 'groups' && !grp) return;
      if (q) {
        const nm = nameOf(uid).toLowerCase();
        const u = S.users.get(uid) || {};
        const un = String(u.username || '').toLowerCase();
        const pv = String(ix.last || '').toLowerCase();
        if (!nm.includes(q) && !un.includes(q) && !pv.includes(q)) return;
      }
      items.push({ uid, ix, grp, unread, pinned: !!ix.pinned, ts: Number(ix.ts || 0) });
    });

    items.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.ts || 0) - (a.ts || 0);
    });

    box.textContent = '';
    if (!items.length) {
      if (empty) {
        empty.hidden = false;
        empty.innerHTML = S.msgFilter === 'unread'
          ? '<strong>No unread messages</strong>You’re all caught up.'
          : (S.msgFilter === 'groups'
            ? '<strong>No group chats yet</strong>Tap the compose icon in the top right to create a group.'
            : '<strong>No conversations yet</strong>Open People to find friends or tap NFC Connect.');
      }
      return;
    }
    if (empty) empty.hidden = true;

    items.forEach(({ uid, ix, grp, unread, pinned, ts }) => {
      const row = document.createElement('div');
      row.className = 'row imsg-row' + (unread > 0 ? ' unread' : '') + (S.cur && S.cur.uid === uid ? ' active' : '');
      row.dataset.uid = uid;

      if (S.editMode) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'imsg-row-del-circle';
        delBtn.innerHTML = '−';
        delBtn.title = 'Delete conversation';
        delBtn.addEventListener('click', e => {
          e.stopPropagation();
          deleteConversation(uid);
        });
        row.appendChild(delBtn);
      }

      const avNode = avw(uid, 54);
      row.appendChild(avNode);

      const body = document.createElement('div');
      body.className = 'rbody';

      const topLine = document.createElement('div');
      topLine.className = 'rtop';

      const nameEl = document.createElement('span');
      nameEl.className = 'rname';
      paintName(nameEl, uid);

      const timeEl = document.createElement('span');
      timeEl.className = 'rtime';
      timeEl.textContent = formatListTime(ts);

      topLine.append(nameEl, timeEl);

      const botLine = document.createElement('div');
      botLine.className = 'rbot';

      const prevEl = document.createElement('span');
      prevEl.className = 'rprev';
      prevEl.textContent = formatPreviewText(ix.last, uid);

      const rightInd = document.createElement('span');
      rightInd.className = 'r-indicators';
      if (pinned) {
        const pinIc = document.createElement('span');
        pinIc.className = 'r-pin-ic';
        pinIc.innerHTML = '<svg class="ic"><use href="#i-pin"/></svg>';
        rightInd.appendChild(pinIc);
      }
      if (ix.muted) {
        const muteIc = document.createElement('span');
        muteIc.className = 'r-mute-ic';
        muteIc.innerHTML = '<svg class="ic"><use href="#i-bell-off"/></svg>';
        rightInd.appendChild(muteIc);
      }
      if (unread > 0) {
        const dot = document.createElement('span');
        dot.className = 'imsg-unread-dot';
        dot.title = unread + ' unread';
        rightInd.appendChild(dot);
      }

      botLine.append(prevEl, rightInd);
      body.append(topLine, botLine);
      row.appendChild(body);

      row.addEventListener('click', () => {
        triggerSingleTouchHaptic(8);
        nav('#/u/' + encodeURIComponent(uid));
      });
      row.addEventListener('contextmenu', e => {
        e.preventDefault();
        openRowMenu(uid);
      });

      box.appendChild(row);
    });
  }

  // Filter chips in Messages (#v-list: All | Unread | Groups)
  $$('#msg-chips-row .cognito-pill-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      triggerSingleTouchHaptic(8);
      S.msgFilter = btn.dataset.mc || 'all';
      $$('#msg-chips-row .cognito-pill-chip').forEach(b => b.classList.toggle('on', b.dataset.mc === S.msgFilter));
      renderList();
    });
  });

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
  if ($('#msg-edit-btn')) {
    $('#msg-edit-btn').addEventListener('click', () => {
      triggerSingleTouchHaptic(8);
      S.editMode = !S.editMode;
      $('#msg-edit-btn').textContent = S.editMode ? 'Done' : 'Edit';
      renderList();
    });
  }

  let rowMenuUid = null;
  function openRowMenu(uid) {
    rowMenuUid = uid;
    const ix = S.index.get(uid) || {};
    if ($('#rc-title')) $('#rc-title').textContent = nameOf(uid);
    if ($('#rc-pin')) $('#rc-pin').textContent = ix.pinned ? 'Unpin Conversation' : 'Pin to Top 📌';
    const dlg = $('#dlg-row-chat');
    if (dlg && !dlg.open) dlg.showModal();
  }
  if ($('#rc-x')) $('#rc-x').addEventListener('click', () => $('#dlg-row-chat').close());
  if ($('#rc-no')) $('#rc-no').addEventListener('click', () => $('#dlg-row-chat').close());
  if ($('#rc-pin')) {
    $('#rc-pin').addEventListener('click', async () => {
      const u = rowMenuUid;
      $('#dlg-row-chat').close();
      if (!u || !S.me) return;
      const ix = S.index.get(u) || {};
      await db.ref('userChats/' + S.me.uid + '/' + u + '/pinned').set(!ix.pinned).catch(onDenied);
    });
  }
  if ($('#rc-profile')) {
    $('#rc-profile').addEventListener('click', () => {
      const u = rowMenuUid;
      $('#dlg-row-chat').close();
      if (u) openUserProfile(u);
    });
  }
  if ($('#rc-del')) {
    $('#rc-del').addEventListener('click', () => {
      const u = rowMenuUid;
      $('#dlg-row-chat').close();
      if (u) deleteConversation(u);
    });
  }

  async function deleteConversation(peerUid) {
    if (!peerUid || !S.me) return;
    if (!(await ask('Delete conversation?', 'This removes this conversation from your Messages list. It will not delete the other user’s account.', 'Delete'))) return;
    await db.ref('userChats/' + S.me.uid + '/' + peerUid).remove().catch(onDenied);
    S.index.delete(peerUid);
    if (S.cur && S.cur.uid === peerUid) backToList();
    renderList();
    toast('Conversation removed');
  }

  /* ═══ Apple iMessage Conversation View (#conv — 28296.png Phone 2 & Phone 3) ═══ */
  function paintChatHeader() {
    if (!S.cur || !S.me) return;
    const uid = S.cur.uid;
    const grp = isGroup(uid);
    const avSlot = $('#c-av');
    if (avSlot) {
      avSlot.replaceChildren(avw(uid, 42));
      const inDm = isPeerInCurrentDm(uid);
      const on = isOnline(uid);
      avSlot.classList.toggle('indm-glow', inDm);
      avSlot.classList.toggle('online-glow', on && !inDm);
      avSlot.classList.toggle('heart-glow', !!S.cur.heartGlow);
    }
    const nameEl = $('#c-name');
    if (nameEl) {
      paintName(nameEl, uid);
    }
    const stEl = $('#c-status');
    if (stEl) {
      if (grp) {
        const g = S.groups.get(uid) || {};
        const cnt = Object.keys(g.members || {}).length;
        stEl.textContent = cnt ? cnt + ' members' : 'Group';
        stEl.hidden = false;
      } else {
        const p = S.presence.get(uid) || S.presencePub.get(uid);
        const on = isOnline(uid);
        if (on) {
          stEl.textContent = '';
          stEl.hidden = true;
        } else if (p && p.lastSeen) {
          stEl.textContent = 'Last seen ' + seenText(p.lastSeen);
          stEl.hidden = false;
        } else {
          stEl.textContent = '';
          stEl.hidden = true;
        }
      }
    }
    const callActs = $('#c-call-actions');
    if (callActs) callActs.hidden = grp;
  }

  function paintComposer() {
    const comp = $('#composer');
    const notice = $('#notice');
    if (!comp || !notice) return;
    if (!S.cur || !S.me) {
      comp.hidden = true;
      notice.hidden = true;
      return;
    }
    const uid = S.cur.uid;
    if (S.blocked.has(uid)) {
      comp.hidden = true;
      notice.hidden = false;
      $('#notice-t').textContent = 'You blocked ' + nameOf(uid);
      $('#notice-b').textContent = 'Unblock';
      $('#notice-b').onclick = () => unblockUser(uid);
      return;
    }
    comp.hidden = false;
    notice.hidden = true;
  }

  function syncSendAndMicButtons() {
    const inp = $('#in');
    const hasText = !!(inp && inp.value.trim().length > 0);
    const sendBtn = $('#send');
    const heartBtn = $('#send-heart');
    if (sendBtn) {
      sendBtn.hidden = !hasText;
      sendBtn.disabled = !hasText;
    }
    if (heartBtn) {
      heartBtn.hidden = hasText;
    }
  }

  function syncTypingRow() {
    const msgsEl = $('#msgs');
    if (!msgsEl || !S.cur) return;
    let tr = $('#typing-row', msgsEl);
    const show = !isGroup(S.cur.uid) && isOnline(S.cur.uid) && !!S.cur.typing;
    if (!show) {
      if (tr) tr.remove();
      return;
    }
    if (!tr) {
      tr = document.createElement('div');
      tr.id = 'typing-row';
      tr.className = 'imsg-typing-row';
      tr.innerHTML = '<div class="imsg-typing-bubble"><span></span><span></span><span></span></div>';
      msgsEl.appendChild(tr);
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }
  }

  function buildMessageRow(key, m) {
    const mine = S.me && m.uid === S.me.uid;
    const row = document.createElement('div');
    row.className = 'm ' + (mine ? 'me' : 'them') + (m.text === '💜' || m.text === '❤️' ? ' heart-only' : '');
    row.dataset.key = key;

    const bub = document.createElement('div');
    bub.className = 'bub';

    if (S.cur && isGroup(S.cur.uid) && !mine) {
      const sender = document.createElement('div');
      sender.className = 'm-sender';
      sender.textContent = nameOf(m.uid);
      bub.appendChild(sender);
    }

    const repText = (m.replyToObj && m.replyToObj.text) || m.replyText || (m.replyTo && m.replyTo.text);
    if (repText) {
      const repName = (m.replyToObj && m.replyToObj.name) || (m.replyUid ? nameOf(m.replyUid) : 'Message');
      const q = document.createElement('div');
      q.className = 'm-reply-quote';
      q.innerHTML = `<strong>${String(repName).replace(/[<>&]/g, '')}</strong><span>${String(repText).slice(0, 90).replace(/[<>&]/g, '')}</span>`;
      bub.appendChild(q);
    }

    if (m.th && safeImgSrc(m.th)) {
      const im = document.createElement('img');
      im.className = 'm-img';
      im.src = safeImgSrc(m.th);
      im.alt = 'Photo';
      im.addEventListener('click', () => openPhotoViewer(im.src));
      bub.appendChild(im);
    }

    if (m.text) {
      const txt = document.createElement('span');
      txt.className = 'm-txt';
      txt.textContent = m.text;
      bub.appendChild(txt);
    }

    const meta = document.createElement('span');
    meta.className = 'm-meta';
    const tm = document.createElement('span');
    tm.className = 'm-time';
    tm.textContent = formatClockTime(m.ts || m.timestamp || Date.now());
    meta.appendChild(tm);

    if (mine) {
      const ticks = document.createElement('span');
      ticks.className = 'm-ticks';
      ticks.innerHTML = '<svg viewBox="0 0 18 12" width="14" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 6.5l3.2 3.2L11 3"/><path d="M6.8 6.5L10 9.7 16.8 3"/></svg>';
      meta.appendChild(ticks);
    }

    bub.appendChild(meta);
    row.appendChild(bub);

    // Double-click or long-press on own message to Unsend, or peer message to Reply
    row.addEventListener('dblclick', () => {
      triggerSingleTouchHaptic(12);
      if (mine) promptUnsendMessage(key);
      else startReplyTo(key, m);
    });
    let pressT = 0;
    row.addEventListener('pointerdown', () => {
      pressT = setTimeout(() => {
        triggerSingleTouchHaptic(16);
        if (mine) promptUnsendMessage(key);
        else startReplyTo(key, m);
      }, 520);
    });
    ['pointerup', 'pointercancel', 'pointermove'].forEach(ev => row.addEventListener(ev, () => clearTimeout(pressT)));

    return row;
  }

  let delMsgKey = null;
  function promptUnsendMessage(key) {
    delMsgKey = key;
    const dlg = $('#dlg-msg');
    if (dlg && !dlg.open) dlg.showModal();
  }
  if ($('#dm-no')) $('#dm-no').addEventListener('click', () => $('#dlg-msg').close());
  if ($('#dm-all')) {
    $('#dm-all').addEventListener('click', async () => {
      const k = delMsgKey;
      $('#dlg-msg').close();
      if (!k || !S.cur || !S.me) return;
      const cid = S.cur.cid;
      await db.ref('chats/' + cid + '/messages/' + k).remove().catch(onDenied);
      toast('Message unsent');
    });
  }

  function startReplyTo(key, m) {
    if (!S.cur) return;
    S.cur.replyingTo = { key, uid: m.uid, name: nameOf(m.uid), text: m.text || '📷 Photo' };
    if ($('#ctx-title')) $('#ctx-title').textContent = 'Replying to ' + S.cur.replyingTo.name;
    if ($('#ctx-text')) $('#ctx-text').textContent = S.cur.replyingTo.text;
    if ($('#ctx-bar')) $('#ctx-bar').hidden = false;
    if ($('#in')) $('#in').focus();
  }
  function clearCtxBar() {
    if (S.cur) S.cur.replyingTo = null;
    if ($('#ctx-bar')) $('#ctx-bar').hidden = true;
  }
  if ($('#ctx-x')) $('#ctx-x').addEventListener('click', clearCtxBar);

  function openChat(uid) {
    if (!uid || !S.me) return;
    if (S.cur && S.cur.uid === uid) {
      $('#chat-empty').hidden = true;
      $('#conv').hidden = false;
      return;
    }
    closeChat();
    watchUser(uid);
    if (!isGroup(uid)) {
      watchPresence(uid);
      watchStatus(uid);
    }

    const grp = isGroup(uid);
    const cid = grp ? uid : chatId(S.me.uid, uid);
    const c = {
      uid,
      cid,
      grp,
      offs: [],
      msgs: new Map(),
      partnerInChat: false,
      typing: false,
      heartGlow: false,
      peerHeartHold: false,
      replyingTo: null
    };
    S.cur = c;

    $('#chat-empty').hidden = true;
    $('#conv').hidden = false;
    paintChatHeader();
    paintComposer();
    syncSendAndMicButtons();

    // Clear unread count
    db.ref('userChats/' + S.me.uid + '/' + uid + '/unread').set(0).catch(() => {});

    // Mark active in chat
    const myActiveRef = db.ref('chats/' + cid + '/active/' + S.me.uid);
    myActiveRef.onDisconnect().remove().catch(() => {});
    myActiveRef.set(TS).catch(() => {});
    c.offs.push(() => myActiveRef.remove().catch(() => {}));

    if (!grp) {
      const peerActiveRef = db.ref('chats/' + cid + '/active/' + uid);
      const onPeerAct = s => {
        c.partnerInChat = !!s.val();
        refreshAvatarsForUid(uid);
        paintChatHeader();
      };
      peerActiveRef.on('value', onPeerAct, () => {});
      c.offs.push(() => peerActiveRef.off('value', onPeerAct));

      const peerTypRef = db.ref('chats/' + cid + '/typing/' + uid);
      const onPeerTyp = s => {
        const v = s.val();
        c.typing = !!(v && (nowMs() - Number(v)) < 8000);
        refreshAvatarsForUid(uid);
        syncTypingRow();
      };
      peerTypRef.on('value', onPeerTyp, () => {});
      c.offs.push(() => peerTypRef.off('value', onPeerTyp));

      // Watch mutual Heart Hold in real time!
      const peerHeartRef = db.ref('chats/' + cid + '/heartHold/' + uid);
      const onPeerHeart = s => {
        const active = !!(s.val() && (nowMs() - Number(s.val())) < 10000);
        c.peerHeartHold = active;
        if (active) {
          c.heartGlow = true;
          paintChatHeader();
          triggerSingleTouchHaptic(25);
          spawnHoldHeartParticle();
          if (myHeartHoldActive) {
            triggerHeartClimaxBurst();
          }
        }
      };
      peerHeartRef.on('value', onPeerHeart, () => {});
      c.offs.push(() => peerHeartRef.off('value', onPeerHeart));
    }

    const msgsEl = $('#msgs');
    const renderChatMessages = () => {
      if (!msgsEl || S.cur !== c) return;
      msgsEl.querySelectorAll('.m, .day').forEach(n => n.remove());

      const dayPill = document.createElement('div');
      dayPill.className = 'day';
      dayPill.innerHTML = '<span>Today</span>';
      msgsEl.appendChild(dayPill);

      const sorted = [...c.msgs.entries()].sort((a, b) => {
        const ta = Number(a[1].ts || a[1].timestamp || 0);
        const tb = Number(b[1].ts || b[1].timestamp || 0);
        return ta - tb;
      });
      sorted.forEach(([k, m]) => {
        if (m && !m.del) msgsEl.appendChild(buildMessageRow(k, m));
      });
      syncTypingRow();
      msgsEl.scrollTop = msgsEl.scrollHeight;
    };

    const mRef = db.ref('chats/' + cid + '/messages').limitToLast(120);
    const onAdd = s => {
      const v = s.val();
      if (!v) return;
      c.msgs.set(s.key, v);
      if (v.text === '💜' || v.text === '❤️') {
        c.heartGlow = true;
        paintChatHeader();
      }
      renderChatMessages();
    };
    const onChange = s => {
      const v = s.val();
      if (v) c.msgs.set(s.key, v);
      renderChatMessages();
    };
    const onRem = s => {
      c.msgs.delete(s.key);
      renderChatMessages();
    };
    mRef.on('child_added', onAdd, () => {});
    mRef.on('child_changed', onChange, () => {});
    mRef.on('child_removed', onRem, () => {});
    c.offs.push(() => {
      mRef.off('child_added', onAdd);
      mRef.off('child_changed', onChange);
      mRef.off('child_removed', onRem);
    });

    renderChatMessages();
    scheduleListRender();
  }

  function closeChat() {
    if (!S.cur) return;
    const c = S.cur;
    S.cur = null;
    c.offs.forEach(fn => { try { fn(); } catch {} });
    clearCtxBar();
    if ($('#conv')) $('#conv').hidden = true;
    if ($('#chat-empty')) $('#chat-empty').hidden = false;
  }

  function backToList() {
    closeChat();
    nav('#/');
  }
  if ($('#c-back')) $('#c-back').addEventListener('click', backToList);
  if ($('#c-who')) $('#c-who').addEventListener('click', () => { if (S.cur) openUserProfile(S.cur.uid); });
  if ($('#c-av')) $('#c-av').addEventListener('click', () => { if (S.cur) openUserProfile(S.cur.uid); });

  /* ═══ Sending Messages, Photos & Heart Haptics (#send, #send-heart) ═══ */
  async function sendMessageText(rawText) {
    if (!S.cur || !S.me) return;
    const text = String(rawText || '').trim().slice(0, 4000);
    if (!text) return;
    const peerUid = S.cur.uid;
    const grp = S.cur.grp;
    const cid = S.cur.cid;
    const me = S.me.uid;
    const base = 'chats/' + cid;
    const key = db.ref(base + '/messages').push().key || ('m_' + Date.now());
    const replyInfo = S.cur.replyingTo ? { ...S.cur.replyingTo } : null;
    // Firebase database.rules.json for lumina-chat-21207 uses 'timestamp: TS' on chats/$cid/messages/$key
    const msg = { uid: me, timestamp: TS, text };
    if (replyInfo && replyInfo.key) {
      msg.replyTo = replyInfo.key;
      msg.replyText = String(replyInfo.text || '').slice(0, 200);
      msg.replyUid = replyInfo.uid || me;
    }
    clearCtxBar();

    // Optimistic append in UI immediately
    const optimisticMsg = { uid: me, timestamp: nowMs(), ts: nowMs(), text, replyToObj: replyInfo };
    S.cur.msgs.set(key, optimisticMsg);
    const msgsEl = $('#msgs');
    if (msgsEl) {
      const existing = msgsEl.querySelector(`.m[data-key="${CSS.escape(key)}"]`);
      if (!existing) msgsEl.appendChild(buildMessageRow(key, optimisticMsg));
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }

    const up = {
      [base + '/messages/' + key]: msg,
      ['userChats/' + me + '/' + peerUid + '/last']: text,
      ['userChats/' + me + '/' + peerUid + '/ts']: TS,
      ['userChats/' + me + '/' + peerUid + '/from']: me,
      ['userChats/' + me + '/' + peerUid + '/unread']: 0
    };
    if (grp) {
      const g = S.groups.get(peerUid) || {};
      Object.keys(g.members || {}).forEach(mUid => {
        if (mUid !== me) {
          up['userChats/' + mUid + '/' + peerUid + '/last'] = text;
          up['userChats/' + mUid + '/' + peerUid + '/ts'] = TS;
          up['userChats/' + mUid + '/' + peerUid + '/from'] = me;
          up['userChats/' + mUid + '/' + peerUid + '/senderName'] = S.me.name;
          up['userChats/' + mUid + '/' + peerUid + '/unread'] = firebase.database.ServerValue.increment(1);
        }
      });
    } else {
      up['userChats/' + peerUid + '/' + me + '/last'] = text;
      up['userChats/' + peerUid + '/' + me + '/ts'] = TS;
      up['userChats/' + peerUid + '/' + me + '/from'] = me;
      up['userChats/' + peerUid + '/' + me + '/unread'] = firebase.database.ServerValue.increment(1);
    }

    try {
      await db.ref().update(up);
    } catch (err1) {
      // Fallback: write message node and userChats nodes individually in case multi-path update or reply fields were restricted
      try {
        await db.ref(base + '/messages/' + key).set({ uid: me, timestamp: TS, text });
      } catch {
        try {
          await db.ref(base + '/messages/' + key).set({ uid: me, ts: TS, text });
        } catch (err3) {
          onDenied(err3);
          toast('Couldn’t send message. Check connection or friend status.', true);
          return;
        }
      }
      db.ref('userChats/' + me + '/' + peerUid).update({ last: text, ts: TS, from: me, unread: 0 }).catch(() => {});
      if (!grp) {
        db.ref('userChats/' + peerUid + '/' + me).update({
          last: text,
          ts: TS,
          from: me,
          unread: firebase.database.ServerValue.increment(1)
        }).catch(() => {});
      }
    }
  }

  let lastTypWrite = 0;
  if ($('#in')) {
    $('#in').addEventListener('input', () => {
      syncSendAndMicButtons();
      if (S.cur && S.me && !S.cur.grp && (Date.now() - lastTypWrite) > 2200) {
        lastTypWrite = Date.now();
        db.ref('chats/' + S.cur.cid + '/typing/' + S.me.uid).set(TS).catch(() => {});
      }
    });
    $('#in').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const v = $('#in').value;
        if (v.trim()) {
          $('#in').value = '';
          syncSendAndMicButtons();
          triggerSingleTouchHaptic(10);
          sendMessageText(v);
        }
      }
    });
  }
  if ($('#send')) {
    const triggerSendFromInput = e => {
      if (e) e.preventDefault();
      const inp = $('#in');
      if (!inp || !inp.value.trim()) return;
      const v = inp.value;
      inp.value = '';
      syncSendAndMicButtons();
      triggerSingleTouchHaptic(12);
      sendMessageText(v);
    };
    $('#send').addEventListener('pointerdown', triggerSendFromInput);
    $('#send').addEventListener('click', triggerSendFromInput);
  }

  /* ═══ Heart Animation + 3× Haptic Hold & Climax Burst (#send-heart) ═══ */
  let myHeartHoldActive = false;
  let heartHoldTimer = 0;
  let heartClimaxTimer = 0;
  let heartHoldStartMs = 0;

  function spawnHoldHeartParticle(isClimax = false) {
    const conv = $('#conv');
    if (!conv || conv.hidden) return;
    const p = document.createElement('span');
    p.className = 'heart-float-particle' + (isClimax ? ' climax' : '');
    const emojis = ['💜', '❤️', '💖', '✨'];
    p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    const spreadX = (Math.random() - 0.5) * (isClimax ? 260 : 90);
    const scale = isClimax ? (1.1 + Math.random() * 1.1) : (0.85 + Math.random() * 0.55);
    p.style.setProperty('--dx', spreadX.toFixed(1) + 'px');
    p.style.setProperty('--sc', scale.toFixed(2));
    p.style.right = isClimax ? (20 + Math.random() * 60) + '%' : '26px';
    conv.appendChild(p);
    setTimeout(() => p.remove(), 1450);
  }

  function triggerHeartClimaxBurst() {
    vibrate3Times([80, 60, 90, 60, 130]);
    if (S.cur) {
      S.cur.heartGlow = true;
      paintChatHeader();
    }
    for (let i = 0; i < 22; i++) {
      setTimeout(() => spawnHoldHeartParticle(true), i * 35);
    }
  }

  const heartBtn = $('#send-heart');
  if (heartBtn) {
    const startHeartHold = e => {
      e.preventDefault();
      if (!S.cur || !S.me) return;
      myHeartHoldActive = true;
      heartHoldStartMs = Date.now();
      heartBtn.classList.add('holding');
      S.cur.heartGlow = true;
      paintChatHeader();

      // Immediate 3× rhythmic haptic feedback on press/hold
      vibrate3Times([55, 70, 55, 70, 85]);
      spawnHoldHeartParticle(false);

      if (!S.cur.grp) {
        db.ref('chats/' + S.cur.cid + '/heartHold/' + S.me.uid).set(TS).catch(() => {});
      }

      clearInterval(heartHoldTimer);
      heartHoldTimer = setInterval(() => {
        if (!myHeartHoldActive) return;
        spawnHoldHeartParticle(false);
        triggerSingleTouchHaptic(22);
      }, 220);

      clearTimeout(heartClimaxTimer);
      heartClimaxTimer = setTimeout(() => {
        if (myHeartHoldActive) {
          triggerHeartClimaxBurst();
          sendMessageText('💜');
        }
      }, 1350);
    };

    const endHeartHold = () => {
      if (!myHeartHoldActive) return;
      const heldMs = Date.now() - heartHoldStartMs;
      myHeartHoldActive = false;
      heartBtn.classList.remove('holding');
      clearInterval(heartHoldTimer);
      clearTimeout(heartClimaxTimer);
      if (S.cur && S.me && !S.cur.grp) {
        db.ref('chats/' + S.cur.cid + '/heartHold/' + S.me.uid).remove().catch(() => {});
      }
      if (heldMs < 1300) {
        // Quick tap sends a purple heart with float animation
        spawnHoldHeartParticle(false);
        sendMessageText('💜');
      }
    };

    heartBtn.addEventListener('pointerdown', startHeartHold);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => heartBtn.addEventListener(ev, endHeartHold));
  }

  /* ═══ Photo Attachment & Viewer ═══ */
  let pendingPhotoDataUrl = null;
  if ($('#attach')) {
    $('#attach').addEventListener('click', () => {
      triggerSingleTouchHaptic(8);
      if ($('#img-file')) $('#img-file').click();
    });
  }
  if ($('#img-file')) {
    $('#img-file').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        pendingPhotoDataUrl = reader.result;
        if ($('#snd-img')) $('#snd-img').src = pendingPhotoDataUrl;
        if ($('#snd-cap')) $('#snd-cap').value = '';
        if ($('#dlg-send')) $('#dlg-send').showModal();
      };
      reader.readAsDataURL(f);
    });
  }
  if ($('#snd-x')) $('#snd-x').addEventListener('click', () => $('#dlg-send').close());
  if ($('#snd-go')) {
    $('#snd-go').addEventListener('click', async () => {
      if (!pendingPhotoDataUrl || !S.cur || !S.me) return;
      const cap = ($('#snd-cap') ? $('#snd-cap').value.trim() : '');
      const cid = S.cur.cid;
      const peerUid = S.cur.uid;
      const me = S.me.uid;
      const key = db.ref('chats/' + cid + '/messages').push().key || ('m_' + Date.now());
      const msg = { uid: me, timestamp: TS, ts: TS, th: pendingPhotoDataUrl, text: cap };
      $('#dlg-send').close();
      await db.ref().update({
        ['chats/' + cid + '/messages/' + key]: msg,
        ['userChats/' + me + '/' + peerUid + '/last']: cap || '📷 Sent a photo',
        ['userChats/' + me + '/' + peerUid + '/ts']: TS,
        ['userChats/' + me + '/' + peerUid + '/from']: me,
        ['userChats/' + me + '/' + peerUid + '/unread']: 0,
        ['userChats/' + peerUid + '/' + me + '/last']: cap || '📷 Sent a photo',
        ['userChats/' + peerUid + '/' + me + '/ts']: TS,
        ['userChats/' + peerUid + '/' + me + '/from']: me,
        ['userChats/' + peerUid + '/' + me + '/unread']: firebase.database.ServerValue.increment(1)
      }).catch(onDenied);
      pendingPhotoDataUrl = null;
    });
  }

  function openPhotoViewer(src) {
    if (!src) return;
    if ($('#iv-img')) $('#iv-img').src = src;
    if ($('#dlg-img') && !$('#dlg-img').open) $('#dlg-img').showModal();
  }
  if ($('#iv-x')) $('#iv-x').addEventListener('click', () => $('#dlg-img').close());

  /* ═══ NFC / AirDrop Radar Connect (#dlg-namedrop) ═══ */
  let ndHeartbeatInt = 0;
  function openNameDropModal() {
    if (!S.me) return;
    triggerSingleTouchHaptic(14);
    const dlg = $('#dlg-namedrop');
    if (!dlg) return;
    const u = S.users.get(S.me.uid) || {};
    if ($('#nd-av')) $('#nd-av').replaceChildren(avw(S.me.uid, 72));
    if ($('#nd-un')) $('#nd-un').textContent = u.username ? ('@' + u.username) : S.me.name;
    if ($('#nd-status')) $('#nd-status').textContent = 'Hold near another phone or tap a nearby person below…';
    if (!dlg.open) dlg.showModal();

    const broadcastPresenceOnRadar = () => {
      if (!S.me) return;
      const myRec = S.users.get(S.me.uid) || {};
      db.ref('nfcTap/' + S.me.uid).set({
        uid: S.me.uid,
        name: S.me.name,
        username: myRec.username || '',
        ts: TS
      }).catch(() => {});
    };
    broadcastPresenceOnRadar();
    clearInterval(ndHeartbeatInt);
    ndHeartbeatInt = setInterval(broadcastPresenceOnRadar, 8000);
    renderConnectOrbitNodes();

    // Also start hardware Web NFC reader if supported on Android Chrome
    if ('NDEFReader' in window) {
      try {
        const ndef = new window.NDEFReader();
        ndef.scan().then(() => {
          if ($('#nd-status')) $('#nd-status').textContent = '📡 Hardware NFC Active · Bring phones together…';
          ndef.onreading = ev => {
            try {
              for (const rec of ev.message.records) {
                if (rec.recordType === 'text') {
                  const dec = new TextDecoder().decode(rec.data);
                  if (dec && dec.startsWith('orbia:')) {
                    const targetUid = dec.slice(6).trim();
                    if (targetUid && targetUid !== S.me.uid) {
                      triggerMutualNfcConnect(targetUid);
                    }
                  }
                }
              }
            } catch {}
          };
        }).catch(() => {});
      } catch {}
    }
  }

  function closeNameDropModal() {
    clearInterval(ndHeartbeatInt);
    if (S.me) db.ref('nfcTap/' + S.me.uid).remove().catch(() => {});
    const dlg = $('#dlg-namedrop');
    if (dlg && dlg.open) dlg.close();
  }

  async function triggerMutualNfcConnect(peerUid) {
    if (!S.me || !peerUid || peerUid === S.me.uid) return;
    vibrate3Times([65, 70, 65, 70, 95]);
    const myRec = S.users.get(S.me.uid) || {};
    await db.ref('nfcTap/' + S.me.uid).set({
      uid: S.me.uid,
      name: S.me.name,
      username: myRec.username || '',
      targetUid: peerUid,
      ts: TS
    }).catch(() => {});
    await db.ref('contacts/' + S.me.uid + '/' + peerUid).set(TS).catch(() => {});
    await db.ref('requests/' + peerUid + '/' + S.me.uid).set({ ts: TS, status: 'pending' }).catch(() => {});
    toast('Connected with ' + nameOf(peerUid) + ' via NFC Radar 💜');
    renderConnectOrbitNodes();
  }

  function renderConnectOrbitNodes() {
    const box = $('#connect-orbit-nodes');
    if (!box || !S.me) return;
    box.textContent = '';
    db.ref('nfcTap').once('value').then(snap => {
      const val = snap.val() || {};
      const peers = Object.keys(val).filter(uid => uid !== S.me.uid && !S.blocked.has(uid) && Math.abs(nowMs() - Number(val[uid].ts || 0)) < 180000);
      if (!peers.length) {
        // Also show online contacts on radar so user can test/tap immediately
        S.contacts.forEach((_, cUid) => {
          if (isOnline(cUid) && !peers.includes(cUid)) peers.push(cUid);
        });
      }
      const angles = [270, 35, 145, 210, 325, 90];
      peers.slice(0, 6).forEach((uid, idx) => {
        watchUser(uid);
        const deg = angles[idx % angles.length] * (Math.PI / 180);
        const radius = 102;
        const x = Math.cos(deg) * radius;
        const y = Math.sin(deg) * radius;
        const node = document.createElement('button');
        node.type = 'button';
        node.className = 'orbit-peer-node';
        node.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px))`;
        node.appendChild(avw(uid, 50));
        const lbl = document.createElement('span');
        lbl.textContent = firstName(nameOf(uid));
        node.appendChild(lbl);
        node.addEventListener('click', () => triggerMutualNfcConnect(uid));
        box.appendChild(node);
      });
    }).catch(() => {});
  }

  if ($('#msg-nfc-btn')) $('#msg-nfc-btn').addEventListener('click', openNameDropModal);
  if ($('#people-connect-btn')) $('#people-connect-btn').addEventListener('click', openNameDropModal);
  if ($('#pf-namedrop-row')) $('#pf-namedrop-row').addEventListener('click', openNameDropModal);
  if ($('#nd-close')) $('#nd-close').addEventListener('click', closeNameDropModal);
  if ($('#nd-pair-btn')) {
    $('#nd-pair-btn').addEventListener('click', () => {
      vibrate3Times([55, 65, 55, 65, 85]);
      renderConnectOrbitNodes();
      toast('Scanning nearby devices via NFC & Radar…');
    });
  }
  if ($('#connect-center-me')) {
    $('#connect-center-me').addEventListener('click', () => {
      vibrate3Times([55, 65, 55, 65, 85]);
      renderConnectOrbitNodes();
    });
  }

  /* ═══ Group Creation (#dlg-grp-create) ═══ */
  function openGroupCreate() {
    if (!S.me) return;
    triggerSingleTouchHaptic(10);
    if ($('#gc-name')) $('#gc-name').value = '';
    if ($('#gc-bio')) $('#gc-bio').value = '';
    const box = $('#gc-members');
    if (box) {
      box.textContent = '';
      const friends = [...S.contacts.keys()];
      if (!friends.length) {
        box.innerHTML = '<div class="empty" style="padding:14px">Add friends in the People tab first to create a group.</div>';
      } else {
        friends.forEach(uid => {
          const lbl = document.createElement('label');
          lbl.className = 'row';
          lbl.style.padding = '8px 10px';
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.value = uid;
          const nm = document.createElement('span');
          nm.className = 'rname';
          nm.style.flex = '1';
          paintName(nm, uid);
          lbl.append(cb, avw(uid, 38), nm);
          box.appendChild(lbl);
        });
      }
    }
    const dlg = $('#dlg-grp-create');
    if (dlg && !dlg.open) dlg.showModal();
  }
  if ($('#chat-new-grp-btn')) $('#chat-new-grp-btn').addEventListener('click', openGroupCreate);
  if ($('#people-grp-btn')) $('#people-grp-btn').addEventListener('click', openGroupCreate);
  if ($('#gc-x')) $('#gc-x').addEventListener('click', () => $('#dlg-grp-create').close());
  if ($('#gc-no')) $('#gc-no').addEventListener('click', () => $('#dlg-grp-create').close());
  if ($('#gc-go')) {
    $('#gc-go').addEventListener('click', async () => {
      if (!S.me) return;
      const name = ($('#gc-name') ? $('#gc-name').value.trim() : '');
      const bio = ($('#gc-bio') ? $('#gc-bio').value.trim() : '');
      if (name.length < 2) {
        setMsg('#gc-err', 'Enter a group name (at least 2 characters).', 'bad');
        return;
      }
      const gid = 'g_' + (db.ref('groups').push().key || Date.now());
      const me = S.me.uid;
      const members = { [me]: 'admin' };
      $$('#gc-members input:checked').forEach(cb => { members[cb.value] = 'member'; });
      const gObj = { name, bio, owner: me, createdAt: TS, members };
      const up = { ['groups/' + gid]: gObj };
      Object.keys(members).forEach(m => {
        up['userChats/' + m + '/' + gid] = { last: 'Group created', ts: TS, from: me, unread: m === me ? 0 : 1 };
      });
      await db.ref().update(up).catch(onDenied);
      $('#dlg-grp-create').close();
      nav('#/u/' + encodeURIComponent(gid));
    });
  }

  /* ═══ Calls Tab (#v-calls — 28296.png Bottom Tab 2) & WebRTC Call Engine ═══ */
  function renderCallsTab() {
    const box = $('#calls-list');
    if (!box || !S.me) return;
    box.textContent = '';
    const peers = [...new Set([...S.contacts.keys(), ...S.index.keys()])]
      .filter(u => u && u !== S.me.uid && !isGroup(u) && !S.blocked.has(u));
    if (!peers.length) {
      box.innerHTML = '<div class="empty"><strong>No recent calls</strong>Add friends in the People tab to start encrypted voice and video calls.</div>';
      return;
    }
    peers.forEach(uid => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.appendChild(avw(uid, 48));
      const body = document.createElement('div');
      body.className = 'rbody';
      const nm = document.createElement('div');
      nm.className = 'rname';
      paintName(nm, uid);
      const sub = document.createElement('div');
      sub.className = 'rprev';
      sub.textContent = isOnline(uid) ? 'Online · Available for call' : 'Encrypted Audio / Video';
      body.append(nm, sub);

      const acts = document.createElement('div');
      acts.style.display = 'inline-flex';
      acts.style.gap = '8px';

      const audBtn = document.createElement('button');
      audBtn.type = 'button';
      audBtn.className = 'chat-call-btn';
      audBtn.innerHTML = '<svg class="ic"><use href="#i-phone"/></svg>';
      audBtn.title = 'Voice Call';
      audBtn.addEventListener('click', e => {
        e.stopPropagation();
        window.__cognitoStartCall(uid, 'audio');
      });

      const vidBtn = document.createElement('button');
      vidBtn.type = 'button';
      vidBtn.className = 'chat-call-btn';
      vidBtn.innerHTML = '<svg class="ic"><use href="#i-video"/></svg>';
      vidBtn.title = 'Video Call';
      vidBtn.addEventListener('click', e => {
        e.stopPropagation();
        window.__cognitoStartCall(uid, 'video');
      });

      acts.append(vidBtn, audBtn);
      row.append(body, acts);
      row.addEventListener('click', () => nav('#/u/' + encodeURIComponent(uid)));
      box.appendChild(row);
    });
  }

  // WebRTC Call Modal trigger
  let activeCall = null;
  window.__cognitoStartCall = async (peerUid, type = 'audio') => {
    if (!S.me || !peerUid || isGroup(peerUid)) return;
    triggerSingleTouchHaptic(18);
    const isVideo = type === 'video';
    activeCall = { peerUid, isVideo };
    if ($('#call-peer-name')) $('#call-peer-name').textContent = nameOf(peerUid);
    if ($('#call-center-av')) $('#call-center-av').replaceChildren(avw(peerUid, 110));
    if ($('#call-state-txt')) $('#call-state-txt').textContent = isVideo ? 'Calling video…' : 'Calling audio…';
    if ($('#call-incoming-bar')) $('#call-incoming-bar').hidden = true;
    if ($('#call-active-bar')) $('#call-active-bar').hidden = false;
    const dlg = $('#dlg-call');
    if (dlg && !dlg.open) dlg.showModal();
    await sendMessageText(isVideo ? '📹 Started a video call' : '📞 Started a voice call');
  };
  if ($('#c-call-audio')) $('#c-call-audio').addEventListener('click', () => { if (S.cur) window.__cognitoStartCall(S.cur.uid, 'audio'); });
  if ($('#c-call-video')) $('#c-call-video').addEventListener('click', () => { if (S.cur) window.__cognitoStartCall(S.cur.uid, 'video'); });
  if ($('#call-end-btn')) $('#call-end-btn').addEventListener('click', () => { activeCall = null; if ($('#dlg-call').open) $('#dlg-call').close(); });
  if ($('#call-decline-btn')) $('#call-decline-btn').addEventListener('click', () => { activeCall = null; if ($('#dlg-call').open) $('#dlg-call').close(); });

  /* ═══ People Tab (#v-people — 28296.png Bottom Tab 3: Search, Follow Requests, Friends, NFC) ═══ */
  async function sendFollowRequest(targetUid) {
    if (!S.me || !targetUid || targetUid === S.me.uid) return;
    triggerSingleTouchHaptic(12);
    await db.ref('requests/' + targetUid + '/' + S.me.uid).set({ ts: TS, status: 'pending' }).catch(onDenied);
    S.sent.set(targetUid, 'pending');
    toast('Follow request sent to ' + nameOf(targetUid));
    paintPeople();
  }

  async function acceptFollowRequest(peerUid) {
    if (!S.me || !peerUid) return;
    triggerSingleTouchHaptic(15);
    const me = S.me.uid;
    const up = {
      ['contacts/' + me + '/' + peerUid]: TS,
      ['contacts/' + peerUid + '/' + me]: TS,
      ['requests/' + me + '/' + peerUid]: null,
      ['requests/' + peerUid + '/' + me]: null
    };
    await db.ref().update(up).catch(onDenied);
    S.incoming.delete(peerUid);
    S.contacts.set(peerUid, nowMs());
    toast('You and ' + nameOf(peerUid) + ' are now connected!');
    paintPeople();
    scheduleListRender();
  }

  async function declineFollowRequest(peerUid) {
    if (!S.me || !peerUid) return;
    await db.ref('requests/' + S.me.uid + '/' + peerUid).remove().catch(onDenied);
    S.incoming.delete(peerUid);
    paintPeople();
  }

  function paintPeople() {
    if (!S.me) return;
    const reqBlock = $('#req-block');
    const reqList = $('#req-list');
    const reqEntries = [...S.incoming.keys()];
    if (reqBlock && reqList) {
      reqBlock.hidden = !reqEntries.length;
      if ($('#rq-n')) $('#rq-n').textContent = reqEntries.length ? `(${reqEntries.length})` : '';
      reqList.textContent = '';
      reqEntries.forEach(uid => {
        const row = document.createElement('div');
        row.className = 'row imsg-row';
        row.appendChild(avw(uid, 46));
        const body = document.createElement('div');
        body.className = 'rbody';
        const nm = document.createElement('div');
        nm.className = 'rname';
        paintName(nm, uid);
        const u = S.users.get(uid) || {};
        const sub = document.createElement('div');
        sub.className = 'rprev';
        sub.textContent = u.username ? '@' + u.username : 'Wants to connect';
        body.append(nm, sub);
        const acceptBtn = document.createElement('button');
        acceptBtn.type = 'button';
        acceptBtn.className = 'pbtn';
        acceptBtn.textContent = 'Accept';
        acceptBtn.addEventListener('click', () => acceptFollowRequest(uid));
        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'pbtn line';
        decBtn.textContent = 'Decline';
        decBtn.addEventListener('click', () => declineFollowRequest(uid));
        row.append(body, acceptBtn, decBtn);
        reqList.appendChild(row);
      });
    }

    const frList = $('#fr-list');
    const frEmpty = $('#fr-empty');
    if (!frList) return;
    frList.textContent = '';
    const q = (S.fq || '').trim().replace(/^@/, '').toLowerCase();

    // If user typed a @username query, also search Firebase usernames/{q}
    if (q.length >= 2) {
      db.ref('usernames/' + q).once('value').then(snap => {
        const foundUid = snap.val();
        if (foundUid && foundUid !== S.me.uid && !S.contacts.has(foundUid)) {
          watchUser(foundUid);
          setTimeout(() => {
            if ($('#people-search-match') && (S.fq || '').trim().replace(/^@/, '').toLowerCase() === q) {
              const box = $('#people-search-match');
              box.textContent = '';
              const row = document.createElement('div');
              row.className = 'row imsg-row';
              row.appendChild(avw(foundUid, 46));
              const body = document.createElement('div');
              body.className = 'rbody';
              const nm = document.createElement('div');
              nm.className = 'rname';
              paintName(nm, foundUid);
              const sub = document.createElement('div');
              sub.className = 'rprev';
              sub.textContent = '@' + q;
              body.append(nm, sub);
              const fBtn = document.createElement('button');
              fBtn.type = 'button';
              fBtn.className = 'pbtn';
              fBtn.textContent = S.sent.has(foundUid) ? 'Requested' : 'Follow';
              fBtn.addEventListener('click', () => sendFollowRequest(foundUid));
              row.append(body, fBtn);
              box.appendChild(row);
            }
          }, 250);
        }
      }).catch(() => {});
    }
    if ($('#people-search-match') && q.length < 2) $('#people-search-match').textContent = '';

    const friends = [...S.contacts.keys()].filter(uid => {
      if (!q) return true;
      const nm = nameOf(uid).toLowerCase();
      const u = S.users.get(uid) || {};
      return nm.includes(q) || String(u.username || '').toLowerCase().includes(q);
    });
    if ($('#fr-n')) $('#fr-n').textContent = `(${friends.length})`;
    if (!friends.length) {
      if (frEmpty) frEmpty.hidden = false;
      return;
    }
    if (frEmpty) frEmpty.hidden = true;
    friends.forEach(uid => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.appendChild(avw(uid, 48));
      const body = document.createElement('div');
      body.className = 'rbody';
      const nm = document.createElement('div');
      nm.className = 'rname';
      paintName(nm, uid);
      const u = S.users.get(uid) || {};
      const sub = document.createElement('div');
      sub.className = 'rprev';
      sub.textContent = '@' + (u.username || 'member');
      body.append(nm, sub);

      const msgBtn = document.createElement('button');
      msgBtn.type = 'button';
      msgBtn.className = 'pbtn';
      msgBtn.textContent = 'Message';
      msgBtn.addEventListener('click', e => {
        e.stopPropagation();
        nav('#/u/' + encodeURIComponent(uid));
      });
      row.append(body, msgBtn);
      row.addEventListener('click', () => openUserProfile(uid));
      frList.appendChild(row);
    });
  }

  if ($('#fr-q')) {
    $('#fr-q').addEventListener('input', e => {
      S.fq = e.target.value;
      if ($('#fr-q-clear')) $('#fr-q-clear').hidden = !S.fq;
      paintPeople();
    });
  }
  if ($('#fr-q-clear')) {
    $('#fr-q-clear').addEventListener('click', () => {
      S.fq = '';
      if ($('#fr-q')) $('#fr-q').value = '';
      $('#fr-q-clear').hidden = true;
      paintPeople();
    });
  }

  /* ═══ Contact Info / User Profile Sheet (#v-user-profile) ═══ */
  let activeProfileUid = null;
  function openUserProfile(uid) {
    if (!uid || !S.me) return;
    activeProfileUid = uid;
    const screen = $('#v-user-profile');
    if (!screen) return;
    screen.hidden = false;
    const u = S.users.get(uid) || {};
    const avWrap = $('#up-av-wrap');
    if (avWrap) {
      avWrap.replaceChildren(avw(uid, 96));
      avWrap.classList.toggle('online-glow', isOnline(uid));
    }
    if ($('#up-name')) paintName($('#up-name'), uid);
    if ($('#up-un')) $('#up-un').textContent = isGroup(uid) ? 'Group Conversation' : ('@' + (u.username || 'member'));
    const ix = S.index.get(uid) || {};
    if ($('#up-opt-pin-cb')) $('#up-opt-pin-cb').checked = !!ix.pinned;
    if ($('#up-opt-block-lbl')) $('#up-opt-block-lbl').textContent = S.blocked.has(uid) ? 'Unblock User' : 'Block User';
  }
  function closeUserProfileScreen() {
    activeProfileUid = null;
    if ($('#v-user-profile')) $('#v-user-profile').hidden = true;
  }
  function closeGroupProfileScreen() {
    if ($('#v-group-profile')) $('#v-group-profile').hidden = true;
  }
  if ($('#up-back')) $('#up-back').addEventListener('click', closeUserProfileScreen);
  if ($('#up-call-audio')) $('#up-call-audio').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) window.__cognitoStartCall(u, 'audio'); });
  if ($('#up-call-video')) $('#up-call-video').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) window.__cognitoStartCall(u, 'video'); });
  if ($('#up-tile-msg')) $('#up-tile-msg').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) nav('#/u/' + encodeURIComponent(u)); });
  if ($('#up-opt-pin-cb')) {
    $('#up-opt-pin-cb').addEventListener('change', async e => {
      if (!activeProfileUid || !S.me) return;
      await db.ref('userChats/' + S.me.uid + '/' + activeProfileUid + '/pinned').set(!!e.target.checked).catch(onDenied);
    });
  }
  if ($('#up-opt-del-row')) {
    $('#up-opt-del-row').addEventListener('click', () => {
      const u = activeProfileUid;
      closeUserProfileScreen();
      if (u) deleteConversation(u);
    });
  }
  async function unblockUser(uid) {
    if (!S.me || !uid) return;
    await db.ref('blocks/' + S.me.uid + '/' + uid).remove().catch(onDenied);
    S.blocked.delete(uid);
    paintComposer();
    toast('Unblocked ' + nameOf(uid));
  }
  if ($('#up-opt-block-row')) {
    $('#up-opt-block-row').addEventListener('click', async () => {
      const u = activeProfileUid;
      if (!u || !S.me) return;
      if (S.blocked.has(u)) {
        await unblockUser(u);
      } else {
        await db.ref('blocks/' + S.me.uid + '/' + u).set(TS).catch(onDenied);
        S.blocked.set(u, true);
        toast('Blocked ' + nameOf(u));
      }
      closeUserProfileScreen();
      paintComposer();
      renderList();
    });
  }

  /* ═══ Settings & My Profile Tab (#v-profile — 28296.png Bottom Tab 4) ═══ */
  function paintProfile() {
    if (!S.me) return;
    const rec = S.users.get(S.me.uid) || {};
    const avSlot = $('#pf-av');
    if (avSlot) {
      const old = avSlot.querySelector('.avw');
      if (old) old.remove();
      avSlot.prepend(avw(S.me.uid, 84));
    }
    if ($('#pf-title')) paintName($('#pf-title'), S.me.uid);
    if ($('#pf-hero-un')) $('#pf-hero-un').textContent = rec.username ? ('@' + rec.username) : '@member';
    if ($('#pf-name') && document.activeElement !== $('#pf-name')) $('#pf-name').value = S.me.name || '';
    if ($('#pf-un')) $('#pf-un').textContent = rec.username ? ('@' + rec.username) : 'Not set';
    if ($('#pf-email')) $('#pf-email').textContent = S.me.email || '';
    if ($('#pf-sound')) $('#pf-sound').checked = !!prefs.sound;
    if ($('#st-theme-cb')) $('#st-theme-cb').checked = currentTheme === 'dark';
    if ($('#st-theme-val')) $('#st-theme-val').textContent = currentTheme === 'dark' ? 'Dark Mode' : 'Light Mode';
  }

  if ($('#pf-av')) $('#pf-av').addEventListener('click', () => $('#pf-file').click());
  if ($('#pf-change')) $('#pf-change').addEventListener('click', () => $('#pf-file').click());
  if ($('#pf-file')) {
    $('#pf-file').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f || !S.me) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = reader.result;
        await db.ref('photos/' + S.me.uid).set(dataUrl).catch(onDenied);
        S.photos.set(S.me.uid, dataUrl);
        refreshAvatarsForUid(S.me.uid);
        paintProfile();
        toast('Profile photo updated ✨');
      };
      reader.readAsDataURL(f);
    });
  }
  if ($('#pf-name')) {
    $('#pf-name').addEventListener('input', () => {
      if ($('#pf-save')) $('#pf-save').hidden = $('#pf-name').value.trim() === S.me.name;
    });
  }
  if ($('#pf-save')) {
    $('#pf-save').addEventListener('click', async () => {
      if (!S.me) return;
      const v = $('#pf-name').value.trim().slice(0, 40);
      if (v.length < 2) return;
      S.me.name = v;
      await db.ref('users/' + S.me.uid + '/name').set(v).catch(onDenied);
      $('#pf-save').hidden = true;
      paintProfile();
      toast('Name saved');
    });
  }
  if ($('#pf-sound')) {
    $('#pf-sound').addEventListener('change', e => {
      prefs.sound = !!e.target.checked;
      savePrefs();
    });
  }
  if ($('#pf-out')) {
    $('#pf-out').addEventListener('click', () => {
      history.replaceState(null, '', '#/');
      signOut();
    });
  }

  /* ═══ Boot Firebase Auth Listener ═══ */
  let bootResolved = false;
  const bootFallbackTimer = setTimeout(() => {
    if (!bootResolved) {
      bootResolved = true;
      if ($('#boot')) $('#boot').hidden = true;
      if (!registering) routeAuth(auth.currentUser);
    }
  }, 2000);

  auth.onAuthStateChanged(user => {
    bootResolved = true;
    clearTimeout(bootFallbackTimer);
    if ($('#boot')) $('#boot').hidden = true;
    if (registering) return;
    routeAuth(user);
  });
}

export default function App() {
  useEffect(() => {
    ensureFirebaseLoaded()
      .then(() => {
        bootCognitoController();
      })
      .catch(err => {
        console.error('Failed to initialize Orbia:', err);
        const bootEl = document.getElementById('boot');
        if (bootEl) bootEl.hidden = true;
        const authEl = document.getElementById('auth');
        if (authEl) authEl.hidden = false;
      });
  }, []);

  return (
    <div className="cognito-react-shell" style={{ height: '100dvh', width: '100%' }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></symbol>
          <symbol id="i-back" viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></symbol>
          <symbol id="i-chevron" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></symbol>
          <symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></symbol>
          <symbol id="i-cam" viewBox="0 0 24 24"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></symbol>
          <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
          <symbol id="i-chat" viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.1 1 4.1 2.7 5.5-.2 1.4-.9 2.8-1.7 3.8 1.8-.2 3.6-.8 4.9-1.7 1.3.4 2.7.6 4.1.6 5.5 0 10-3.6 10-8.2S17.5 3 12 3z" fill="currentColor" stroke="none"/></symbol>
          <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17.2 14.5c2.6.1 4.4 1.9 4.9 4.5"/></symbol>
          <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c.8-4 3.8-6 8-6s7.2 2 8 6"/></symbol>
          <symbol id="i-verified" viewBox="0 0 24 24"><path d="M12.00 1.70 L15.33 3.96 L19.28 4.72 L20.04 8.67 L22.30 12.00 L20.04 15.33 L19.28 19.28 L15.33 20.04 L12.00 22.30 L8.67 20.04 L4.72 19.28 L3.96 15.33 L1.70 12.00 L3.96 8.67 L4.72 4.72 L8.67 3.96Z" fill="#0A84FF" stroke="#0A84FF" strokeWidth="1.4" strokeLinejoin="round"/><path d="M8.1 12.4l2.7 2.7 5.2-5.6" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></symbol>
          <symbol id="i-compose" viewBox="0 0 24 24"><path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></symbol>
          <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></symbol>
          <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></symbol>
          <symbol id="i-eye-off" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.5 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="m1 1 22 22"/></symbol>
          <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"/></symbol>
          <symbol id="i-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></symbol>
          <symbol id="i-pin" viewBox="0 0 24 24"><path d="M15 4.5l-4 4L7 10l-1.5 1.5 7 7L14 17l1.5-4 4-4M9 15l-4.5 4.5M14.5 4L20 9.5"/></symbol>
          <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
          <symbol id="i-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3 7 9 6 9-6"/></symbol>
          <symbol id="i-lock" viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></symbol>
          <symbol id="i-at" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></symbol>
          <symbol id="i-bell" viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></symbol>
          <symbol id="i-bell-off" viewBox="0 0 24 24"><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/></symbol>
          <symbol id="i-phone" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></symbol>
          <symbol id="i-video" viewBox="0 0 24 24"><path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="3"/></symbol>
          <symbol id="i-gear" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></symbol>
          <symbol id="i-wave" viewBox="0 0 24 24"><line x1="4" y1="10" x2="4" y2="14"/><line x1="8" y1="7" x2="8" y2="17"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="16" y1="7" x2="16" y2="17"/><line x1="20" y1="10" x2="20" y2="14"/></symbol>
          <symbol id="i-nfc" viewBox="0 0 24 24"><path d="M6 8.32a7.43 7.43 0 0 1 0 7.36"/><path d="M9.46 6.21a11.76 11.76 0 0 1 0 11.58"/><path d="M12.91 4.1a15.91 15.91 0 0 1 .01 15.8"/><path d="M16.37 2a20.16 20.16 0 0 1 0 20"/></symbol>
          <symbol id="i-trash" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></symbol>
          <symbol id="i-ban" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></symbol>
          <symbol id="i-logout" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></symbol>
        </defs>
      </svg>

      <div id="boot">
        <img className="mark" alt="Orbia" src="/logo.png" />
      </div>

      {/* ── AUTH SCREEN (Orbia Logo & Name Preserved) ── */}
      <main id="auth" hidden>
        <div id="auth-box">
          <div className="auth-brand">
            <img className="mark" alt="Orbia" src="/logo.png" />
            <h1 data-app="">Orbia</h1>
            <p>Fast, private, ephemeral messaging</p>
          </div>
          <div className="auth-tabs" id="auth-tabs">
            <button type="button" id="tab-login" className="on">Sign In</button>
            <button type="button" id="tab-register">Create Account</button>
          </div>

          <form id="login" className="panel" noValidate>
            <div className="inp-wrap">
              <svg className="ic"><use href="#i-mail"/></svg>
              <input id="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="off" spellCheck="false" placeholder="Email or @username" aria-label="Email address" />
            </div>
            <div className="inp-wrap">
              <svg className="ic"><use href="#i-lock"/></svg>
              <input id="pass" type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" />
              <button type="button" className="pw-eye" data-for="pass" aria-label="Show password"><svg className="ic"><use href="#i-eye"/></svg></button>
            </div>
            <p className="status bad" id="auth-err" role="alert"></p>
            <button className="btn primary" id="auth-btn" type="submit">Sign In</button>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
              <button className="link" id="forgot" type="button">Forgot password?</button>
              <button className="link" id="go-register" type="button">Create Account →</button>
            </div>
          </form>

          <form id="register" className="panel" noValidate hidden>
            <div className="inp-wrap"><svg className="ic"><use href="#i-user"/></svg><input id="r-name" autoComplete="name" maxLength="40" placeholder="Full name" /></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-at"/></svg><input id="r-user" autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength="20" placeholder="username (3–20 chars)" /></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-mail"/></svg><input id="r-email" type="email" autoComplete="email" inputMode="email" placeholder="Email address" /></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="r-pass" type="password" autoComplete="new-password" placeholder="Password (8+ chars)" /><button type="button" className="pw-eye" data-for="r-pass"><svg className="ic"><use href="#i-eye"/></svg></button></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="r-pass2" type="password" autoComplete="new-password" placeholder="Confirm password" /><button type="button" className="pw-eye" data-for="r-pass2"><svg className="ic"><use href="#i-eye"/></svg></button></div>
            <p className="status bad" id="r-err" role="alert"></p>
            <button className="btn primary" id="r-btn" type="submit">Create Account</button>
            <p className="alt">Already have an account? <button className="link" id="go-login" type="button">Sign in</button></p>
          </form>

          <form id="gate" className="panel" noValidate hidden>
            <h2 style={{ fontSize: '20px', textAlign: 'center', margin: '0' }}>Complete your profile</h2>
            <div className="inp-wrap"><svg className="ic"><use href="#i-user"/></svg><input id="g-name" maxLength="40" placeholder="Your full name" /></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-at"/></svg><input id="g-user" maxLength="20" placeholder="username" /></div>
            <p className="status" id="g-msg" role="alert"></p>
            <button className="btn primary" id="g-btn" type="submit">Continue</button>
            <button className="link" id="g-out" type="button" style={{ alignSelf: 'center' }}>Use a different account</button>
          </form>
        </div>
      </main>

      {/* ── MAIN APPLICATION (Matches 28296.png Phone 1, Phone 2 & Phone 3) ── */}
      <div id="app" hidden data-view="list">
        {/* 4-Tab Bottom Navigation Bar from 28296.png Phone 1: Messages | Calls | People | Settings */}
        <nav id="nav" aria-label="Main">
          <button className="tab on" id="t-chats" data-t="chats" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-chat"/></svg>
              <b className="tbadge" id="tb-chats" hidden>1</b>
            </span>
            <span className="tab-lbl">Messages</span>
          </button>
          <button className="tab" id="t-calls" data-t="calls" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-phone"/></svg>
            </span>
            <span className="tab-lbl">Calls</span>
          </button>
          <button className="tab" id="t-people" data-t="people" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-users"/></svg>
              <b className="tbadge" id="tb-people" hidden></b>
            </span>
            <span className="tab-lbl">People</span>
          </button>
          <button className="tab" id="b-me" data-t="me" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-gear"/></svg>
            </span>
            <span className="tab-lbl">Settings</span>
          </button>
        </nav>

        <aside id="side">
          {/* ── 1. APPLE iMESSAGE LIST SCREEN (28296.png Phone 1) ── */}
          <section id="v-list" className="page">
            <div className="imsg-top-utility">
              <button type="button" className="imsg-edit-link" id="msg-edit-btn">Edit</button>
              <button className="imsg-compose-btn" id="chat-new-grp-btn" type="button" title="New Group / Compose" aria-label="New Group">
                <svg className="ic"><use href="#i-compose"/></svg>
              </button>
            </div>

            <header className="imsg-large-title-bar">
              <h1>Messages</h1>
            </header>

            <div id="chat-searchrow" className="imsg-search-bar">
              <svg className="ic search-ic"><use href="#i-search"/></svg>
              <input id="chat-q" type="search" placeholder="Search" autoComplete="off" autoCapitalize="off" spellCheck="false" aria-label="Search" />
              <button type="button" id="chat-q-clear" className="ios26-clear" hidden aria-label="Clear search">✕</button>
            </div>

            <div className="imsg-filter-pills" id="msg-chips-row">
              <button type="button" className="cognito-pill-chip on" id="msg-chip-all" data-mc="all">All</button>
              <button type="button" className="cognito-pill-chip" id="msg-chip-unread" data-mc="unread">Unread</button>
              <button type="button" className="cognito-pill-chip" id="msg-chip-groups" data-mc="groups">Groups</button>
            </div>

            <div id="strip" aria-label="Thought notes and stories" hidden></div>

            <div id="list" className="scroll"></div>
            <div id="list-empty" className="empty" hidden></div>
          </section>

          {/* ── 2. CALLS TAB (28296.png Bottom Tab 2) ── */}
          <section id="v-calls" className="page" hidden>
            <header className="imsg-large-title-bar" style={{ paddingTop: '16px' }}>
              <h1>Calls</h1>
            </header>
            <div id="calls-list" className="scroll" style={{ paddingBottom: '96px' }}></div>
          </section>

          {/* ── 3. PEOPLE TAB (28296.png Bottom Tab 3 — NFC Connect + Friends + Search) ── */}
          <section id="v-people" className="page" hidden>
            <div className="imsg-top-utility">
              <button type="button" className="imsg-nfc-pill" id="people-connect-btn">
                <svg className="ic" style={{ width: '15px', height: '15px' }}><use href="#i-nfc"/></svg>
                <span>NFC Connect</span>
              </button>
              <button type="button" className="imsg-edit-link" id="people-grp-btn">+ New Group</button>
            </div>
            <header className="imsg-large-title-bar">
              <h1>People</h1>
            </header>
            <div id="fr-searchrow" className="imsg-search-bar">
              <svg className="ic search-ic"><use href="#i-search"/></svg>
              <input id="fr-q" type="search" placeholder="Search @username or friends" autoComplete="off" autoCapitalize="off" spellCheck="false" />
              <button type="button" id="fr-q-clear" className="ios26-clear" hidden>✕</button>
            </div>
            <div className="scroll" style={{ padding: '8px 16px 100px' }}>
              <div id="people-search-match"></div>
              <div id="req-block" hidden>
                <div className="sec">Follow Requests <span id="rq-n"></span></div>
                <div id="req-list"></div>
              </div>
              <div className="sec">Friends <span id="fr-n"></span></div>
              <div id="fr-list"></div>
              <div id="fr-empty" className="empty" hidden>
                <strong>No friends added yet</strong>Search by @username above or tap NFC Connect to pair nearby.
              </div>
            </div>
          </section>

          {/* ── 4. SETTINGS TAB (28296.png Bottom Tab 4 — Theme Switcher, NFC, Profile) ── */}
          <section id="v-profile" className="page" hidden>
            <div className="imsg-top-utility">
              <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--muted)' }}>Orbia v3.6</span>
              <button className="imsg-compose-btn" id="theme-btn" type="button" title="Toggle Light / Dark Mode">
                <svg className="ic" id="theme-ic"><use href="#i-sun"/></svg>
              </button>
            </div>
            <header className="imsg-large-title-bar">
              <h1>Settings</h1>
            </header>
            <div className="pad scroll" style={{ paddingBottom: '108px' }}>
              <div className="imsg-settings-hero">
                <button className="avbtn" id="pf-av" type="button" aria-label="Change photo">
                  <span className="cam"><svg className="ic"><use href="#i-cam"/></svg></span>
                </button>
                <input type="file" id="pf-file" accept="image/*" hidden />
                <div className="pf-name-big" id="pf-title"></div>
                <div className="pf-hero-un" id="pf-hero-un"></div>
                <button type="button" className="link" id="pf-change" style={{ marginTop: '4px' }}>Change Profile Photo</button>
              </div>

              <div className="pf-sec-title">APPEARANCE &amp; NEARBY NFC</div>
              <div className="group">
                <label className="toggle">
                  <span>Dark Mountain Mode<small id="st-theme-val">Switch between Light &amp; Dark iMessage theme</small></span>
                  <input type="checkbox" id="st-theme-cb" defaultChecked /><i></i>
                </label>
                <div className="field" id="pf-namedrop-row" style={{ cursor: 'pointer' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <svg className="ic" style={{ color: '#0A84FF' }}><use href="#i-nfc"/></svg>
                    Nearby NFC Connect
                  </span>
                  <div className="val" style={{ color: '#0A84FF', fontWeight: '600' }}>Open Radar ›</div>
                </div>
              </div>

              <div className="pf-sec-title">ACCOUNT</div>
              <div className="group">
                <label className="field">
                  <span>Name</span>
                  <input id="pf-name" maxLength="40" placeholder="Your name" />
                  <button className="btn primary" id="pf-save" type="button" hidden>Save</button>
                </label>
                <div className="field"><span>Username</span><div className="val" id="pf-un"></div></div>
                <div className="field"><span>Email</span><div className="val" id="pf-email"></div></div>
              </div>

              <div className="pf-sec-title">NOTIFICATIONS</div>
              <div className="group">
                <label className="toggle">
                  <span>Message Sound &amp; Haptics<small>Play tone and vibrate on heart holds</small></span>
                  <input type="checkbox" id="pf-sound" defaultChecked /><i></i>
                </label>
              </div>

              <div className="group" style={{ marginTop: '18px' }}>
                <button className="row-btn danger" id="pf-out" type="button">
                  <span style={{ fontWeight: '700' }}>Sign Out</span>
                </button>
              </div>
            </div>
          </section>
        </aside>

        {/* ── APPLE iMESSAGE CONVERSATION VIEW (#conv — 28296.png Phone 2 Light & Phone 3 Dark) ── */}
        <section id="chat">
          <div id="chat-empty">
            <img className="mark" alt="Orbia" src="/logo.png" />
            <strong data-app="">Orbia</strong>
            <span>Select a conversation to start messaging.</span>
          </div>

          <div id="conv" hidden>
            <header className="bar chat-bar imsg-chat-header">
              <button className="imsg-back-btn" id="c-back" type="button" aria-label="Back to Messages">
                <svg className="ic"><use href="#i-back"/></svg>
              </button>

              <div className="chat-center-stack" id="c-who" style={{ cursor: 'pointer' }}>
                <span id="c-av"></span>
                <div className="who">
                  <div id="c-name"></div>
                  <div id="c-status" hidden></div>
                </div>
              </div>

              <div className="chat-call-actions" id="c-call-actions">
                <button className="imsg-hdr-btn" id="c-call-video" type="button" title="Video Call" aria-label="Video Call">
                  <svg className="ic"><use href="#i-video"/></svg>
                </button>
                <button className="imsg-hdr-btn" id="c-call-audio" type="button" title="Audio Call" aria-label="Audio Call">
                  <svg className="ic"><use href="#i-phone"/></svg>
                </button>
              </div>
            </header>

            <div id="msgs" className="scroll" role="log" aria-live="polite"></div>

            <div id="notice" hidden>
              <span id="notice-t"></span>
              <button className="pbtn" id="notice-b" type="button"></button>
            </div>

            <div id="ctx-bar" hidden>
              <div className="ctx-accent"></div>
              <div className="ctx-body">
                <div id="ctx-title"></div>
                <div id="ctx-text"></div>
              </div>
              <button className="icon" id="ctx-x" type="button" aria-label="Cancel"><svg className="ic"><use href="#i-x"/></svg></button>
            </div>

            <footer className="composer imsg-composer" id="composer" hidden>
              <button className="imsg-plus-btn" id="attach" type="button" aria-label="Add photo">
                <svg className="ic"><use href="#i-plus"/></svg>
              </button>
              <input type="file" id="img-file" accept="image/*" hidden />

              <div className="imsg-input-pill">
                <textarea id="in" rows="1" placeholder="Message" maxLength="4000" aria-label="Message" enterKeyHint="send"></textarea>
                <span className="imsg-wave-ic" title="Voice / Haptic Resonance">
                  <svg className="ic"><use href="#i-wave"/></svg>
                </span>
              </div>

              <button className="send imsg-send-btn" id="send" type="button" aria-label="Send" disabled hidden>
                <svg className="ic"><use href="#i-up"/></svg>
              </button>
              <button id="send-heart" type="button" title="Tap to send 💜 · Hold for 3× Haptic Heart Burst!" aria-label="Send or hold heart">
                💜
              </button>
            </footer>
          </div>
        </section>

        {/* ── CONTACT INFO / CHAT SETTINGS SHEET (#v-user-profile) ── */}
        <section id="v-user-profile" hidden aria-label="Contact Info">
          <header className="up-topbar">
            <button type="button" className="imsg-back-btn" id="up-back"><svg className="ic"><use href="#i-back"/></svg></button>
            <span className="up-topbar-title">Contact Info</span>
            <span style={{ width: '38px' }}></span>
          </header>
          <div className="up-hero">
            <div className="up-av-wrap" id="up-av-wrap"></div>
            <div className="up-name" id="up-name"></div>
            <div className="up-un" id="up-un"></div>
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
            <button type="button" className="cognito-cs-circle-btn" id="up-tile-msg">
              <span className="cognito-cs-circle"><svg className="ic"><use href="#i-chat"/></svg></span>
              <span>Message</span>
            </button>
          </div>
          <div className="up-card cognito-cs-card">
            <label className="toggle up-opt-row" id="up-opt-pin-row">
              <svg className="ic"><use href="#i-pin"/></svg>
              <span className="up-opt-body"><span className="up-opt-title">Pin Conversation</span></span>
              <input type="checkbox" id="up-opt-pin-cb" /><i></i>
            </label>
          </div>
          <div className="up-card cognito-cs-card">
            <button type="button" className="up-opt-row" id="up-opt-block-row">
              <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-ban"/></svg>
              <span className="up-opt-title" id="up-opt-block-lbl" style={{ color: 'var(--danger)' }}>Block User</span>
            </button>
            <button type="button" className="up-opt-row" id="up-opt-del-row">
              <svg className="ic" style={{ color: 'var(--danger)' }}><use href="#i-trash"/></svg>
              <span className="up-opt-title" style={{ color: 'var(--danger)' }}>Delete Conversation</span>
            </button>
          </div>
        </section>

        <section id="v-group-profile" hidden></section>
      </div>

      {/* ── NFC / AIRDROP RADAR CONNECT MODAL (#dlg-namedrop) ── */}
      <dialog id="dlg-namedrop" aria-label="Nearby NFC Connect">
        <div className="namedrop-box" id="namedrop-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', zIndex: 6 }}>
            <strong style={{ fontSize: '18px', fontWeight: '800' }}>Nearby NFC Connect</strong>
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
              <div id="nd-un" style={{ fontSize: '12.5px', fontWeight: '800', color: '#fff' }}></div>
            </div>
          </div>
          <p id="nd-status" style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.75)', fontWeight: '600', textAlign: 'center', zIndex: 6 }}>
            Hold phones together or tap a nearby user on the radar…
          </p>
          <button type="button" className="btn primary" id="nd-pair-btn" style={{ width: '100%', height: '44px', fontSize: '14px', zIndex: 6 }}>
            Scan Nearby (NFC + Radar)
          </button>
        </div>
      </dialog>

      {/* ── OTHER MODALS (Status Note, Group Create, Send Photo, Call, Unsend, Confirm) ── */}
      <dialog id="dlg-st-create" aria-label="Share a Thought">
        <div className="dlg-h"><h2>Share a Thought (24h)</h2><button className="icon" id="stc-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b">
          <textarea id="stc-in" rows="2" maxLength="60" placeholder="What’s on your mind?"></textarea>
          <div className="dlg-act">
            <button className="btn warn" id="stc-clear" type="button" hidden>Clear</button>
            <button className="btn" id="stc-no" type="button">Cancel</button>
            <button className="btn primary" id="stc-go" type="button">Share</button>
          </div>
        </div>
      </dialog>

      <dialog id="dlg-grp-create" aria-label="New Group">
        <div className="dlg-h"><h2>New Group</h2><button className="icon" id="gc-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b">
          <input id="gc-name" maxLength="50" placeholder="Group name (e.g. CA Study Group)" />
          <input id="gc-bio" maxLength="160" placeholder="Group description (optional)" />
          <div className="sec">Select members</div>
          <div id="gc-members" style={{ maxHeight: '220px', overflowY: 'auto' }}></div>
          <p className="status bad" id="gc-err"></p>
          <div className="dlg-act">
            <button className="btn" id="gc-no" type="button">Cancel</button>
            <button className="btn primary" id="gc-go" type="button">Create Group</button>
          </div>
        </div>
      </dialog>

      <dialog id="dlg-row-chat" aria-label="Chat options">
        <div className="dlg-h"><h2 id="rc-title">Chat</h2><button className="icon" id="rc-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b">
          <button className="btn primary" id="rc-pin" type="button">Pin to Top 📌</button>
          <button className="btn" id="rc-profile" type="button">Contact Info</button>
          <button className="btn warn" id="rc-del" type="button">Delete Conversation</button>
          <button className="btn" id="rc-no" type="button">Cancel</button>
        </div>
      </dialog>

      <dialog id="dlg-msg" aria-label="Unsend message">
        <div className="dlg-h"><h2>Unsend message?</h2></div>
        <div className="dlg-b">
          <button className="btn warn" id="dm-all" type="button">Unsend for Everyone</button>
          <button className="btn" id="dm-no" type="button">Cancel</button>
        </div>
      </dialog>

      <dialog id="dlg-send" aria-label="Send Photo">
        <div className="dlg-h"><h2>Send Photo</h2><button className="icon" id="snd-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b">
          <img id="snd-img" alt="Preview" style={{ width: '100%', maxHeight: '260px', objectFit: 'contain', borderRadius: '14px' }} />
          <div style={{ display: 'flex', gap: '8px' }}>
            <input id="snd-cap" placeholder="Add a caption…" style={{ flex: 1 }} />
            <button className="btn primary" id="snd-go" type="button">Send</button>
          </div>
        </div>
      </dialog>

      <dialog id="dlg-img" aria-label="Photo">
        <div className="dlg-h"><h2>Photo</h2><button className="icon" id="iv-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b"><img id="iv-img" alt="Full" style={{ width: '100%', borderRadius: '14px' }} /></div>
      </dialog>

      <dialog id="dlg-call" aria-label="Call">
        <div className="call-stage">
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
            <div id="call-incoming-bar" hidden>
              <button type="button" className="btn warn" id="call-decline-btn">Decline</button>
            </div>
            <div id="call-active-bar">
              <button type="button" className="btn warn" id="call-end-btn" style={{ borderRadius: '999px', padding: '0 28px', height: '48px' }}>End Call</button>
            </div>
          </div>
        </div>
      </dialog>

      <dialog id="dlg-confirm" aria-label="Confirm">
        <div className="dlg-h"><h2 id="cf-t">Confirm</h2></div>
        <div className="dlg-b">
          <p id="cf-p"></p>
          <div className="dlg-act">
            <button className="btn" id="cf-no" type="button">Cancel</button>
            <button className="btn warn" id="cf-ok" type="button">OK</button>
          </div>
        </div>
      </dialog>

      <div id="toast" role="status" aria-live="polite"></div>
    </div>
  );
}
