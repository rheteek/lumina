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

function bootOrbiaEngine() {
  const loginFormEl = document.getElementById('login');
  if (loginFormEl && loginFormEl.dataset.orbiaBound === '1') return;
  if (loginFormEl) loginFormEl.dataset.orbiaBound = '1';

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
    ? (Number(window.CognitoAndroid.getVersionCode()) || 13)
    : 13;
  const APP_VERSION_NAME = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionName === 'function')
    ? String(window.CognitoAndroid.getVersionName() || '4.1.0')
    : '4.1.0';

  const $  = (sel, root = document) => root ? root.querySelector(sel) : null;
  const $$ = (sel, root = document) => root ? Array.from(root.querySelectorAll(sel)) : [];
  const raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : (fn => setTimeout(fn, 16));

  $$('[data-app]').forEach(e => { e.textContent = APP_NAME; });
  document.title = APP_NAME;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { if (v == null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, String(v)); } catch {} }
  };

  /* ═══ Core State & Hoisted Variables ═══ */
  const UN_RE = /^[a-z0-9_.]{3,20}$/;
  const CALL_PREFIX = '__COGNITO_CALL__:';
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
    msgFilter: 'all',
    editMode: false,
    peopleEditMode: false,
    q: '',
    chatQ: '',
    inChatSearchQ: '',
    fq: '',
    searchFilter: 'all',
    users: new Map(),
    photos: new Map(),
    presence: new Map(),
    presencePub: new Map(),
    groups: new Map(),
    index: new Map(),
    msgCache: new Map(),
    photoMsgCache: new Map(),
    deletedChats: new Map(),
    clearedChats: new Map(),
    chatBgs: new Map(),
    contacts: new Map(),
    incoming: new Map(),
    sent: new Map(),
    blocked: new Map(),
    disabled: new Set(),
    appUpdate: null,
    cur: null
  };

  let activeProfileUid = null;
  let pendingPhotoDataUrl = null;
  let rowMenuUid = null;
  let delMsgKey = null;
  let peerTypingExpireT = 0;
  let lastMyHeartTapMs = 0;
  let lastPeerHeartTapMs = 0;
  let activeWebCall = null;
  let webPeerConnection = null;
  let webLocalStream = null;
  let webRemoteStream = null;
  let pendingRemoteIceCandidates = [];
  let callSignalingCleanup = null;
  let callTimerInt = 0;
  let callRingInt = 0;
  const handledCallIds = new Set();

  /* ═══ 1. Top-Right Click-to-Change Theme Button in Settings (#pf-top-theme-btn) + Wallpaper & Liquid Glass Sync ═══ */
  const sysDarkMql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: true };
  let themePref = store.get('cognito.themePref') || 'dark';

  function resolveEffectiveTheme(pref) {
    if (pref === 'system') return sysDarkMql.matches ? 'dark' : 'light';
    return pref === 'light' ? 'light' : 'dark';
  }

  function normalizeWallpaperId(raw) {
    const val = String(raw || '').trim();
    if (!val || val === 'aurora' || val === 'aurora-auto' || val === 'aurora-light' || val === 'aurora-dark') {
      return 'aurora';
    }
    if (val === 'sunset' || val === 'sunset-light' || val === 'sunset-dark' || val === 'halloween' || val === 'halloween-auto' || val === 'halloween-light' || val === 'halloween-dark') {
      return 'sunset';
    }
    if (val === 'sakura' || val === 'sakura-light' || val === 'sakura-dark') {
      return 'sakura';
    }
    if (val === 'emerald' || val === 'emerald-light' || val === 'emerald-dark' || val === 'cosmos' || val === 'cosmos-light' || val === 'cosmos-dark' || val === 'default') {
      return 'emerald';
    }
    if (val.startsWith('data:image/') || val.startsWith('https://')) return val;
    return 'aurora';
  }

  function getChatWallpaperForPeer(peerUid) {
    if (!peerUid) return normalizeWallpaperId(S.chatBgs.get('default') || 'aurora');
    return normalizeWallpaperId(S.chatBgs.get(peerUid) || S.chatBgs.get('default') || 'aurora');
  }

  function syncWallpaperSwatchesUI(peerUid) {
    const curBg = getChatWallpaperForPeer(peerUid || activeProfileUid || (S.cur && S.cur.uid));
    $$('#up-bg-grid .up-bg-swatch').forEach(btn => {
      const id = btn.dataset.bg;
      if (id === 'custom') {
        btn.classList.toggle('on', curBg.startsWith('data:image/') || curBg.startsWith('https://'));
      } else {
        btn.classList.toggle('on', curBg === id);
      }
    });
  }

  function applyActiveChatWallpaper() {
    const msgsEl = $('#msgs');
    const convEl = $('#conv');
    if (!msgsEl) return;
    const peerUid = S.cur && S.cur.uid ? S.cur.uid : null;
    const rawBg = getChatWallpaperForPeer(peerUid);
    const effectiveTheme = resolveEffectiveTheme(themePref);

    let resolvedBg = rawBg;
    if (rawBg === 'aurora') {
      resolvedBg = effectiveTheme === 'light' ? 'aurora-light' : 'aurora-dark';
    } else if (rawBg === 'sunset') {
      resolvedBg = effectiveTheme === 'light' ? 'sunset-light' : 'sunset-dark';
    } else if (rawBg === 'sakura') {
      resolvedBg = effectiveTheme === 'light' ? 'sakura-light' : 'sakura-dark';
    } else if (rawBg === 'emerald') {
      resolvedBg = effectiveTheme === 'light' ? 'emerald-light' : 'emerald-dark';
    }

    msgsEl.removeAttribute('data-chat-bg');
    msgsEl.style.backgroundImage = '';
    if (convEl) convEl.setAttribute('data-chat-bg', resolvedBg);

    if (resolvedBg.startsWith('data:image/') || resolvedBg.startsWith('https://')) {
      msgsEl.setAttribute('data-chat-bg', 'custom');
      msgsEl.style.backgroundImage = `url("${resolvedBg}")`;
    } else {
      msgsEl.setAttribute('data-chat-bg', resolvedBg);
    }

    msgsEl.setAttribute('data-liquid-glass', '0');
    if (convEl) convEl.setAttribute('data-liquid-glass', '0');
    syncWallpaperSwatchesUI(peerUid);
  }

  function setChatWallpaperForPeer(peerUid, bgVal) {
    if (!S.me) return;
    const targetKey = peerUid || (S.cur && S.cur.uid) || 'default';
    const nextVal = normalizeWallpaperId(bgVal || 'aurora');
    S.chatBgs.set(targetKey, nextVal);
    S.chatBgs.set('default', nextVal);
    saveChatBgs();
    if (!nextVal.startsWith('data:image/')) {
      db.ref('settings/' + S.me.uid + '/chatBgs/' + targetKey).set(nextVal).catch(() => {});
      db.ref('settings/' + S.me.uid + '/chatBgs/default').set(nextVal).catch(() => {});
    }
    applyActiveChatWallpaper();
  }

  function updateTopRightThemeButtonUI() {
    const btn = $('#pf-top-theme-btn');
    if (!btn) return;
    const effective = resolveEffectiveTheme(themePref);
    const isLight = effective === 'light';
    btn.innerHTML = isLight
      ? `<svg class="ic" style="width:17px;height:17px"><use href="#i-sun"/></svg><span>Light</span>`
      : `<svg class="ic" style="width:17px;height:17px"><use href="#i-moon"/></svg><span>Dark</span>`;
    btn.title = 'Click to switch theme (Dark / Light)';
  }

  function applyThemePref(pref) {
    themePref = (pref === 'light' || pref === 'dark' || pref === 'system') ? pref : 'dark';
    store.set('cognito.themePref', themePref);
    const effective = resolveEffectiveTheme(themePref);
    document.documentElement.setAttribute('data-theme', effective);
    updateTopRightThemeButtonUI();
    applyActiveChatWallpaper();
  }
  applyThemePref(themePref);

  if ($('#pf-top-theme-btn')) {
    $('#pf-top-theme-btn').addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      const curEffective = resolveEffectiveTheme(themePref);
      const nextTheme = curEffective === 'dark' ? 'light' : 'dark';
      applyThemePref(nextTheme);
      toast(nextTheme === 'light' ? 'Switched to Light theme ☀️' : 'Switched to Dark theme 🌙');
    });
  }

  /* ═══ 2. Haptic Engine (Single-Touch + 3× Mutual Heart Vibration + WebAudio Tactile Thump) ═══ */
  let hapticAudioCtx = null;
  function pulseSubBassHaptic(durationMs = 55, freq = 56) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!hapticAudioCtx) hapticAudioCtx = new Ctx();
      if (hapticAudioCtx.state === 'suspended') hapticAudioCtx.resume().catch(() => {});
      const osc = hapticAudioCtx.createOscillator();
      const gain = hapticAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, hapticAudioCtx.currentTime);
      gain.gain.setValueAtTime(0.24, hapticAudioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, hapticAudioCtx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(hapticAudioCtx.destination);
      osc.start();
      osc.stop(hapticAudioCtx.currentTime + durationMs / 1000);
    } catch {}
  }

  function triggerSingleTouchHaptic(ms = 16) {
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.vibrate === 'function') {
        window.CognitoAndroid.vibrate(ms);
        return;
      }
      if (navigator.vibrate) {
        navigator.vibrate(ms);
      }
    } catch {}
    pulseSubBassHaptic(ms, 60);
  }

  function vibrate3Times(pattern = [85, 70, 85, 70, 120]) {
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.vibratePattern === 'function') {
        window.CognitoAndroid.vibratePattern(JSON.stringify(pattern));
      } else if (window.CognitoAndroid && typeof window.CognitoAndroid.vibrate === 'function') {
        window.CognitoAndroid.vibrate(85);
        setTimeout(() => window.CognitoAndroid.vibrate(85), 155);
        setTimeout(() => window.CognitoAndroid.vibrate(120), 310);
      } else if (navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch {}
    pulseSubBassHaptic(65, 52);
    setTimeout(() => pulseSubBassHaptic(65, 62), 155);
    setTimeout(() => pulseSubBassHaptic(95, 74), 310);
  }

  /* ═══ 2B. Pleasant Incoming Message Ring (WAV Audio + WebAudio Harmonic Chime + Visual Ring Ripple) ═══ */
  const MESSAGE_RING_DATA_URI = "data:audio/wav;base64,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";
  let lastMsgRingMs = 0;

  function playSynthesizedMessageRing() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!hapticAudioCtx) hapticAudioCtx = new Ctx();
      if (hapticAudioCtx.state === 'suspended') hapticAudioCtx.resume().catch(() => {});
      const now = hapticAudioCtx.currentTime;
      const notes = [
        { freq: 783.99, start: 0.0, dur: 0.28, gain: 0.16 },   // G5
        { freq: 1174.66, start: 0.105, dur: 0.42, gain: 0.18 }, // D6
        { freq: 1567.98, start: 0.105, dur: 0.45, gain: 0.09 }  // G6 harmonic
      ];
      notes.forEach(n => {
        const osc = hapticAudioCtx.createOscillator();
        const g = hapticAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        g.gain.setValueAtTime(0.0001, now + n.start);
        g.gain.linearRampToValueAtTime(n.gain, now + n.start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
        osc.connect(g);
        g.connect(hapticAudioCtx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      });
    } catch {}
  }

  function triggerVisualMessageReceiveRing(msgKey = null) {
    try {
      const hdrAv = $('#c-av .avw');
      if (hdrAv) {
        hdrAv.classList.remove('msg-receive-ring-av');
        void hdrAv.offsetWidth;
        hdrAv.classList.add('msg-receive-ring-av');
        setTimeout(() => hdrAv.classList.remove('msg-receive-ring-av'), 1100);
      }
      if (msgKey) {
        requestAnimationFrame(() => {
          const row = $(`#msgs .m[data-key="${CSS.escape(msgKey)}"] .bub`);
          if (row) {
            row.classList.remove('msg-receive-ring-bub');
            void row.offsetWidth;
            row.classList.add('msg-receive-ring-bub');
            setTimeout(() => row.classList.remove('msg-receive-ring-bub'), 1200);
          }
        });
      }
    } catch {}
  }

  function playIncomingMessageRing(peerUid = null, msgKey = null) {
    const now = Date.now();
    if (now - lastMsgRingMs < 320) return;
    lastMsgRingMs = now;

    if (peerUid) {
      const ix = S.index.get(peerUid);
      if (ix && ix.muted) return;
    }

    triggerVisualMessageReceiveRing(msgKey);

    if (!prefs.sound) return;
    triggerSingleTouchHaptic(22);

    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.playMessageRing === 'function') {
        window.CognitoAndroid.playMessageRing();
        return;
      }
    } catch {}

    try {
      const ringEl = $('#msg-ring-audio');
      if (ringEl) {
        ringEl.currentTime = 0;
        const p = ringEl.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => playSynthesizedMessageRing());
        }
        return;
      }
    } catch {}
    playSynthesizedMessageRing();
  }

  /* ═══ Toast & Confirm Dialogs ═══ */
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
      if (!d) { resolve(true); return; }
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

  function loadDeletedAndClearedChats() {
    S.deletedChats.clear();
    S.clearedChats.clear();
    S.chatBgs.clear();
    if (!S.me) return;
    try {
      const rawDel = JSON.parse(store.get('cognito.delChats.' + S.me.uid) || '{}');
      Object.entries(rawDel).forEach(([k, v]) => S.deletedChats.set(k, Number(v || 0)));
    } catch {}
    try {
      const rawClr = JSON.parse(store.get('cognito.clrChats.' + S.me.uid) || '{}');
      Object.entries(rawClr).forEach(([k, v]) => S.clearedChats.set(k, Number(v || 0)));
    } catch {}
    try {
      const rawBgs = JSON.parse(store.get('cognito.chatBgs.' + S.me.uid) || '{}');
      Object.entries(rawBgs).forEach(([k, v]) => { if (v) S.chatBgs.set(k, String(v)); });
    } catch {}
  }

  function saveDeletedChats() {
    if (!S.me) return;
    try {
      const obj = {};
      S.deletedChats.forEach((v, k) => { obj[k] = v; });
      store.set('cognito.delChats.' + S.me.uid, JSON.stringify(obj));
    } catch {}
  }

  function saveClearedChats() {
    if (!S.me) return;
    try {
      const obj = {};
      S.clearedChats.forEach((v, k) => { obj[k] = v; });
      store.set('cognito.clrChats.' + S.me.uid, JSON.stringify(obj));
    } catch {}
  }

  function saveChatBgs() {
    if (!S.me) return;
    try {
      const obj = {};
      S.chatBgs.forEach((v, k) => { obj[k] = normalizeWallpaperId(v); });
      store.set('cognito.chatBgs.' + S.me.uid, JSON.stringify(obj));
    } catch {}
  }

  /* ═══ Persistent Instant Message Cache & Metadata Cache Engine ═══ */
  const msgCacheSaveTimers = new Map();
  let metaCacheSaveTimer = 0;

  function getCachedMessagesMap(cid) {
    if (!cid || !S.me) return new Map();
    if (S.msgCache.has(cid)) {
      return S.msgCache.get(cid);
    }
    const map = new Map();
    try {
      const raw = store.get('cognito.msgCache.v2.' + S.me.uid + '.' + cid);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach(([k, m]) => {
            if (k && m && typeof m === 'object') {
              if (!m.th && S.photoMsgCache.has(cid + ':' + k)) {
                m.th = S.photoMsgCache.get(cid + ':' + k);
              }
              map.set(k, m);
            }
          });
        }
      }
    } catch {}
    S.msgCache.set(cid, map);
    return map;
  }

  function scheduleSaveMsgCache(cid, msgsMap) {
    if (!cid || !S.me || !msgsMap) return;
    const cloned = new Map(msgsMap);
    S.msgCache.set(cid, cloned);
    if (msgCacheSaveTimers.has(cid)) {
      clearTimeout(msgCacheSaveTimers.get(cid));
    }
    const myUid = S.me.uid;
    const timer = setTimeout(() => {
      msgCacheSaveTimers.delete(cid);
      try {
        const entries = [...cloned.entries()]
          .filter(([, m]) => m && !m.del)
          .sort((a, b) => Number(a[1].timestamp || a[1].ts || 0) - Number(b[1].timestamp || b[1].ts || 0))
          .slice(-80)
          .map(([k, m]) => {
            const copy = { ...m };
            if (copy.th && String(copy.th).length > 48000) {
              S.photoMsgCache.set(cid + ':' + k, copy.th);
              delete copy.th;
            }
            return [k, copy];
          });
        store.set('cognito.msgCache.v2.' + myUid + '.' + cid, JSON.stringify(entries));
      } catch {}
    }, 180);
    msgCacheSaveTimers.set(cid, timer);
  }

  function clearCachedMessagesForChat(cid) {
    if (!cid || !S.me) return;
    S.msgCache.delete(cid);
    try {
      store.set('cognito.msgCache.v2.' + S.me.uid + '.' + cid, '');
    } catch {}
  }

  function hydrateMetadataCache() {
    if (!S.me) return;
    try {
      const raw = store.get('cognito.metaCache.v2.' + S.me.uid);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        if (Array.isArray(data.users)) {
          data.users.forEach(([k, v]) => { if (k && v && !S.users.has(k)) S.users.set(k, v); });
        }
        if (Array.isArray(data.groups)) {
          data.groups.forEach(([k, v]) => { if (k && v && !S.groups.has(k)) S.groups.set(k, v); });
        }
        if (Array.isArray(data.contacts)) {
          data.contacts.forEach(([k, v]) => { if (k && !S.contacts.has(k)) S.contacts.set(k, v); });
        }
        if (Array.isArray(data.index)) {
          data.index.forEach(([k, v]) => { if (k && v && !S.index.has(k)) S.index.set(k, v); });
        }
      }
    } catch {}
  }

  function scheduleSaveMetadataCache() {
    if (!S.me) return;
    clearTimeout(metaCacheSaveTimer);
    const myUid = S.me.uid;
    metaCacheSaveTimer = setTimeout(() => {
      try {
        const payload = {
          users: [...S.users.entries()].slice(-150),
          groups: [...S.groups.entries()].slice(-80),
          contacts: [...S.contacts.entries()],
          index: [...S.index.entries()].slice(-100)
        };
        store.set('cognito.metaCache.v2.' + myUid, JSON.stringify(payload));
      } catch {}
    }, 350);
  }

  const prefs = { sound: store.get('cognito.sound') !== '0' };
  const savePrefs = () => store.set('cognito.sound', prefs.sound ? '1' : '0');

  let offs = [];
  const watchedUsers = new Map();
  const presOffs = new Map();
  const groupOffs = new Map();
  const watchedContactCallPeers = new Set();

  function listen(ref, ev, fn) {
    ref.on(ev, fn, () => {});
    offs.push(() => { try { ref.off(ev, fn); } catch {} });
  }
  function onDenied(e) {
    console.warn('Firebase warning:', e && e.message ? e.message : e);
  }

  /* ═══ 3. Presence Engine (No Glowing Online Ring!) ═══ */
  function isOnline(uid) {
    if (!uid || isGroup(uid)) return false;
    if (S.me && uid === S.me.uid) return true;
    const p = S.presence.get(uid) || S.presencePub.get(uid);
    if (!p || p.online !== true) return false;
    const ls = Number(p.lastSeen || 0);
    if (!ls) return false;
    if (Math.abs(nowMs() - ls) > 60000) return false;
    return true;
  }

  let presenceTimer = 0;
  let presenceSweepTimer = 0;
  function writeMyPresence(onlineState) {
    if (!S.me) return;
    const uid = S.me.uid;
    const payload = { online: !!onlineState, lastSeen: TS };
    db.ref('presence/' + uid).set(payload).catch(() => {});
    db.ref('presencePub/' + uid).set(payload).catch(() => {});
  }

  function initPresence() {
    if (!S.me) return;
    const uid = S.me.uid;
    const pRef = db.ref('presence/' + uid);
    const pubRef = db.ref('presencePub/' + uid);
    const offData = { online: false, lastSeen: TS };

    const connRef = db.ref('.info/connected');
    const onConn = s => {
      if (s.val() === true && S.me && S.me.uid === uid) {
        pRef.onDisconnect().set(offData).catch(() => {});
        pubRef.onDisconnect().set(offData).catch(() => {});
        writeMyPresence(!document.hidden);
      }
    };
    listen(connRef, 'value', onConn);

    writeMyPresence(!document.hidden);
    clearInterval(presenceTimer);
    presenceTimer = setInterval(() => {
      if (S.me && !document.hidden) writeMyPresence(true);
    }, 22000);

    clearInterval(presenceSweepTimer);
    presenceSweepTimer = setInterval(() => {
      if (S.cur) {
        paintChatHeader();
        syncTypingRow();
      }
    }, 10000);
  }

  document.addEventListener('visibilitychange', () => {
    if (!S.me) return;
    if (document.hidden) {
      writeMyPresence(false);
      if (S.cur && !S.cur.grp) {
        db.ref('chats/' + S.cur.cid + '/typing/' + S.me.uid).remove().catch(() => {});
      }
    } else {
      writeMyPresence(true);
    }
  });
  window.addEventListener('pagehide', () => { if (S.me) writeMyPresence(false); });
  window.addEventListener('beforeunload', () => { if (S.me) writeMyPresence(false); });

  /* ═══ Formatting & Clean Grey Circle + Letter Avatar Helpers (No Glowing Ring!) ═══ */
  const IPV4_RE = /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g;
  const IPV6_RE = /\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\b/g;
  const TELEMETRY_RE = /\bIP\s*:\s*[^\n]+|\b(?:Windows|Linux|Macintosh|Android|iPhone|Chrome|Safari|Firefox|Edge)\s*·[^\n]+/gi;

  function stripIpText(str) {
    const raw = String(str || '');
    if (/^\s*IP\s*:/i.test(raw)) return '';
    return raw
      .replace(TELEMETRY_RE, '')
      .replace(/https?:\/\/(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?[^\s]*/gi, '')
      .replace(IPV6_RE, '')
      .replace(IPV4_RE, '')
      .replace(/^[\s·•\-|]+|[\s·•\-|]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function isBogusOrIpEntry(uid) {
    if (!uid) return true;
    const sUid = String(uid);
    if (IPV4_RE.test(sUid) || IPV6_RE.test(sUid)) return true;
    if (isGroup(sUid)) {
      const g = S.groups.get(sUid);
      if (!g) return false;
      const gn = stripIpText(g.name || '');
      if (!gn && g.name) return true;
      if (S.me && g.members && !g.members[S.me.uid] && g.owner !== S.me.uid) return true;
      return false;
    }
    const u = S.users.get(sUid);
    if (u) {
      const un = stripIpText(u.username || '');
      const nm = stripIpText(u.name || '');
      if ((!un && u.username) || (!nm && u.name)) return true;
    }
    return false;
  }

  /* ═══ Native Android + Web System Notification Helper (Messages & Calls) ═══ */
  function triggerSystemMessageNotification(peerUid, senderName, textPreview) {
    if (!prefs.sound) return;
    if (peerUid) {
      const ix = S.index.get(peerUid);
      if (ix && ix.muted) return;
    }
    const cleanSender = stripIpText(senderName) || 'New Message';
    const cleanBody = stripIpText(textPreview) || 'Sent a message';
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.showMessageNotification === 'function') {
        window.CognitoAndroid.showMessageNotification(cleanSender, cleanBody, String(peerUid || ''));
        return;
      }
    } catch {}
    try {
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        new Notification(cleanSender, { body: cleanBody, icon: '/logo.png' });
      }
    } catch {}
  }

  function triggerSystemCallNotification(peerUid, callerName, isVideo) {
    const cleanCaller = stripIpText(callerName) || 'Orbia Caller';
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.showCallNotification === 'function') {
        window.CognitoAndroid.showCallNotification(cleanCaller, !!isVideo, String(peerUid || ''));
        return;
      }
    } catch {}
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(cleanCaller, {
          body: isVideo ? 'Incoming FaceTime Video Call…' : 'Incoming Orbia Audio Call…',
          icon: '/logo.png'
        });
      }
    } catch {}
  }

  function firstName(n) {
    return String(n || 'Member').trim().split(/\s+/)[0] || 'Member';
  }
  function nameOf(uid) {
    if (!uid) return 'Member';
    if (isGroup(uid)) {
      const g = S.groups.get(uid);
      return stripIpText(g && g.name) || 'Group Chat';
    }
    if (S.me && uid === S.me.uid) return stripIpText(S.me.name) || 'You';
    const u = S.users.get(uid);
    return stripIpText(u && (u.name || (u.username ? '@' + u.username : ''))) || 'Member';
  }
  function initials(name) {
    const parts = String(name || 'M').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'M';
    if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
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
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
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

  // Clean Grey Circle with Letter when there is no profile photo (No glowing online status!)
  function avw(uid, size = 48) {
    const wrap = document.createElement('span');
    wrap.className = 'avw grey-letter-av';
    wrap.dataset.uid = uid || '';
    wrap.style.setProperty('--s', size + 'px');

    if (isGroup(uid)) {
      const g = S.groups.get(uid) || {};
      const gPhoto = safeImgSrc(g.photo);
      const av = document.createElement('span');
      av.className = 'av';
      if (gPhoto) {
        const im = new Image();
        im.src = gPhoto;
        im.alt = g.name || 'Group';
        av.appendChild(im);
      } else {
        av.textContent = initials(g.name || 'G');
      }
      wrap.appendChild(av);
      return wrap;
    }

    const av = document.createElement('span');
    av.className = 'av';
    wrap.appendChild(av);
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
      if (av.querySelector('img') || av.textContent !== init) {
        av.textContent = init;
      }
    }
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
    if (u && (u.verified || u.badge)) {
      const b = document.createElement('span');
      b.className = 'vbadge';
      b.title = 'Verified';
      b.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M12.00 1.70 L15.33 3.96 L19.28 4.72 L20.04 8.67 L22.30 12.00 L20.04 15.33 L19.28 19.28 L15.33 20.04 L12.00 22.30 L8.67 20.04 L4.72 19.28 L3.96 15.33 L1.70 12.00 L3.96 8.67 L4.72 4.72 L8.67 3.96Z" fill="#0A84FF" stroke="#0A84FF" stroke-width="1.4" stroke-linejoin="round"/><path d="M8.1 12.4l2.7 2.7 5.2-5.6" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      el.appendChild(b);
    }
  }

  function toAvatar(file, maxSide = 512) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const c = document.createElement('canvas');
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ═══ Watchers for Users, Photos, Presence, Groups ═══ */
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
      if (activeProfileUid === uid) openUserProfile(uid);
      if ($('#dlg-bg') && $('#dlg-bg').open) renderAdminUsers();
      scheduleSaveMetadataCache();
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
        if (v.bio && (TELEMETRY_RE.test(String(v.bio)) || IPV6_RE.test(String(v.bio)) || IPV4_RE.test(String(v.bio)))) {
          v.bio = stripIpText(v.bio);
          db.ref('groups/' + gid + '/bio').set(v.bio || null).catch(() => {});
        }
        S.groups.set(gid, { id: gid, ...v });
        Object.keys(v.members || {}).forEach(m => watchUser(m));
      } else {
        S.groups.delete(gid);
      }
      scheduleSaveMetadataCache();
      scheduleListRender();
      if (S.tab === 'search') renderSearchOnlyPage();
      if (activeProfileUid === gid) openUserProfile(gid);
      if (S.cur && S.cur.uid === gid) paintChatHeader();
    };
    ref.on('value', fn, () => {});
    groupOffs.set(gid, () => ref.off('value', fn));
  }

  /* ═══ Authentication ═══ */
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

  function onceWithTimeout(ref, ms = 2500) {
    return Promise.race([
      ref.once('value'),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))
    ]);
  }

  let signingInBusy = false;
  async function handleLoginSubmit(e) {
    if (e) e.preventDefault();
    if (signingInBusy) return;
    let email = ($('#email') ? $('#email').value.trim() : '');
    const pass = ($('#pass') ? $('#pass').value : '');
    const btn = $('#auth-btn');
    if (!email || !pass) return authMsg('Enter your email and password.');
    authMsg('');
    signingInBusy = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
    try {
      if (!email.includes('@') || email.startsWith('@')) {
        const cleanUn = email.replace(/^@/, '').toLowerCase();
        const cachedEmail = store.get('cognito.unEmail.' + cleanUn);
        if (cachedEmail && cachedEmail.includes('@')) {
          email = cachedEmail;
        } else {
          const uidSnap = await onceWithTimeout(db.ref('usernames/' + cleanUn), 1200).catch(() => null);
          const uid = uidSnap && uidSnap.val();
          if (uid) {
            const emSnap = await onceWithTimeout(db.ref('users/' + uid + '/email'), 1000).catch(() => null);
            if (emSnap && emSnap.val()) {
              email = emSnap.val();
              store.set('cognito.unEmail.' + cleanUn, email);
            }
          }
        }
        if (!email.includes('@')) {
          return authMsg('Please sign in with your email address first.');
        }
      }
      const cred = await auth.signInWithEmailAndPassword(email, pass);
      if (cred && cred.user) {
        routeAuth(cred.user);
      }
    } catch (err) {
      authMsg(errText(err));
    } finally {
      signingInBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
    }
  }
  if ($('#login')) $('#login').addEventListener('submit', handleLoginSubmit);
  if ($('#auth-btn')) $('#auth-btn').addEventListener('click', handleLoginSubmit);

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

  async function setUsername(uid, u, old, name, email) {
    const up = {};
    up['usernames/' + u] = uid;
    up['users/' + uid + '/username'] = u;
    up['users/' + uid + '/usernameChangedAt'] = TS;
    if (old && old !== u) up['usernames/' + old] = null;
    if (name) up['users/' + uid + '/name'] = name;
    if (email) up['users/' + uid + '/email'] = email;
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
        await setUsername(cred.user.uid, username, null, name, email);
        store.set('cognito.un.' + cred.user.uid, username);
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
        await setUsername(user.uid, u, null, name, user.email || '');
        store.set('cognito.un.' + user.uid, u);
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
    if (!user) {
      store.set('cognito.lastUser', '');
      stopSession();
      showPanel('login');
      return;
    }
    // 1. Start session IMMEDIATELY in 0ms without blocking on network checks!
    store.set('cognito.lastUser', JSON.stringify({
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || ''
    }));
    startSession(user);

    // 2. Run disabled & username verification non-blocking in the background
    db.ref('disabled/' + user.uid).once('value').then(async snap => {
      if (seq !== authSeq) return;
      if (snap && snap.val() === true) {
        store.set('cognito.lastUser', '');
        await auth.signOut().catch(() => {});
        stopSession();
        showPanel('login');
        setTimeout(() => authMsg('Your account has been disabled by the administrator.'), 100);
      }
    }).catch(() => {});

    let un = store.get('cognito.un.' + user.uid) || null;
    if (!un) {
      db.ref('users/' + user.uid + '/username').once('value').then(snap => {
        if (seq !== authSeq) return;
        const foundUn = snap && snap.val();
        if (foundUn) {
          store.set('cognito.un.' + user.uid, foundUn);
          if (user.email) store.set('cognito.unEmail.' + String(foundUn).toLowerCase(), user.email);
        } else {
          const fallbackUn = String(user.displayName || (user.email || 'member').split('@')[0])
            .toLowerCase()
            .replace(/[^a-z0-9_.]/g, '')
            .slice(0, 20);
          if (fallbackUn.length >= 3) {
            store.set('cognito.un.' + user.uid, fallbackUn);
            setUsername(user.uid, fallbackUn, null, user.displayName || fallbackUn, user.email || '').catch(() => {});
          }
        }
      }).catch(() => {});
    } else if (user.email) {
      store.set('cognito.unEmail.' + String(un).toLowerCase(), user.email);
    }
  }

  /* ═══ Session Start & Realtime Sync ═══ */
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
    const syncNativeServiceAuth = () => {
      try {
        const curU = auth.currentUser;
        if (curU && typeof curU.getIdToken === 'function') {
          curU.getIdToken(false).then(tok => {
            if (window.CognitoAndroid && typeof window.CognitoAndroid.syncAuthCredentials === 'function') {
              window.CognitoAndroid.syncAuthCredentials(S.me.uid, tok || '');
            }
          }).catch(() => {});
        } else if (window.CognitoAndroid && typeof window.CognitoAndroid.syncAuthCredentials === 'function') {
          window.CognitoAndroid.syncAuthCredentials(S.me.uid, '');
        }
      } catch {}
    };
    syncNativeServiceAuth();
    setInterval(syncNativeServiceAuth, 15 * 60 * 1000);
    loadDeletedAndClearedChats();
    hydrateMetadataCache();
    try {
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch {}
    $('#boot').hidden = true;
    $('#auth').hidden = true;
    $('#app').hidden = false;

    listen(db.ref('.info/serverTimeOffset'), 'value', s => { serverOffset = Number(s.val() || 0); });
    db.ref('users/' + S.me.uid + '/name').set(S.me.name).catch(() => {});
    if (S.me.email) db.ref('users/' + S.me.uid + '/email').set(S.me.email).catch(() => {});
    watchUser(S.me.uid);
    initPresence();

    // Clean up any legacy test/IP-address entries from userChats & contacts automatically
    setTimeout(() => {
      if (!S.me) return;
      S.index.forEach((_, k) => {
        if (isBogusOrIpEntry(k)) {
          S.index.delete(k);
          db.ref('userChats/' + S.me.uid + '/' + k).remove().catch(() => {});
        }
      });
      S.contacts.forEach((_, k) => {
        if (isBogusOrIpEntry(k)) {
          S.contacts.delete(k);
          db.ref('contacts/' + S.me.uid + '/' + k).remove().catch(() => {});
        }
      });
      scheduleListRender();
      paintPeople();
    }, 1200);

    listen(db.ref('settings/' + S.me.uid + '/clearedChats'), 'value', s => {
      const v = s.val() || {};
      Object.entries(v).forEach(([peerId, ts]) => {
        const curClr = S.clearedChats.get(peerId) || 0;
        if (Number(ts || 0) > curClr) S.clearedChats.set(peerId, Number(ts));
      });
      saveClearedChats();
      if (S.cur && S.cur.renderChatMessages) S.cur.renderChatMessages(true);
      scheduleListRender();
    });

    listen(db.ref('settings/' + S.me.uid + '/chatBgs'), 'value', s => {
      const v = s.val() || {};
      Object.entries(v).forEach(([peerId, bg]) => {
        if (bg && !S.chatBgs.has(peerId)) S.chatBgs.set(peerId, normalizeWallpaperId(String(bg)));
      });
      saveChatBgs();
      applyActiveChatWallpaper();
    });

    const chatsRef = db.ref('userChats/' + S.me.uid);
    const onChatIdx = s => {
      const peerId = s.key;
      const val = s.val() || {};
      const prev = S.index.get(peerId);
      const prevTs = prev ? Number(prev.ts || 0) : 0;
      const nextTs = Number(val.ts || 0);

      watchUser(peerId);
      if (!isGroup(peerId)) {
        watchPresence(peerId);
        if (window.__orbiaWatchContactCalls) window.__orbiaWatchContactCalls(peerId);
      }
      const lastStr = String(val.last || '');
      if (lastStr === 'Call connected' && val.from && val.from !== S.me.uid) {
        if (window.__cognitoOnRemoteCallConnected) window.__cognitoOnRemoteCallConnected(peerId);
      }
      if ((lastStr.startsWith('Incoming video call|') || lastStr.startsWith('Incoming voice call|')) && val.from && val.from !== S.me.uid) {
        const parts = lastStr.split('|');
        const cId = parts[1];
        if (cId && window.__orbiaTriggerIncomingCallCheck) {
          window.__orbiaTriggerIncomingCallCheck(peerId, cId);
        }
      } else if (
        S.ready &&
        val.from &&
        val.from !== S.me.uid &&
        nextTs > prevTs + 200 &&
        Number(val.unread || 0) > 0
      ) {
        if (!S.cur || S.cur.uid !== peerId) {
          playIncomingMessageRing(peerId, null);
          triggerSystemMessageNotification(peerId, nameOf(peerId), lastStr);
        } else if (document.hidden) {
          triggerSystemMessageNotification(peerId, nameOf(peerId), lastStr);
        }
      }

      const delAt = Math.max(S.deletedChats.get(peerId) || 0, S.clearedChats.get(peerId) || 0);
      if (delAt && nextTs > delAt + 1500) {
        S.deletedChats.delete(peerId);
        saveDeletedChats();
      }
      S.index.set(peerId, val);
      scheduleSaveMetadataCache();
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

    const contactsRef = db.ref('contacts/' + S.me.uid);
    const onContact = s => {
      const peerId = s.key;
      S.contacts.set(peerId, s.val());
      S.incoming.delete(peerId);
      S.sent.delete(peerId);
      watchUser(peerId);
      watchPresence(peerId);
      if (window.__orbiaWatchContactCalls) window.__orbiaWatchContactCalls(peerId);
      paintPeople();
      renderSearchOnlyPage();
      paintProfile();
      paintComposer();
      scheduleListRender();
    };
    listen(contactsRef, 'child_added', onContact);
    listen(contactsRef, 'child_removed', s => {
      S.contacts.delete(s.key);
      paintPeople();
      renderSearchOnlyPage();
      paintProfile();
      paintComposer();
      scheduleListRender();
    });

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

    const nfcRef = db.ref('nfcTap');
    const onNfcEntry = s => {
      const peerUid = s.key;
      const v = s.val() || {};
      if (!peerUid || !S.me || peerUid === S.me.uid || S.blocked.has(peerUid)) return;
      if (!S.users.has(peerUid) && (v.username || v.name)) {
        S.users.set(peerUid, { uid: peerUid, name: v.name || v.username || 'Member', username: v.username || '' });
      }
      watchUser(peerUid);
      if (v.targetUid === S.me.uid && Math.abs(nowMs() - (v.ts || 0)) < 45000 && !S.contacts.has(peerUid)) {
        S.incoming.set(peerUid, { ts: v.ts || nowMs(), status: 'pending' });
        vibrate3Times([85, 70, 85, 70, 120]);
        toast('📡 Nearby NFC request from ' + nameOf(peerUid) + '!');
        paintPeople();
        paintBadges();
      }
      const dlg = $('#dlg-namedrop');
      if (dlg && dlg.open) renderConnectOrbitNodes();
    };
    listen(nfcRef, 'child_added', onNfcEntry);
    listen(nfcRef, 'child_changed', onNfcEntry);
    listen(nfcRef, 'child_removed', () => {
      const dlg = $('#dlg-namedrop');
      if (dlg && dlg.open) renderConnectOrbitNodes();
    });

    const blocksRef = db.ref('blocks/' + S.me.uid);
    listen(blocksRef, 'child_added', s => { S.blocked.set(s.key, s.val()); watchUser(s.key); paintProfile(); scheduleListRender(); });
    listen(blocksRef, 'child_removed', s => { S.blocked.delete(s.key); paintProfile(); scheduleListRender(); });

    const disRef = db.ref('disabled');
    listen(disRef, 'child_added', s => { if (s.val() === true) S.disabled.add(s.key); else S.disabled.delete(s.key); });
    listen(disRef, 'child_changed', s => { if (s.val() === true) S.disabled.add(s.key); else S.disabled.delete(s.key); });
    listen(disRef, 'child_removed', s => { S.disabled.delete(s.key); });

    listen(db.ref('appUpdate'), 'value', s => {
      S.appUpdate = s.val() || null;
      paintProfile();
    });

    listen(db.ref('admins/' + S.me.uid), 'value', s => {
      const was = S.isAdmin;
      S.isAdmin = s.val() === true;
      if (S.isAdmin && !was) {
        watchAllUsersForAdmin();
      }
      paintProfile();
    });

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
    clearInterval(presenceSweepTimer);
    offs.forEach(fn => { try { fn(); } catch {} });
    offs = [];
    watchedUsers.forEach(fn => { try { fn(); } catch {} });
    watchedUsers.clear();
    presOffs.forEach(fn => { try { fn(); } catch {} });
    presOffs.clear();
    groupOffs.forEach(fn => { try { fn(); } catch {} });
    groupOffs.clear();
    watchedContactCallPeers.clear();
    closeChat();
    S.me = null;
    S.ready = false;
    S.index.clear();
    S.contacts.clear();
    S.incoming.clear();
    if ($('#list')) $('#list').textContent = '';
    if ($('#app')) $('#app').hidden = true;
    if ($('#auth')) $('#auth').hidden = false;
  }

  async function signOut() {
    clearInterval(presenceTimer);
    clearInterval(presenceSweepTimer);
    if (S.me) {
      const uid = S.me.uid;
      if (S.cur && S.cur.uid) {
        const cid = isGroup(S.cur.uid) ? S.cur.uid : chatId(uid, S.cur.uid);
        db.ref('chats/' + cid + '/active/' + uid).remove().catch(() => {});
        db.ref('chats/' + cid + '/typing/' + uid).remove().catch(() => {});
      }
      db.ref('nfcTap/' + uid).remove().catch(() => {});
      const offData = { online: false, lastSeen: TS };
      await Promise.all([
        db.ref('presence/' + uid).set(offData).catch(() => {}),
        db.ref('presencePub/' + uid).set(offData).catch(() => {})
      ]);
      db.ref('presence/' + uid).onDisconnect().cancel().catch(() => {});
      db.ref('presencePub/' + uid).onDisconnect().cancel().catch(() => {});
    }
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.syncAuthCredentials === 'function') {
        window.CognitoAndroid.syncAuthCredentials('', '');
      }
    } catch {}
    await auth.signOut();
  }

  /* ═══ Navigation & Routing (4 Pages: 1 Messages | 2 People | 3 Search Div Only | 4 Settings) ═══ */
  function showTab(t) {
    S.tab = t;
    if ($('#v-list')) $('#v-list').hidden = t !== 'chats';
    if ($('#v-people')) $('#v-people').hidden = t !== 'people';
    if ($('#v-search')) $('#v-search').hidden = t !== 'search';
    if ($('#v-profile')) $('#v-profile').hidden = t !== 'me';
    $$('#nav .tab').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    if (t === 'people') paintPeople();
    if (t === 'search') {
      renderSearchOnlyPage();
      setTimeout(() => { if ($('#search-only-inp')) $('#search-only-inp').focus(); }, 60);
    }
    if (t === 'me') paintProfile();
  }

  function nav(hash) {
    if (location.hash !== hash) history.pushState(null, '', hash);
    route();
  }

  function route() {
    if (!S.me) return;
    closePicker();
    closeEmojiPopover();
    closeUserProfileScreen();
    const h = location.hash.replace(/^#\/?/, '');
    const app = $('#app');
    const m = h.match(/^u\/(.+)$/);
    if (m) {
      const targetId = decodeURIComponent(m[1]);
      app.dataset.view = 'chat';
      openChat(targetId);
      return;
    }
    app.dataset.view = 'list';
    if (mobile()) closeChat();
    if (h === 'people') { showTab('people'); return; }
    if (h === 'search') { showTab('search'); return; }
    if (h === 'me' || h === 'settings') { showTab('me'); return; }
    showTab('chats');
    scheduleListRender();
  }

  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', route);
  $$('#nav .tab').forEach(b => {
    b.addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      closePicker();
      closeEmojiPopover();
      closeUserProfileScreen();
      const target = b.dataset.t;
      nav(target === 'chats' ? '#/' : '#/' + target);
    });
  });

  function paintBadges() {
    let unreadTotal = 0;
    S.index.forEach((v, k) => {
      const delAt = Math.max(S.deletedChats.get(k) || 0, S.clearedChats.get(k) || 0);
      if (delAt && Number(v.ts || 0) <= delAt + 1500) return;
      if (!S.blocked.has(k) && (v.unread || 0) > 0) {
        unreadTotal += Number(v.unread || 0);
      }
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

  /* ═══ 1. Messages List (#v-list) ═══ */
  let listRaf = 0;
  function scheduleListRender() {
    if (!listRaf) {
      listRaf = raf(() => {
        listRaf = 0;
        renderList();
      });
    }
  }

  function formatPreviewText(raw, peerUid) {
    const clrAt = S.clearedChats.get(peerUid) || 0;
    const ix = S.index.get(peerUid) || {};
    if (clrAt && Number(ix.ts || 0) <= clrAt + 1500) return 'Tap to start messaging';
    const s = String(raw || '').trim();
    if (!s || s === 'Group created') return 'Tap to start messaging';
    if (s.startsWith('Incoming video call|')) return '📹 FaceTime Video';
    if (s.startsWith('Incoming voice call|')) return '📞 Orbia Audio Call';
    if (s.startsWith(CALL_PREFIX)) {
      const co = parseCallPayload(s);
      if (co) return (co.type === 'video' ? '📹 FaceTime Video' : '📞 Orbia Audio Call') + (co.state === 'declined' ? ' · Missed' : '');
      return '📞 Call';
    }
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
    const allIds = new Set([...S.index.keys(), ...S.contacts.keys()]);
    const items = [];
    allIds.forEach(uid => {
      if (!uid || uid === S.me.uid || S.blocked.has(uid) || S.disabled.has(uid) || isBogusOrIpEntry(uid)) return;
      const delAt = S.deletedChats.get(uid) || 0;
      const ix = S.index.get(uid);
      if (delAt && (!ix || Number(ix.ts || 0) <= delAt + 1500)) return;

      const grp = isGroup(uid);
      const gObj = grp ? (S.groups.get(uid) || {}) : null;
      const meta = ix || { ts: (grp ? Number(gObj.createdAt || 0) : (S.contacts.get(uid) || 0)), last: grp ? (gObj.bio || 'Group Chat') : '', unread: 0 };
      const unread = Number(meta.unread || 0);
      if (S.msgFilter === 'unread' && unread <= 0) return;
      if (S.msgFilter === 'groups' && !grp) return;
      if (q) {
        const nm = nameOf(uid).toLowerCase();
        const u = S.users.get(uid) || {};
        const un = String(u.username || '').toLowerCase();
        const pv = String(meta.last || '').toLowerCase();
        const gBio = grp ? String(gObj.bio || '').toLowerCase() : '';
        const grpTag = grp ? 'group groups' : '';
        if (!nm.includes(q) && !un.includes(q) && !pv.includes(q) && !gBio.includes(q) && !grpTag.includes(q)) return;
      }
      items.push({ uid, ix: meta, grp, unread, pinned: !!meta.pinned, ts: Number(meta.ts || 0) });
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
            : '<strong>No conversations yet</strong>Open People or Search to connect with friends.');
      }
      return;
    }
    if (empty) empty.hidden = true;

    items.forEach(({ uid, ix, unread, pinned, ts }) => {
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

      row.appendChild(avw(uid, 52));

      const body = document.createElement('div');
      body.className = 'rbody';

      const topLine = document.createElement('div');
      topLine.className = 'rtop';

      const nameEl = document.createElement('span');
      nameEl.className = 'rname';
      paintName(nameEl, uid);

      const timeEl = document.createElement('span');
      timeEl.className = 'rtime';
      const clrAt = S.clearedChats.get(uid) || 0;
      timeEl.textContent = (clrAt && ts <= clrAt + 1500) ? '' : formatListTime(ts);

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
        if (S.editMode) {
          deleteConversation(uid);
          return;
        }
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
    const grp = isGroup(peerUid);
    const g = grp ? (S.groups.get(peerUid) || {}) : null;
    const isGrpAdmin = grp && g && (g.owner === S.me.uid || (g.members && g.members[S.me.uid] === 'admin'));
    const title = grp ? (isGrpAdmin ? 'Delete group?' : 'Leave & delete group?') : 'Delete conversation?';
    const desc = grp
      ? (isGrpAdmin ? 'This permanently deletes the group and its chat history.' : 'This removes you from the group and clears its chat history.')
      : 'This deletes this chat and clears its message history so old messages will not reappear.';
    if (!(await ask(title, desc, 'Delete'))) return;
    const me = S.me.uid;
    const cutMs = nowMs();
    S.deletedChats.set(peerUid, cutMs);
    S.clearedChats.set(peerUid, cutMs);
    saveDeletedChats();
    saveClearedChats();
    S.index.delete(peerUid);
    if (grp) S.groups.delete(peerUid);
    const cidToClear = grp ? peerUid : chatId(me, peerUid);
    clearCachedMessagesForChat(cidToClear);
    if (S.cur && S.cur.uid === peerUid) {
      S.cur.msgs.clear();
      backToList();
    }
    renderList();
    paintBadges();
    const tasks = [
      db.ref('userChats/' + me + '/' + peerUid).remove().catch(onDenied),
      db.ref('settings/' + me + '/clearedChats/' + peerUid).set(TS).catch(() => {})
    ];
    if (grp) {
      if (isGrpAdmin) {
        Object.keys((g && g.members) || {}).forEach(mUid => {
          tasks.push(db.ref('userChats/' + mUid + '/' + peerUid).remove().catch(() => {}));
        });
        tasks.push(db.ref('groups/' + peerUid).remove().catch(() => {}));
        tasks.push(db.ref('chats/' + peerUid).remove().catch(() => {}));
      } else {
        tasks.push(db.ref('groups/' + peerUid + '/members/' + me).remove().catch(() => {}));
      }
    }
    await Promise.all(tasks);
    scheduleSaveMetadataCache();
    toast(grp ? 'Group removed' : 'Conversation deleted');
  }

  async function clearChatMessagesOnly(peerUid) {
    if (!peerUid || !S.me) return;
    if (!(await ask('Clear chat history?', 'All previous messages in this conversation will be cleared for you.', 'Clear'))) return;
    const me = S.me.uid;
    const cutMs = nowMs();
    S.clearedChats.set(peerUid, cutMs);
    saveClearedChats();
    const cidToClear = isGroup(peerUid) ? peerUid : chatId(me, peerUid);
    clearCachedMessagesForChat(cidToClear);
    if (S.cur && S.cur.uid === peerUid) {
      S.cur.msgs.clear();
      if (S.cur.renderChatMessages) S.cur.renderChatMessages(true);
    }
    await Promise.all([
      db.ref('settings/' + me + '/clearedChats/' + peerUid).set(TS).catch(() => {}),
      db.ref('userChats/' + me + '/' + peerUid).update({ last: '', unread: 0 }).catch(() => {})
    ]);
    scheduleListRender();
    toast('Chat history cleared');
  }

  /* ═══ 4. Tap-on-Bubble Options Picker (#picker) ═══ */
  function openMessagePicker(key, m, anchorEl) {
    if (!S.cur || !S.me || !key || !m) return;
    triggerSingleTouchHaptic(14);
    const mine = m.uid === S.me.uid;
    const pk = $('#picker');
    const bd = $('#picker-backdrop');
    if (!pk || !bd) return;

    const myRx = (m.reactions && m.reactions[S.me.uid]) || '';
    const EMOJIS = ['❤️', '👍', '👎', '😂', '😮', '😢', '🔥', '💜'];

    pk.innerHTML = `
      <div class="pk-emoji-bar">
        ${EMOJIS.map(em => `<button type="button" class="pk-em-btn ${myRx === em ? 'on' : ''}" data-em="${em}">${em}</button>`).join('')}
      </div>
      <div class="pk-menu-list">
        <button type="button" class="pk-item" id="pk-reply"><svg class="ic"><use href="#i-reply"/></svg><span>Reply</span></button>
        ${m.text ? `<button type="button" class="pk-item" id="pk-copy"><svg class="ic"><use href="#i-copy"/></svg><span>Copy</span></button>` : ''}
        ${mine && m.text ? `<button type="button" class="pk-item" id="pk-edit"><svg class="ic"><use href="#i-edit"/></svg><span>Edit</span></button>` : ''}
        <button type="button" class="pk-item" id="pk-pin"><svg class="ic"><use href="#i-pin"/></svg><span>Pin</span></button>
        ${mine ? `<button type="button" class="pk-item danger" id="pk-unsend"><svg class="ic"><use href="#i-trash"/></svg><span>Unsend</span></button>` : ''}
      </div>
    `;

    bd.hidden = false;
    pk.hidden = false;

    if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      const top = Math.max(64, Math.min(window.innerHeight - 280, r.top - 52));
      const left = Math.max(12, Math.min(window.innerWidth - 268, mine ? r.right - 254 : r.left));
      pk.style.top = top + 'px';
      pk.style.left = left + 'px';
    }

    $$('.pk-em-btn', pk).forEach(btn => {
      btn.addEventListener('click', () => {
        const em = btn.dataset.em;
        closePicker();
        toggleMessageReaction(key, m, em);
      });
    });

    if ($('#pk-reply', pk)) {
      $('#pk-reply', pk).addEventListener('click', () => {
        closePicker();
        startReplyTo(key, m);
      });
    }
    if ($('#pk-copy', pk)) {
      $('#pk-copy', pk).addEventListener('click', () => {
        closePicker();
        if (navigator.clipboard && m.text) navigator.clipboard.writeText(m.text).catch(() => {});
        toast('Copied to clipboard');
      });
    }
    if ($('#pk-edit', pk)) {
      $('#pk-edit', pk).addEventListener('click', () => {
        closePicker();
        startEditMessage(key, m);
      });
    }
    if ($('#pk-pin', pk)) {
      $('#pk-pin', pk).addEventListener('click', () => {
        closePicker();
        pinMessageInChat(key, m);
      });
    }
    if ($('#pk-unsend', pk)) {
      $('#pk-unsend', pk).addEventListener('click', () => {
        closePicker();
        promptUnsendMessage(key);
      });
    }
  }

  function closePicker() {
    if ($('#picker')) $('#picker').hidden = true;
    if ($('#picker-backdrop')) $('#picker-backdrop').hidden = true;
  }
  if ($('#picker-backdrop')) $('#picker-backdrop').addEventListener('click', closePicker);

  async function toggleMessageReaction(key, m, emoji) {
    if (!S.cur || !S.me || !key) return;
    triggerSingleTouchHaptic(14);
    const cid = S.cur.cid;
    const myUid = S.me.uid;
    const curRx = (m.reactions && m.reactions[myUid]) || null;
    const nextVal = curRx === emoji ? null : emoji;
    if (!m.reactions) m.reactions = {};
    if (nextVal) m.reactions[myUid] = nextVal;
    else delete m.reactions[myUid];
    S.cur.msgs.set(key, m);
    if (S.cur.renderChatMessages) S.cur.renderChatMessages();
    if (nextVal === '❤️' || nextVal === '💜') {
      const rxUsers = Object.keys(m.reactions || {}).filter(u => m.reactions[u] === '❤️' || m.reactions[u] === '💜');
      if (rxUsers.length >= 2) {
        triggerHeartClimaxBurst();
      }
    }
    await db.ref('chats/' + cid + '/messages/' + key + '/reactions/' + myUid).set(nextVal).catch(onDenied);
  }

  function startReplyTo(key, m) {
    if (!S.cur) return;
    S.cur.editingKey = null;
    S.cur.replyingTo = { key, uid: m.uid, name: nameOf(m.uid), text: m.text || '📷 Photo' };
    if ($('#ctx-title')) $('#ctx-title').textContent = 'Replying to ' + S.cur.replyingTo.name;
    if ($('#ctx-text')) $('#ctx-text').textContent = S.cur.replyingTo.text;
    if ($('#ctx-bar')) $('#ctx-bar').hidden = false;
    if ($('#in')) $('#in').focus();
  }

  function startEditMessage(key, m) {
    if (!S.cur || !m || !m.text) return;
    S.cur.replyingTo = null;
    S.cur.editingKey = key;
    if ($('#ctx-title')) $('#ctx-title').textContent = 'Editing message';
    if ($('#ctx-text')) $('#ctx-text').textContent = m.text;
    if ($('#ctx-bar')) $('#ctx-bar').hidden = false;
    const inp = $('#in');
    if (inp) {
      inp.value = m.text;
      syncSendButtonState();
      inp.focus();
    }
  }

  function clearCtxBar() {
    if (S.cur) {
      S.cur.replyingTo = null;
      S.cur.editingKey = null;
    }
    if ($('#ctx-bar')) $('#ctx-bar').hidden = true;
  }
  if ($('#ctx-x')) $('#ctx-x').addEventListener('click', clearCtxBar);

  async function pinMessageInChat(key, m) {
    if (!S.cur || !S.me) return;
    const payload = { key, text: m.text || '📷 Photo', uid: m.uid, ts: TS };
    await db.ref('chats/' + S.cur.cid + '/pinnedMsg').set(payload).catch(onDenied);
    toast('Message pinned 📌');
  }
  if ($('#pin-bar-x')) {
    $('#pin-bar-x').addEventListener('click', async () => {
      if (!S.cur) return;
      await db.ref('chats/' + S.cur.cid + '/pinnedMsg').remove().catch(onDenied);
    });
  }

  /* ═══ 5. Conversation View (#conv — Hovering Translucent Profile Header & Matched/Liquid-Glass Bubbles) ═══ */
  function paintChatHeader() {
    if (!S.cur || !S.me) return;
    const uid = S.cur.uid;
    const grp = isGroup(uid);
    const avSlot = $('#c-av');
    if (avSlot) {
      avSlot.replaceChildren(avw(uid, 42));
    }
    const nameEl = $('#c-name');
    if (nameEl) paintName(nameEl, uid);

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

  function syncSendButtonState() {
    const inp = $('#in');
    const hasText = !!(inp && inp.value.trim().length > 0);
    const hasMedia = !!pendingPhotoDataUrl;
    const canSend = hasText || hasMedia;
    const sendBtn = $('#send');
    if (sendBtn) {
      sendBtn.disabled = !canSend;
      sendBtn.classList.toggle('ready', canSend);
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

  function parseCallPayload(text) {
    if (!text || typeof text !== 'string' || !text.startsWith(CALL_PREFIX)) return null;
    try { return JSON.parse(text.slice(CALL_PREFIX.length)); } catch { return null; }
  }

  function buildMessageRow(key, m, isSeenByPeer = false) {
    const mine = S.me && m.uid === S.me.uid;
    const callObj = parseCallPayload(m.text);

    if (callObj) {
      const isVid = callObj.type === 'video';
      const isDeclined = callObj.state === 'declined' || callObj.state === 'missed';
      const row = document.createElement('div');
      row.className = 'm ' + (mine ? 'me' : 'them') + ' call-log-row';
      row.dataset.key = key;

      const card = document.createElement('div');
      card.className = 'ios-call-chat-card' + (isDeclined ? ' missed' : '');
      const durSec = Number(callObj.dur || 0);
      const durTxt = durSec > 0 ? ` (${formatCallDur(durSec)})` : '';
      card.innerHTML = `
        <span class="ios-call-ic-badge ${isDeclined ? 'missed' : ''}">
          <svg class="ic"><use href="${isVid ? '#i-video' : '#i-phone'}"/></svg>
        </span>
        <div class="ios-call-card-body">
          <strong>${isVid ? 'FaceTime Video' : 'Orbia Audio'}</strong>
          <small>${isDeclined ? (mine ? 'Cancelled / No Answer' : 'Missed Call') : ((mine ? 'Outgoing Call' : 'Incoming Call') + durTxt)} · ${formatClockTime(m.timestamp || m.ts || Date.now())}</small>
        </div>
      `;
      row.appendChild(card);
      return row;
    }

    const isHeartOnly = !m.th && (m.text === '💜' || m.text === '❤️');
    const imgSrc = m.th && safeImgSrc(m.th) ? safeImgSrc(m.th) : '';
    const hasImg = !!imgSrc;
    const hasCaption = !!(m.text && String(m.text).trim().length > 0);

    const row = document.createElement('div');
    row.className = 'm ' + (mine ? 'me' : 'them') + (isHeartOnly ? ' heart-only' : '') + (hasImg ? ' has-media' : '') + (hasImg && !hasCaption ? ' media-only' : '');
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

    if (hasImg) {
      const mediaCard = document.createElement('div');
      mediaCard.className = 'imsg-media-card';
      const im = document.createElement('img');
      im.className = 'm-img';
      im.src = imgSrc;
      im.alt = 'Photo';
      im.addEventListener('load', () => {
        const box = $('#msgs');
        if (box && (box.scrollHeight - box.scrollTop - box.clientHeight) < 260) {
          box.scrollTop = box.scrollHeight;
        }
      });
      im.addEventListener('click', e => {
        e.stopPropagation();
        openPhotoViewer(im.src);
      });
      mediaCard.appendChild(im);
      bub.appendChild(mediaCard);
    }

    if (hasCaption) {
      const txt = document.createElement('span');
      txt.className = 'm-txt' + (isHeartOnly ? ' big-heart-anim' : '');
      txt.textContent = m.text;
      bub.appendChild(txt);
    }

    const meta = document.createElement('span');
    meta.className = 'm-meta' + (hasImg && !hasCaption ? ' media-overlay-meta' : '');
    if (m.edited) {
      const ed = document.createElement('span');
      ed.className = 'm-edited';
      ed.textContent = 'edited';
      meta.appendChild(ed);
    }
    const tm = document.createElement('span');
    tm.className = 'm-time';
    tm.textContent = formatClockTime(m.timestamp || m.ts || Date.now());
    meta.appendChild(tm);

    if (mine) {
      const statusLbl = document.createElement('span');
      statusLbl.className = 'm-delivery-status' + (isSeenByPeer ? ' seen' : '');
      statusLbl.textContent = isSeenByPeer ? '· Seen' : '· Delivered';
      meta.appendChild(statusLbl);
    }

    bub.appendChild(meta);

    if (m.reactions && typeof m.reactions === 'object') {
      const entries = Object.entries(m.reactions).filter(([, em]) => !!em);
      if (entries.length > 0) {
        const rxBar = document.createElement('div');
        rxBar.className = 'm-reactions-pill';
        const counts = new Map();
        entries.forEach(([, em]) => counts.set(em, (counts.get(em) || 0) + 1));
        counts.forEach((cnt, em) => {
          const sp = document.createElement('span');
          sp.textContent = cnt > 1 ? `${em} ${cnt}` : em;
          rxBar.appendChild(sp);
        });
        rxBar.addEventListener('click', e => {
          e.stopPropagation();
          openMessagePicker(key, m, bub);
        });
        bub.appendChild(rxBar);
      }
    }

    bub.addEventListener('click', e => {
      if (e.target.closest('.m-img')) return;
      e.stopPropagation();
      openMessagePicker(key, m, bub);
    });
    bub.addEventListener('contextmenu', e => {
      e.preventDefault();
      openMessagePicker(key, m, bub);
    });

    row.appendChild(bub);
    return row;
  }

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
      S.cur.msgs.delete(k);
      if (S.cur.renderChatMessages) S.cur.renderChatMessages();
      toast('Message unsent');
    });
  }

  function openChat(uid) {
    if (!uid || !S.me) return;
    if (S.cur && S.cur.uid === uid) {
      $('#chat-empty').hidden = true;
      $('#conv').hidden = false;
      applyActiveChatWallpaper();
      return;
    }
    closeChat();
    watchUser(uid);
    if (!isGroup(uid)) {
      watchPresence(uid);
      if (window.__orbiaWatchContactCalls) window.__orbiaWatchContactCalls(uid);
    }

    const grp = isGroup(uid);
    const cid = grp ? uid : chatId(S.me.uid, uid);
    const cachedMsgs = getCachedMessagesMap(cid);
    const c = {
      uid,
      cid,
      grp,
      offs: [],
      msgs: new Map(cachedMsgs),
      partnerInChat: false,
      peerUnread: 0,
      typing: false,
      heartGlow: false,
      peerHeartHold: false,
      replyingTo: null,
      editingKey: null,
      renderChatMessages: null,
      renderRaf: 0
    };
    S.cur = c;

    $('#chat-empty').hidden = true;
    $('#conv').hidden = false;
    if ($('#inchat-search-bar')) $('#inchat-search-bar').hidden = true;
    S.inChatSearchQ = '';
    paintChatHeader();
    paintComposer();
    syncSendButtonState();
    applyActiveChatWallpaper();

    if (!S.deletedChats.has(uid)) {
      db.ref('userChats/' + S.me.uid + '/' + uid + '/unread').set(0).catch(() => {});
    }

    const myActiveRef = db.ref('chats/' + cid + '/active/' + S.me.uid);
    myActiveRef.onDisconnect().remove().catch(() => {});
    myActiveRef.set(TS).catch(() => {});
    c.offs.push(() => myActiveRef.remove().catch(() => {}));

    const pinRef = db.ref('chats/' + cid + '/pinnedMsg');
    const onPin = s => {
      const v = s.val();
      const pb = $('#pin-bar');
      if (!pb) return;
      const clrAt = S.clearedChats.get(uid) || 0;
      const pinTs = Number((v && v.ts) || 0);
      const visible = !!(v && v.text && (!clrAt || !pinTs || pinTs > clrAt));
      pb.hidden = !visible;
      if (visible && $('#pin-bar-txt')) $('#pin-bar-txt').textContent = v.text;
    };
    pinRef.on('value', onPin, () => {});
    c.offs.push(() => pinRef.off('value', onPin));

    if (!grp) {
      const peerActiveRef = db.ref('chats/' + cid + '/active/' + uid);
      const onPeerAct = s => {
        c.partnerInChat = !!s.val();
        paintChatHeader();
        if (c.renderChatMessages) c.renderChatMessages();
      };
      peerActiveRef.on('value', onPeerAct, () => {});
      c.offs.push(() => peerActiveRef.off('value', onPeerAct));

      const peerUcRef = db.ref('userChats/' + uid + '/' + S.me.uid + '/unread');
      const onPeerUc = s => {
        c.peerUnread = Number(s.val() || 0);
        if (c.renderChatMessages) c.renderChatMessages();
      };
      peerUcRef.on('value', onPeerUc, () => {});
      c.offs.push(() => peerUcRef.off('value', onPeerUc));

      const peerTypRef = db.ref('chats/' + cid + '/typing/' + uid);
      const onPeerTyp = s => {
        const v = s.val();
        const active = !!(v && Math.abs(nowMs() - Number(v)) < 5000);
        c.typing = active;
        syncTypingRow();
        clearTimeout(peerTypingExpireT);
        if (active) {
          peerTypingExpireT = setTimeout(() => {
            if (S.cur === c) {
              c.typing = false;
              syncTypingRow();
            }
          }, 4200);
        }
      };
      peerTypRef.on('value', onPeerTyp, () => {});
      c.offs.push(() => peerTypRef.off('value', onPeerTyp));

      const peerHeartRef = db.ref('chats/' + cid + '/heartHold/' + uid);
      const onPeerHeart = s => {
        const val = s.val();
        const active = !!(val && Math.abs(nowMs() - Number(val)) < 12000);
        c.peerHeartHold = active;
        if (active) {
          lastPeerHeartTapMs = Date.now();
          triggerSingleTouchHaptic(28);
          spawnHoldHeartParticle(false);
          if ((Date.now() - lastMyHeartTapMs) < 10000) {
            triggerHeartClimaxBurst();
          }
        }
      };
      peerHeartRef.on('value', onPeerHeart, () => {});
      c.offs.push(() => peerHeartRef.off('value', onPeerHeart));
    }

    const msgsEl = $('#msgs');
    let lastRenderedCid = null;
    let lastRenderedSq = '';

    const performChatMessagesRender = (forceFull = false) => {
      if (!msgsEl || S.cur !== c) return;
      const clrAt = S.clearedChats.get(uid) || 0;
      const sq = (S.inChatSearchQ || '').trim().toLowerCase();
      const visibleEntries = [...c.msgs.entries()].filter(([, m]) => {
        if (!m || m.del) return false;
        const mTs = Number(m.timestamp || m.ts || 0);
        if (clrAt && mTs <= clrAt + 1200) return false;
        if (sq && !String(m.text || '').toLowerCase().includes(sq)) return false;
        return true;
      }).sort((a, b) => {
        const ta = Number(a[1].timestamp || a[1].ts || 0);
        const tb = Number(b[1].timestamp || b[1].ts || 0);
        return ta - tb;
      });

      const peerHasSeen = !grp && (c.partnerInChat || c.peerUnread === 0);
      const wasNearBottom = (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 140;
      const isInitialSwitch = lastRenderedCid !== cid || lastRenderedSq !== sq || forceFull;

      if (isInitialSwitch) {
        lastRenderedCid = cid;
        lastRenderedSq = sq;
        const frag = document.createDocumentFragment();
        if (visibleEntries.length > 0) {
          const dayPill = document.createElement('div');
          dayPill.className = 'day';
          dayPill.innerHTML = '<span>Today</span>';
          frag.appendChild(dayPill);
        }
        visibleEntries.forEach(([k, m]) => {
          const row = buildMessageRow(k, m, peerHasSeen);
          row.dataset.sig = JSON.stringify([m.text, m.edited, m.reactions, peerHasSeen, !!m.th]);
          frag.appendChild(row);
        });
        msgsEl.querySelectorAll('.m, .day').forEach(n => n.remove());
        const typEl = $('#typing-row', msgsEl);
        if (typEl) msgsEl.insertBefore(frag, typEl);
        else msgsEl.appendChild(frag);
        syncTypingRow();
        const lockToLastMsg = () => {
          if (!msgsEl) return;
          msgsEl.scrollTop = msgsEl.scrollHeight + 9999;
        };
        lockToLastMsg();
        requestAnimationFrame(lockToLastMsg);
        setTimeout(lockToLastMsg, 45);
        return;
      }

      // Incremental smooth DOM reconciliation (zero teardown lag)
      const validKeys = new Set(visibleEntries.map(([k]) => k));
      msgsEl.querySelectorAll('.m[data-key]').forEach(node => {
        if (!validKeys.has(node.dataset.key)) node.remove();
      });

      if (visibleEntries.length > 0 && !msgsEl.querySelector('.day')) {
        const dayPill = document.createElement('div');
        dayPill.className = 'day';
        dayPill.innerHTML = '<span>Today</span>';
        msgsEl.prepend(dayPill);
      } else if (visibleEntries.length === 0) {
        const dp = msgsEl.querySelector('.day');
        if (dp) dp.remove();
      }

      const typRow = $('#typing-row', msgsEl);
      visibleEntries.forEach(([k, m]) => {
        const sig = JSON.stringify([m.text, m.edited, m.reactions, peerHasSeen, !!m.th]);
        const existing = msgsEl.querySelector(`.m[data-key="${CSS.escape(k)}"]`);
        if (existing) {
          if (existing.dataset.sig !== sig) {
            const fresh = buildMessageRow(k, m, peerHasSeen);
            fresh.dataset.sig = sig;
            fresh.classList.add('no-enter-anim');
            existing.replaceWith(fresh);
          }
        } else {
          const fresh = buildMessageRow(k, m, peerHasSeen);
          fresh.dataset.sig = sig;
          if (typRow && typRow.parentNode === msgsEl) {
            msgsEl.insertBefore(fresh, typRow);
          } else {
            msgsEl.appendChild(fresh);
          }
        }
      });

      syncTypingRow();
      if (wasNearBottom) {
        msgsEl.scrollTop = msgsEl.scrollHeight;
      }
    };

    const renderChatMessages = (immediate = false) => {
      if (immediate === true) {
        if (c.renderRaf) { cancelAnimationFrame(c.renderRaf); c.renderRaf = 0; }
        performChatMessagesRender(true);
        return;
      }
      if (!c.renderRaf) {
        c.renderRaf = raf(() => {
          c.renderRaf = 0;
          performChatMessagesRender(false);
        });
      }
    };
    c.renderChatMessages = renderChatMessages;

    // Render cached messages in 0ms immediately on open!
    performChatMessagesRender(true);

    const appendSingleMessageFast = (key, m) => {
      if (!msgsEl || S.cur !== c || S.inChatSearchQ) {
        renderChatMessages();
        return;
      }
      const existing = msgsEl.querySelector(`.m[data-key="${CSS.escape(key)}"]`);
      if (existing) {
        renderChatMessages();
        return;
      }
      if (!msgsEl.querySelector('.day')) {
        const dayPill = document.createElement('div');
        dayPill.className = 'day';
        dayPill.innerHTML = '<span>Today</span>';
        msgsEl.prepend(dayPill);
      }
      const peerHasSeen = !grp && (c.partnerInChat || c.peerUnread === 0);
      const fresh = buildMessageRow(key, m, peerHasSeen);
      fresh.dataset.sig = JSON.stringify([m.text, m.edited, m.reactions, peerHasSeen, !!m.th]);
      const typRow = $('#typing-row', msgsEl);
      if (typRow && typRow.parentNode === msgsEl) {
        msgsEl.insertBefore(fresh, typRow);
      } else {
        msgsEl.appendChild(fresh);
      }
      syncTypingRow();
      msgsEl.scrollTop = msgsEl.scrollHeight + 9999;
    };

    let initialLoaded = false;
    const mRef = db.ref('chats/' + cid + '/messages').limitToLast(60);
    mRef.once('value', () => {
      initialLoaded = true;
      scheduleSaveMsgCache(cid, c.msgs);
      renderChatMessages(true);
    }).catch(() => { initialLoaded = true; });
    setTimeout(() => { initialLoaded = true; }, 450);

    const onAdd = s => {
      const v = s.val();
      if (!v) return;
      const clrAt = S.clearedChats.get(uid) || 0;
      const mTs = Number(v.timestamp || v.ts || 0);
      if (clrAt && mTs <= clrAt + 1200) return;

      const isNewMsg = !c.msgs.has(s.key);
      c.msgs.set(s.key, v);

      if (v.uid !== S.me.uid) {
        c.typing = false;
        db.ref('userChats/' + S.me.uid + '/' + uid + '/unread').set(0).catch(() => {});
      }
      if (initialLoaded) {
        scheduleSaveMsgCache(cid, c.msgs);
        if (isNewMsg) {
          appendSingleMessageFast(s.key, v);
          if (v.uid !== S.me.uid) {
            if (v.text === '💜' || v.text === '❤️') {
              lastPeerHeartTapMs = Date.now();
              spawnHoldHeartParticle(false);
              if ((Date.now() - lastMyHeartTapMs) < 10000) {
                triggerHeartClimaxBurst();
              } else {
                vibrate3Times([85, 70, 85, 70, 120]);
              }
            }
            playIncomingMessageRing(uid, s.key);
            if (document.hidden) {
              triggerSystemMessageNotification(uid, nameOf(v.uid || uid), v.text || '📷 Photo');
            }
          }
          return;
        }
      }
      renderChatMessages();
    };
    const onChange = s => {
      const v = s.val();
      if (!v) return;
      const clrAt = S.clearedChats.get(uid) || 0;
      const mTs = Number(v.timestamp || v.ts || 0);
      if (clrAt && mTs <= clrAt + 1200) return;
      c.msgs.set(s.key, v);
      scheduleSaveMsgCache(cid, c.msgs);
      renderChatMessages();
    };
    const onRem = s => {
      c.msgs.delete(s.key);
      scheduleSaveMsgCache(cid, c.msgs);
      renderChatMessages();
    };
    mRef.on('child_added', onAdd, () => {});
    mRef.on('child_changed', onChange, () => {});
    mRef.on('child_removed', onRem, () => {});
    c.offs.push(() => {
      if (c.renderRaf) cancelAnimationFrame(c.renderRaf);
      mRef.off('child_added', onAdd);
      mRef.off('child_changed', onChange);
      mRef.off('child_removed', onRem);
    });
    scheduleListRender();
  }

  function closeChat() {
    if (!S.cur) return;
    const c = S.cur;
    S.cur = null;
    clearTimeout(peerTypingExpireT);
    c.offs.forEach(fn => { try { fn(); } catch {} });
    clearCtxBar();
    clearPendingPhotoAttachment();
    closePicker();
    closeEmojiPopover();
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

  if ($('#inchat-q')) {
    $('#inchat-q').addEventListener('input', e => {
      S.inChatSearchQ = e.target.value;
      if (S.cur && S.cur.renderChatMessages) S.cur.renderChatMessages();
    });
  }
  if ($('#inchat-q-close')) {
    $('#inchat-q-close').addEventListener('click', () => {
      S.inChatSearchQ = '';
      if ($('#inchat-q')) $('#inchat-q').value = '';
      if ($('#inchat-search-bar')) $('#inchat-search-bar').hidden = true;
      if (S.cur && S.cur.renderChatMessages) S.cur.renderChatMessages();
    });
  }

  /* ═══ 6. Sending & Editing Messages, Apple Inline Media Card & Emoji Picker ═══ */
  function spawnHoldHeartParticle(isClimax = false) {
    const conv = $('#conv');
    if (!conv || conv.hidden) return;
    const p = document.createElement('span');
    p.className = 'heart-float-particle' + (isClimax ? ' climax' : '');
    const emojis = ['💜', '❤️', '💖', '✨'];
    p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    const spreadX = (Math.random() - 0.5) * (isClimax ? 300 : 110);
    const scale = isClimax ? (1.25 + Math.random() * 1.35) : (0.95 + Math.random() * 0.65);
    p.style.setProperty('--dx', spreadX.toFixed(1) + 'px');
    p.style.setProperty('--sc', scale.toFixed(2));
    p.style.right = isClimax ? (8 + Math.random() * 84) + '%' : '28px';
    conv.appendChild(p);
    setTimeout(() => p.remove(), 1500);
  }

  function triggerHeartClimaxBurst() {
    vibrate3Times([95, 75, 95, 75, 135]);
    const conv = $('#conv');
    if (conv && !conv.hidden) {
      const centerBurst = document.createElement('div');
      centerBurst.className = 'mutual-heart-stage-burst';
      centerBurst.innerHTML = '<div class="mutual-heart-core">💜</div><div class="mutual-heart-ring"></div>';
      conv.appendChild(centerBurst);
      setTimeout(() => centerBurst.remove(), 1450);
    }
    for (let i = 0; i < 30; i++) {
      setTimeout(() => spawnHoldHeartParticle(true), i * 30);
    }
  }

  function clearPendingPhotoAttachment() {
    pendingPhotoDataUrl = null;
    if ($('#imsg-att-card')) $('#imsg-att-card').hidden = true;
    if ($('#imsg-att-img')) $('#imsg-att-img').src = '';
    syncSendButtonState();
  }

  async function sendMessagePayload(rawText, photoDataUrl = null) {
    if (!S.cur || !S.me) return;
    const text = String(rawText || '').trim().slice(0, 4000);
    const th = photoDataUrl || null;
    if (!text && !th) return;

    const peerUid = S.cur.uid;
    const grp = S.cur.grp;
    const cid = S.cur.cid;
    const me = S.me.uid;
    const base = 'chats/' + cid;

    if (S.deletedChats.has(peerUid)) {
      S.deletedChats.delete(peerUid);
      saveDeletedChats();
    }

    if (!grp) {
      db.ref(base + '/typing/' + me).remove().catch(() => {});
    }

    if (text === '💜' || text === '❤️') {
      lastMyHeartTapMs = Date.now();
      vibrate3Times([85, 70, 85, 70, 120]);
      for (let i = 0; i < 5; i++) setTimeout(() => spawnHoldHeartParticle(false), i * 40);
      if (!grp) {
        db.ref(base + '/heartHold/' + me).set(TS).catch(() => {});
        if (S.cur.peerHeartHold || (Date.now() - lastPeerHeartTapMs) < 10000) {
          triggerHeartClimaxBurst();
        }
      }
    }

    if (S.cur.editingKey && !th) {
      const editKey = S.cur.editingKey;
      clearCtxBar();
      const existing = S.cur.msgs.get(editKey);
      if (existing) {
        existing.text = text;
        existing.edited = nowMs();
        S.cur.msgs.set(editKey, existing);
        if (S.cur.renderChatMessages) S.cur.renderChatMessages();
      }
      await db.ref(base + '/messages/' + editKey).update({ text, edited: TS }).catch(onDenied);
      toast('Message edited ✓');
      return;
    }

    const key = db.ref(base + '/messages').push().key || ('m_' + Date.now());
    const replyInfo = S.cur.replyingTo ? { ...S.cur.replyingTo } : null;
    const msg = { uid: me, timestamp: TS, text };
    if (th) msg.th = th;
    if (replyInfo && replyInfo.key) {
      msg.replyTo = replyInfo.key;
      msg.replyText = String(replyInfo.text || '').slice(0, 200);
      msg.replyUid = replyInfo.uid || me;
    }
    clearCtxBar();

    const optimisticMsg = { uid: me, timestamp: nowMs(), ts: nowMs(), text, th, replyToObj: replyInfo };
    S.cur.msgs.set(key, optimisticMsg);
    scheduleSaveMsgCache(cid, S.cur.msgs);
    if (S.cur.renderChatMessages) S.cur.renderChatMessages(true);

    const lastPreview = text || '📷 Photo';
    const up = {
      [base + '/messages/' + key]: msg,
      ['userChats/' + me + '/' + peerUid + '/last']: lastPreview,
      ['userChats/' + me + '/' + peerUid + '/ts']: TS,
      ['userChats/' + me + '/' + peerUid + '/from']: me,
      ['userChats/' + me + '/' + peerUid + '/unread']: 0
    };
    if (grp) {
      const g = S.groups.get(peerUid) || {};
      Object.keys(g.members || {}).forEach(mUid => {
        if (mUid !== me) {
          up['userChats/' + mUid + '/' + peerUid + '/last'] = lastPreview;
          up['userChats/' + mUid + '/' + peerUid + '/ts'] = TS;
          up['userChats/' + mUid + '/' + peerUid + '/from'] = me;
          up['userChats/' + mUid + '/' + peerUid + '/senderName'] = S.me.name;
          up['userChats/' + mUid + '/' + peerUid + '/unread'] = firebase.database.ServerValue.increment(1);
        }
      });
    } else {
      up['userChats/' + peerUid + '/' + me + '/last'] = lastPreview;
      up['userChats/' + peerUid + '/' + me + '/ts'] = TS;
      up['userChats/' + peerUid + '/' + me + '/from'] = me;
      up['userChats/' + peerUid + '/' + me + '/unread'] = firebase.database.ServerValue.increment(1);
    }

    try {
      await db.ref().update(up);
    } catch {
      try {
        await db.ref(base + '/messages/' + key).set(msg);
      } catch (err3) {
        onDenied(err3);
        toast('Couldn’t send message.', true);
        return;
      }
      db.ref('userChats/' + me + '/' + peerUid).update({ last: lastPreview, ts: TS, from: me, unread: 0 }).catch(() => {});
      if (!grp) {
        db.ref('userChats/' + peerUid + '/' + me).update({
          last: lastPreview,
          ts: TS,
          from: me,
          unread: firebase.database.ServerValue.increment(1)
        }).catch(() => {});
      }
    }
  }

  function submitComposerMessage(e) {
    if (e) e.preventDefault();
    const inp = $('#in');
    const textVal = inp ? inp.value : '';
    const photoVal = pendingPhotoDataUrl;
    if (!textVal.trim() && !photoVal) return;
    if (inp) {
      inp.value = '';
      inp.style.height = 'auto';
    }
    clearPendingPhotoAttachment();
    closeEmojiPopover();
    syncSendButtonState();
    triggerSingleTouchHaptic(12);
    sendMessagePayload(textVal, photoVal);
  }

  let lastTypWrite = 0;
  let myTypClearT = 0;
  if ($('#in')) {
    $('#in').addEventListener('input', () => {
      const inp = $('#in');
      inp.style.height = 'auto';
      inp.style.height = Math.min(92, inp.scrollHeight) + 'px';
      syncSendButtonState();
      if (S.cur && S.me && !S.cur.grp) {
        const hasVal = inp.value.trim().length > 0;
        if (!hasVal) {
          db.ref('chats/' + S.cur.cid + '/typing/' + S.me.uid).remove().catch(() => {});
          return;
        }
        if (Date.now() - lastTypWrite > 1500) {
          lastTypWrite = Date.now();
          db.ref('chats/' + S.cur.cid + '/typing/' + S.me.uid).set(TS).catch(() => {});
        }
        clearTimeout(myTypClearT);
        const cid = S.cur.cid;
        const myUid = S.me.uid;
        myTypClearT = setTimeout(() => {
          db.ref('chats/' + cid + '/typing/' + myUid).remove().catch(() => {});
        }, 3200);
      }
    });
    $('#in').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submitComposerMessage();
      }
    });
  }

  if ($('#send')) {
    $('#send').addEventListener('pointerdown', submitComposerMessage);
    $('#send').addEventListener('click', submitComposerMessage);
  }

  /* ═══ Apple iMessage Inline Emoji Button & Overflow-Safe Popover (#emoji-btn, #emoji-popover) ═══ */
  const APPLE_EMOJIS = [
    '😀','😂','🥹','😍','🥰','😘','🤩','😎',
    '😭','😤','🤔','🙄','😴','🥳','🤯','🫡',
    '💜','❤️','🔥','✨','🎉','💯','🙏','👍',
    '👏','🙌','🤝','💪','🫶','🚀','🎃','👻'
  ];

  function buildEmojiPopover() {
    const pop = $('#emoji-popover');
    if (!pop || pop.dataset.built === '1') return;
    pop.dataset.built = '1';
    pop.innerHTML = `
      <div class="em-pop-hdr">
        <span>Emojis &amp; Tapbacks</span>
        <button type="button" class="em-heart-pulse-chip" id="em-send-heart-pulse">💜 Heart Pulse</button>
      </div>
      <div class="em-pop-grid">
        ${APPLE_EMOJIS.map(em => `<button type="button" class="em-cell" data-em="${em}">${em}</button>`).join('')}
      </div>
    `;
    $$('.em-cell', pop).forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        triggerSingleTouchHaptic(8);
        const em = btn.dataset.em || '';
        const inp = $('#in');
        if (inp) {
          inp.value += em;
          inp.style.height = 'auto';
          inp.style.height = Math.min(92, inp.scrollHeight) + 'px';
          syncSendButtonState();
          inp.focus();
        }
      });
    });
    const pulseBtn = $('#em-send-heart-pulse', pop);
    if (pulseBtn) {
      pulseBtn.addEventListener('click', e => {
        e.stopPropagation();
        closeEmojiPopover();
        sendMessagePayload('💜', null);
      });
    }
  }

  function toggleEmojiPopover(e) {
    if (e) e.stopPropagation();
    const pop = $('#emoji-popover');
    if (!pop) return;
    buildEmojiPopover();
    triggerSingleTouchHaptic(10);
    pop.hidden = !pop.hidden;
    if ($('#emoji-btn')) $('#emoji-btn').classList.toggle('on', !pop.hidden);
  }

  function closeEmojiPopover() {
    const pop = $('#emoji-popover');
    if (pop) pop.hidden = true;
    if ($('#emoji-btn')) $('#emoji-btn').classList.remove('on');
  }

  if ($('#emoji-btn')) {
    $('#emoji-btn').addEventListener('click', toggleEmojiPopover);
  }
  document.addEventListener('click', e => {
    const pop = $('#emoji-popover');
    if (pop && !pop.hidden && !e.target.closest('#emoji-popover') && !e.target.closest('#emoji-btn')) {
      closeEmojiPopover();
    }
  });

  /* ═══ Apple iMessage Inline Photo Attachment Card (#attach, #imsg-att-card) ═══ */
  if ($('#attach')) {
    $('#attach').addEventListener('click', () => {
      triggerSingleTouchHaptic(8);
      if ($('#img-file')) $('#img-file').click();
    });
  }
  if ($('#img-file')) {
    $('#img-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        pendingPhotoDataUrl = await toAvatar(f, 1080);
        if ($('#imsg-att-img')) $('#imsg-att-img').src = pendingPhotoDataUrl;
        if ($('#imsg-att-card')) $('#imsg-att-card').hidden = false;
        syncSendButtonState();
        if ($('#in')) $('#in').focus();
      } catch {
        toast('Couldn’t read image.', true);
      }
    });
  }
  if ($('#imsg-att-clear')) {
    $('#imsg-att-clear').addEventListener('click', e => {
      e.stopPropagation();
      clearPendingPhotoAttachment();
    });
  }

  function openPhotoViewer(src) {
    if (!src) return;
    if ($('#iv-img')) $('#iv-img').src = src;
    if ($('#dlg-img') && !$('#dlg-img').open) $('#dlg-img').showModal();
  }
  if ($('#iv-x')) $('#iv-x').addEventListener('click', () => $('#dlg-img').close());

  /* ═══ 8. Full-Screen Apple iOS 26 Audio Call & FaceTime Video Call Engine ═══ */
  const WEBRTC_ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' }
  ];

  function formatCallDur(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function playCallRingTone(isOutgoing) {
    stopCallRingTone();
    const beep = () => {
      if (!prefs.sound) return;
      pulseSubBassHaptic(180, isOutgoing ? 440 : 520);
      if (!isOutgoing) vibrate3Times([120, 80, 120, 80, 160]);
    };
    beep();
    callRingInt = setInterval(beep, 2400);
  }
  function stopCallRingTone() {
    clearInterval(callRingInt);
    callRingInt = 0;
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
    if ($('#call-peer-name')) $('#call-peer-name').textContent = nameOf(c.peerUid);
    if ($('#call-center-av')) $('#call-center-av').replaceChildren(avw(c.peerUid, 134));
    if ($('#call-e2e-pill')) {
      $('#call-e2e-pill').textContent = c.isVideo ? '📹 FaceTime Video' : '📞 Orbia Audio';
    }
    const amb = $('#call-ambient-bg');
    if (amb) {
      const ph = safeImgSrc(S.photos.get(c.peerUid));
      amb.style.backgroundImage = ph ? `url("${ph}")` : 'none';
    }
    const stEl = $('#call-state-txt');
    if (stEl) {
      if (c.state === 'connected') {
        const elapsed = Math.max(0, Math.floor((Date.now() - (c.connectedAtMs || Date.now())) / 1000));
        stEl.textContent = formatCallDur(elapsed);
      } else {
        stEl.textContent = c.isOutgoing
          ? (c.isVideo ? 'Calling FaceTime Video…' : 'Calling Audio…')
          : (c.isVideo ? 'Incoming FaceTime Video…' : 'Incoming Audio Call…');
      }
    }
    const isIncomingRinging = !c.isOutgoing && c.state === 'ringing';
    if ($('#call-incoming-bar')) $('#call-incoming-bar').hidden = !isIncomingRinging;
    if ($('#call-active-bar')) $('#call-active-bar').hidden = isIncomingRinging;
    if ($('#call-cam-btn')) {
      $('#call-cam-btn').hidden = !c.isVideo;
      $('#call-cam-btn').classList.toggle('on', !c.isCameraOn);
    }
    if ($('#call-flip-btn')) $('#call-flip-btn').hidden = !c.isVideo;
    if ($('#call-local-pip')) $('#call-local-pip').hidden = !(c.isVideo && c.isCameraOn);
    if ($('#call-mic-btn')) $('#call-mic-btn').classList.toggle('on', !!c.isMicMuted);
    if ($('#call-mic-lbl')) $('#call-mic-lbl').textContent = c.isMicMuted ? 'Muted' : 'Mute';
    if ($('#call-spk-btn')) $('#call-spk-btn').classList.toggle('on', !!c.isSpeakerOn);
  }

  async function acquireLocalMediaResilient(isVideo, facingMode = 'user') {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return new MediaStream();
    }
    if (isVideo) {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } }
        });
      } catch {
        try {
          return await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        } catch {
          try {
            toast('Camera unavailable on this device — connecting with audio.');
            return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          } catch {
            return new MediaStream();
          }
        }
      }
    } else {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: false
        });
      } catch {
        try {
          return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } catch {
          return new MediaStream();
        }
      }
    }
  }

  function playRemoteMedia() {
    const remAudio = $('#call-remote-audio');
    if (remAudio && remAudio.srcObject) {
      remAudio.muted = false;
      remAudio.volume = 1;
      remAudio.play().catch(() => {});
    }
    const remVid = $('#call-remote-video');
    if (remVid && remVid.srcObject) {
      remVid.muted = false;
      remVid.play().catch(() => {
        remVid.muted = true;
        remVid.play().catch(() => {});
      });
    }
  }

  async function flushPendingIceCandidates() {
    if (!webPeerConnection || !webPeerConnection.remoteDescription || !webPeerConnection.remoteDescription.type) return;
    while (pendingRemoteIceCandidates.length > 0) {
      const cand = pendingRemoteIceCandidates.shift();
      try { await webPeerConnection.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
    }
  }

  async function setupWebRtcPeerConnection(cid, callId, isCaller, isVideo, preStream) {
    cleanupWebRtcMedia();
    pendingRemoteIceCandidates = [];
    webLocalStream = preStream || await acquireLocalMediaResilient(isVideo);

    if (isVideo && webLocalStream.getVideoTracks().length > 0) {
      const localVid = $('#call-local-video');
      if (localVid) {
        localVid.srcObject = webLocalStream;
        localVid.muted = true;
        localVid.play().catch(() => {});
      }
    }

    webPeerConnection = new RTCPeerConnection({
      iceServers: WEBRTC_ICE_SERVERS,
      iceCandidatePoolSize: 4
    });
    webRemoteStream = new MediaStream();

    const localTracks = webLocalStream.getTracks();
    if (localTracks.length > 0) {
      localTracks.forEach(track => {
        webPeerConnection.addTrack(track, webLocalStream);
      });
    } else {
      try {
        webPeerConnection.addTransceiver('audio', { direction: 'recvonly' });
        if (isVideo) webPeerConnection.addTransceiver('video', { direction: 'recvonly' });
      } catch {}
    }

    webPeerConnection.ontrack = event => {
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach(t => webRemoteStream.addTrack(t));
      } else if (event.track) {
        webRemoteStream.addTrack(event.track);
      }
      const remAudio = $('#call-remote-audio');
      if (remAudio) remAudio.srcObject = webRemoteStream;
      if (isVideo || webRemoteStream.getVideoTracks().length > 0) {
        const remVid = $('#call-remote-video');
        if (remVid) {
          remVid.srcObject = webRemoteStream;
          remVid.hidden = false;
        }
        if ($('#call-center-av-wrap')) $('#call-center-av-wrap').hidden = true;
      }
      playRemoteMedia();
    };

    const myCandPath = 'chats/' + cid + '/calls/' + callId + '/' + (isCaller ? 'callerCandidates' : 'calleeCandidates');
    webPeerConnection.onicecandidate = event => {
      if (event.candidate && event.candidate.candidate) {
        db.ref(myCandPath).push({
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid || '0',
          sdpMLineIndex: event.candidate.sdpMLineIndex != null ? event.candidate.sdpMLineIndex : 0
        }).catch(() => {});
      }
    };

    const handleConnChange = () => {
      if (!webPeerConnection || !activeWebCall) return;
      const st = webPeerConnection.connectionState || webPeerConnection.iceConnectionState;
      if ((st === 'connected' || st === 'completed') && activeWebCall.state !== 'connected') {
        onWebCallConnected();
      } else if (st === 'failed') {
        endWebCall(false, false);
      }
    };
    webPeerConnection.onconnectionstatechange = handleConnChange;
    webPeerConnection.oniceconnectionstatechange = handleConnChange;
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
      try {
        webPeerConnection.ontrack = null;
        webPeerConnection.onicecandidate = null;
        webPeerConnection.onconnectionstatechange = null;
        webPeerConnection.oniceconnectionstatechange = null;
        webPeerConnection.close();
      } catch {}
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
    clearTimeout(callRingTimeout);
    callRingTimeout = 0;
    activeWebCall.state = 'connected';
    activeWebCall.connectedAtMs = Date.now();
    playRemoteMedia();
    syncCallModalUI();
    clearInterval(callTimerInt);
    callTimerInt = setInterval(syncCallModalUI, 1000);
  }

  window.__cognitoOnRemoteCallConnected = peerUid => {
    if (!activeWebCall || activeWebCall.peerUid !== peerUid) return;
    onWebCallConnected();
  };

  function attachCallSignalingListeners(cid, callId, isCaller) {
    if (callSignalingCleanup) { try { callSignalingCleanup(); } catch {} callSignalingCleanup = null; }
    const callRef = db.ref('chats/' + cid + '/calls/' + callId);
    const remoteCandRef = callRef.child(isCaller ? 'calleeCandidates' : 'callerCandidates');
    let seenNode = false;
    let appliedRemoteAnswer = false;

    const onCallVal = async snap => {
      const val = snap.val();
      if (!activeWebCall || activeWebCall.callId !== callId) return;
      if (!val) {
        if (seenNode) endWebCall(true, false);
        return;
      }
      seenNode = true;
      if (val.status === 'ended' || val.status === 'declined') {
        endWebCall(true, val.status === 'declined');
        return;
      }
      if (isCaller && val.answer && val.answer.sdp && webPeerConnection && !appliedRemoteAnswer) {
        appliedRemoteAnswer = true;
        try {
          await webPeerConnection.setRemoteDescription(new RTCSessionDescription({
            type: val.answer.type || 'answer',
            sdp: val.answer.sdp
          }));
          await flushPendingIceCandidates();
        } catch (err) {
          console.warn('setRemoteDescription error:', err);
          appliedRemoteAnswer = false;
        }
      }
      if (val.status === 'connected' && activeWebCall.state !== 'connected') {
        onWebCallConnected();
      }
    };

    const onRemoteCand = snap => {
      const c = snap.val();
      if (!c || !c.candidate) return;
      if (webPeerConnection && webPeerConnection.remoteDescription && webPeerConnection.remoteDescription.type) {
        webPeerConnection.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      } else {
        pendingRemoteIceCandidates.push(c);
      }
    };

    callRef.on('value', onCallVal);
    remoteCandRef.on('child_added', onRemoteCand);
    callSignalingCleanup = () => {
      callRef.off('value', onCallVal);
      remoteCandRef.off('child_added', onRemoteCand);
    };
  }

  async function acceptIncomingWebCall() {
    if (!activeWebCall || !S.me) return;
    const { peerUid, callId, isVideo } = activeWebCall;
    const cid = chatId(S.me.uid, peerUid);
    const callRef = db.ref('chats/' + cid + '/calls/' + callId);
    stopCallRingTone();
    try {
      const snap = await callRef.once('value');
      const val = snap.val();
      if (!val || !val.offer || !val.offer.sdp) {
        toast('Call offer expired.', true);
        endWebCall(false, false);
        return;
      }
      const stream = await acquireLocalMediaResilient(isVideo);
      await setupWebRtcPeerConnection(cid, callId, false, isVideo, stream);
      await webPeerConnection.setRemoteDescription(new RTCSessionDescription({
        type: val.offer.type || 'offer',
        sdp: val.offer.sdp
      }));
      await flushPendingIceCandidates();
      const answer = await webPeerConnection.createAnswer();
      await webPeerConnection.setLocalDescription(answer);
      await callRef.update({
        status: 'connected',
        answer: { type: answer.type || 'answer', sdp: answer.sdp }
      });
      await db.ref('userChats/' + peerUid + '/' + S.me.uid).update({
        last: 'Call connected',
        ts: TS,
        from: S.me.uid
      }).catch(() => {});
      onWebCallConnected();
    } catch (err) {
      console.warn('acceptIncomingWebCall error:', err);
      toast('Could not connect call.', true);
      endWebCall(false, true);
    }
  }

  let callRingTimeout = 0;
  function endWebCall(fromRemote = false, wasDeclined = false) {
    stopCallRingTone();
    clearTimeout(callRingTimeout);
    callRingTimeout = 0;
    clearInterval(callTimerInt);
    callTimerInt = 0;
    if (callSignalingCleanup) { try { callSignalingCleanup(); } catch {} callSignalingCleanup = null; }
    cleanupWebRtcMedia();
    const c = activeWebCall;
    activeWebCall = null;
    syncCallModalUI();
    if (c && S.me) {
      const cid = chatId(S.me.uid, c.peerUid);
      const durSec = c.connectedAtMs ? Math.max(1, Math.floor((Date.now() - c.connectedAtMs) / 1000)) : 0;
      const finalState = (wasDeclined || (!c.connectedAtMs && c.state !== 'connected')) ? 'declined' : 'ended';
      const encoded = CALL_PREFIX + JSON.stringify({
        type: c.isVideo ? 'video' : 'audio',
        caller: c.isOutgoing ? S.me.uid : c.peerUid,
        state: finalState,
        dur: durSec
      });
      const summaryPreview = (c.isVideo ? '📹 FaceTime Video' : '📞 Orbia Audio Call') + (finalState === 'declined' ? ' · Missed' : '');
      if (!fromRemote) {
        db.ref('chats/' + cid + '/calls/' + c.callId).update({
          status: finalState,
          endedAt: TS,
          dur: durSec
        }).catch(() => {});
      }
      db.ref('chats/' + cid + '/messages/' + c.callId + '/text').set(encoded).catch(() => {});
      db.ref('userChats/' + S.me.uid + '/' + c.peerUid + '/last').set(summaryPreview).catch(() => {});
      if (!fromRemote) {
        db.ref('userChats/' + c.peerUid + '/' + S.me.uid + '/last').set(summaryPreview).catch(() => {});
      }
    }
  }

  function handleIncomingCallSnapshot(peerUid, callId, val) {
    if (!callId || !S.me || !val) return;
    if (val.calleeUid !== S.me.uid || val.status !== 'ringing') return;
    if (handledCallIds.has(callId) || activeWebCall) return;
    if (val.createdAt && Math.abs(nowMs() - Number(val.createdAt)) > 55000) return;
    handledCallIds.add(callId);
    const cid = chatId(S.me.uid, peerUid);
    activeWebCall = {
      peerUid: val.callerUid || peerUid,
      isVideo: !!val.isVideo,
      isOutgoing: false,
      callId,
      state: 'ringing',
      isMicMuted: false,
      isSpeakerOn: true,
      isCameraOn: !!val.isVideo,
      facingMode: 'user'
    };
    syncCallModalUI();
    playCallRingTone(false);
    triggerSystemCallNotification(val.callerUid || peerUid, nameOf(val.callerUid || peerUid), !!val.isVideo);
    attachCallSignalingListeners(cid, callId, false);
  }

  window.__orbiaTriggerIncomingCallCheck = (peerUid, callId) => {
    if (!S.me || !peerUid || !callId || handledCallIds.has(callId) || activeWebCall) return;
    const cid = chatId(S.me.uid, peerUid);
    db.ref('chats/' + cid + '/calls/' + callId).once('value').then(snap => {
      if (snap && snap.val()) handleIncomingCallSnapshot(peerUid, callId, snap.val());
    }).catch(() => {});
  };

  window.__orbiaWatchContactCalls = peerUid => {
    if (!S.me || !peerUid || isGroup(peerUid) || watchedContactCallPeers.has(peerUid)) return;
    watchedContactCallPeers.add(peerUid);
    const cid = chatId(S.me.uid, peerUid);
    const callsRef = db.ref('chats/' + cid + '/calls').limitToLast(5);
    const onCallChild = snap => {
      handleIncomingCallSnapshot(peerUid, snap.key, snap.val() || {});
    };
    listen(callsRef, 'child_added', onCallChild);
    listen(callsRef, 'child_changed', onCallChild);
  };

  window.__cognitoStartCall = async (peerUid, callType = 'audio') => {
    if (!S.me || !peerUid || isGroup(peerUid) || activeWebCall) return;
    triggerSingleTouchHaptic(18);
    const isVideo = callType === 'video';
    const cid = chatId(S.me.uid, peerUid);
    const base = 'chats/' + cid;
    const callId = db.ref(base + '/calls').push().key || ('call_' + Date.now());
    handledCallIds.add(callId);

    activeWebCall = {
      peerUid,
      isVideo,
      isOutgoing: true,
      callId,
      state: 'ringing',
      isMicMuted: false,
      isSpeakerOn: true,
      isCameraOn: isVideo,
      facingMode: 'user'
    };
    syncCallModalUI();
    playCallRingTone(true);
    clearTimeout(callRingTimeout);
    callRingTimeout = setTimeout(() => {
      if (activeWebCall && activeWebCall.callId === callId && activeWebCall.state !== 'connected') {
        toast('No answer');
        endWebCall(false, true);
      }
    }, 45000);

    try {
      const stream = await acquireLocalMediaResilient(isVideo);
      await setupWebRtcPeerConnection(cid, callId, true, isVideo, stream);
      attachCallSignalingListeners(cid, callId, true);

      const offer = await webPeerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: isVideo
      });
      await webPeerConnection.setLocalDescription(offer);

      await db.ref(base + '/calls/' + callId).set({
        callerUid: S.me.uid,
        calleeUid: peerUid,
        isVideo,
        status: 'ringing',
        createdAt: TS,
        offer: { type: offer.type || 'offer', sdp: offer.sdp }
      });

      const encoded = CALL_PREFIX + JSON.stringify({ type: isVideo ? 'video' : 'audio', caller: S.me.uid, state: 'ringing', dur: 0 });
      const preview = (isVideo ? 'Incoming video call|' : 'Incoming voice call|') + callId;
      await db.ref().update({
        [base + '/messages/' + callId]: { uid: S.me.uid, timestamp: TS, text: encoded },
        ['userChats/' + S.me.uid + '/' + peerUid + '/last']: preview,
        ['userChats/' + S.me.uid + '/' + peerUid + '/ts']: TS,
        ['userChats/' + S.me.uid + '/' + peerUid + '/from']: S.me.uid,
        ['userChats/' + S.me.uid + '/' + peerUid + '/unread']: 0,
        ['userChats/' + peerUid + '/' + S.me.uid + '/last']: preview,
        ['userChats/' + peerUid + '/' + S.me.uid + '/ts']: TS,
        ['userChats/' + peerUid + '/' + S.me.uid + '/from']: S.me.uid,
        ['userChats/' + peerUid + '/' + S.me.uid + '/unread']: firebase.database.ServerValue.increment(1)
      }).catch(() => {});
    } catch (err) {
      console.warn('Start call error:', err);
      toast('Could not initiate call.', true);
      endWebCall(false, false);
    }
  };

  if ($('#c-call-audio')) $('#c-call-audio').addEventListener('click', () => { if (S.cur) window.__cognitoStartCall(S.cur.uid, 'audio'); });
  if ($('#c-call-video')) $('#c-call-video').addEventListener('click', () => { if (S.cur) window.__cognitoStartCall(S.cur.uid, 'video'); });
  if ($('#call-accept-btn')) $('#call-accept-btn').addEventListener('click', acceptIncomingWebCall);
  if ($('#call-decline-btn')) $('#call-decline-btn').addEventListener('click', () => endWebCall(false, true));
  if ($('#call-end-btn')) $('#call-end-btn').addEventListener('click', () => endWebCall(false, false));
  if ($('#call-mic-btn')) {
    $('#call-mic-btn').addEventListener('click', () => {
      if (!activeWebCall || !webLocalStream) return;
      triggerSingleTouchHaptic(10);
      activeWebCall.isMicMuted = !activeWebCall.isMicMuted;
      webLocalStream.getAudioTracks().forEach(t => { t.enabled = !activeWebCall.isMicMuted; });
      syncCallModalUI();
    });
  }
  if ($('#call-spk-btn')) {
    $('#call-spk-btn').addEventListener('click', () => {
      if (!activeWebCall) return;
      triggerSingleTouchHaptic(10);
      activeWebCall.isSpeakerOn = !activeWebCall.isSpeakerOn;
      const remAud = $('#call-remote-audio');
      if (remAud) remAud.volume = activeWebCall.isSpeakerOn ? 1.0 : 0.45;
      syncCallModalUI();
    });
  }
  if ($('#call-cam-btn')) {
    $('#call-cam-btn').addEventListener('click', () => {
      if (!activeWebCall || !webLocalStream) return;
      triggerSingleTouchHaptic(10);
      activeWebCall.isCameraOn = !activeWebCall.isCameraOn;
      webLocalStream.getVideoTracks().forEach(t => { t.enabled = activeWebCall.isCameraOn; });
      syncCallModalUI();
    });
  }
  if ($('#call-flip-btn')) {
    $('#call-flip-btn').addEventListener('click', async () => {
      if (!activeWebCall || !activeWebCall.isVideo || !webLocalStream) return;
      triggerSingleTouchHaptic(12);
      const nextFacing = activeWebCall.facingMode === 'environment' ? 'user' : 'environment';
      try {
        const newStream = await acquireLocalMediaResilient(true, nextFacing);
        const newVidTrack = newStream.getVideoTracks()[0];
        if (newVidTrack && webPeerConnection) {
          const sender = webPeerConnection.getSenders().find(s => s.track && s.track.kind === 'video');
          if (sender) await sender.replaceTrack(newVidTrack);
          webLocalStream.getVideoTracks().forEach(t => t.stop());
          webLocalStream = newStream;
          const localVid = $('#call-local-video');
          if (localVid) localVid.srcObject = newStream;
          activeWebCall.facingMode = nextFacing;
        }
      } catch {}
    });
  }

  /* ═══ 9. Animated NFC / AirDrop Radar Connect ═══ */
  let ndHeartbeatInt = 0;
  window.__orbiaOnHardwareNfcTag = targetUid => {
    if (!targetUid || !S.me || targetUid === S.me.uid) return;
    vibrate3Times([85, 70, 85, 70, 120]);
    openNfcUserProfileCard(String(targetUid).trim());
  };
  function openNameDropModal() {
    if (!S.me) return;
    vibrate3Times([70, 60, 70, 60, 95]);
    const dlg = $('#dlg-namedrop');
    if (!dlg) return;
    const u = S.users.get(S.me.uid) || {};
    if ($('#nd-av')) $('#nd-av').replaceChildren(avw(S.me.uid, 74));
    if ($('#nd-un')) $('#nd-un').textContent = u.username ? ('@' + u.username) : S.me.name;
    if ($('#nd-status')) $('#nd-status').textContent = 'Scanning for nearby users with NFC open…';
    if (!dlg.open) dlg.showModal();

    const myNfcRef = db.ref('nfcTap/' + S.me.uid);
    myNfcRef.onDisconnect().remove().catch(() => {});

    const broadcastPresenceOnRadar = () => {
      if (!S.me) return;
      const myRec = S.users.get(S.me.uid) || {};
      myNfcRef.set({
        uid: S.me.uid,
        name: S.me.name,
        username: myRec.username || '',
        ts: TS
      }).catch(() => {});
    };
    broadcastPresenceOnRadar();
    clearInterval(ndHeartbeatInt);
    ndHeartbeatInt = setInterval(broadcastPresenceOnRadar, 6000);
    renderConnectOrbitNodes();

    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.startNfcScan === 'function') {
        window.CognitoAndroid.startNfcScan(S.me.uid);
      }
    } catch {}
    if ('NDEFReader' in window) {
      try {
        const ndef = new window.NDEFReader();
        ndef.scan().then(() => {
          if ($('#nd-status')) $('#nd-status').textContent = '📡 Hardware NFC Active · Bring devices close or tap a user node!';
          ndef.onreading = ev => {
            try {
              for (const rec of ev.message.records) {
                if (rec.recordType === 'text') {
                  const dec = new TextDecoder().decode(rec.data);
                  if (dec && dec.startsWith('orbia:')) {
                    const targetUid = dec.slice(6).trim();
                    if (targetUid && targetUid !== S.me.uid) {
                      vibrate3Times([85, 70, 85, 70, 120]);
                      openNfcUserProfileCard(targetUid);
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

  function openNfcUserProfileCard(peerUid) {
    if (!peerUid || !S.me) return;
    triggerSingleTouchHaptic(16);
    watchUser(peerUid);
    watchPresence(peerUid);
    const dlg = $('#dlg-card');
    const box = $('#pcard');
    if (!dlg || !box) return;

    const renderCardContent = () => {
      const u = S.users.get(peerUid) || { uid: peerUid };
      const isFriend = S.contacts.has(peerUid);
      const isPending = S.sent.has(peerUid);
      const isIncoming = S.incoming.has(peerUid);

      box.innerHTML = '';
      const avHolder = document.createElement('div');
      avHolder.className = 'pcard-av-wrap';
      avHolder.appendChild(avw(peerUid, 136));
      const peerPhoto = safeImgSrc(S.photos.get(peerUid));
      if (peerPhoto) {
        avHolder.style.cursor = 'pointer';
        avHolder.title = 'Tap to view full profile photo';
        avHolder.addEventListener('click', () => openPhotoViewer(peerPhoto));
      }

      const nm = document.createElement('div');
      nm.className = 'pf-name-big pcard-title-lg';
      nm.style.marginTop = '10px';
      paintName(nm, peerUid);

      const un = document.createElement('div');
      un.className = 'pf-hero-un pcard-un-lg';
      un.textContent = '@' + (u.username || 'member');

      const actRow = document.createElement('div');
      actRow.className = 'pcard-act-row';

      if (isFriend) {
        const msgBtn = document.createElement('button');
        msgBtn.type = 'button';
        msgBtn.className = 'btn primary';
        msgBtn.style.flex = '1';
        msgBtn.textContent = 'Message';
        msgBtn.addEventListener('click', () => {
          dlg.close();
          closeNameDropModal();
          nav('#/u/' + encodeURIComponent(peerUid));
        });

        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'btn warn';
        rmBtn.textContent = 'Remove';
        rmBtn.addEventListener('click', async () => {
          await removeFriend(peerUid);
          renderCardContent();
        });
        actRow.append(msgBtn, rmBtn);
      } else if (isIncoming) {
        const accBtn = document.createElement('button');
        accBtn.type = 'button';
        accBtn.className = 'btn primary';
        accBtn.style.width = '100%';
        accBtn.textContent = '✓ Accept Add Request';
        accBtn.addEventListener('click', async () => {
          vibrate3Times([85, 70, 85, 70, 120]);
          await acceptFollowRequest(peerUid);
          renderCardContent();
        });
        actRow.appendChild(accBtn);
      } else {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn primary';
        addBtn.style.width = '100%';
        addBtn.textContent = isPending ? '✓ Request Sent' : '+ Add Friend';
        addBtn.disabled = isPending;
        addBtn.addEventListener('click', async () => {
          vibrate3Times([85, 70, 85, 70, 120]);
          const myRec = S.users.get(S.me.uid) || {};
          await db.ref('nfcTap/' + S.me.uid).set({
            uid: S.me.uid,
            name: S.me.name,
            username: myRec.username || '',
            targetUid: peerUid,
            ts: TS
          }).catch(() => {});
          await sendFollowRequest(peerUid);
          renderCardContent();
        });
        actRow.appendChild(addBtn);
      }

      box.append(avHolder, nm, un, actRow);
    };

    renderCardContent();
    if (!dlg.open) dlg.showModal();
  }
  if ($('#card-x')) $('#card-x').addEventListener('click', () => $('#dlg-card').close());

  function renderConnectOrbitNodes() {
    const box = $('#connect-orbit-nodes');
    if (!box || !S.me) return;
    db.ref('nfcTap').once('value').then(snap => {
      if (!box || !S.me) return;
      box.textContent = '';
      const val = snap.val() || {};
      const peers = Object.keys(val).filter(uid => {
        if (!uid || uid === S.me.uid || S.blocked.has(uid)) return false;
        if (S.contacts.has(uid)) return false;
        const entry = val[uid] || {};
        return Math.abs(nowMs() - Number(entry.ts || 0)) < 35000;
      });

      const statusEl = $('#nd-status');
      if (!peers.length) {
        if (statusEl) {
          statusEl.textContent = 'Scanning nearby… Ask the person next to you to open NFC Connect.';
        }
        return;
      }

      if (statusEl) {
        statusEl.textContent = `${peers.length} nearby user${peers.length > 1 ? 's' : ''} found! Tap their avatar to open profile & add.`;
      }

      const angles = [270, 35, 145, 210, 325, 90];
      peers.slice(0, 6).forEach((uid, idx) => {
        const entry = val[uid] || {};
        if (!S.users.has(uid) && (entry.name || entry.username)) {
          S.users.set(uid, { uid, name: entry.name || entry.username, username: entry.username || '' });
        }
        watchUser(uid);
        watchPresence(uid);
        const deg = angles[idx % angles.length] * (Math.PI / 180);
        const radius = 104;
        const x = Math.cos(deg) * radius;
        const y = Math.sin(deg) * radius;
        const node = document.createElement('button');
        node.type = 'button';
        node.className = 'orbit-peer-node';
        node.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px))`;
        node.style.animationDelay = (idx * 0.1) + 's';
        node.appendChild(avw(uid, 54));
        const lbl = document.createElement('span');
        lbl.className = 'orbit-peer-name';
        lbl.textContent = firstName(nameOf(uid));
        const badge = document.createElement('small');
        badge.className = 'orbit-peer-add-pill';
        badge.textContent = S.sent.has(uid) ? 'Requested' : '+ Add';
        node.append(lbl, badge);
        node.addEventListener('click', () => openNfcUserProfileCard(uid));
        box.appendChild(node);
      });
    }).catch(() => {});
  }

  if ($('#people-connect-btn')) $('#people-connect-btn').addEventListener('click', openNameDropModal);
  if ($('#search-nfc-scan-btn')) $('#search-nfc-scan-btn').addEventListener('click', openNameDropModal);
  if ($('#nd-close')) $('#nd-close').addEventListener('click', closeNameDropModal);
  if ($('#nd-pair-btn')) {
    $('#nd-pair-btn').addEventListener('click', () => {
      vibrate3Times([75, 65, 75, 65, 105]);
      renderConnectOrbitNodes();
      toast('Scanning nearby devices via NFC & Radar…');
    });
  }
  if ($('#connect-center-me')) {
    $('#connect-center-me').addEventListener('click', () => {
      vibrate3Times([75, 65, 75, 65, 105]);
      renderConnectOrbitNodes();
    });
  }

  /* ═══ 10. Authentic Apple iOS 26 Group Create Sheet with "To:" Recipient Token Bar (#dlg-grp-create) ═══ */
  let gcPhoto = null;
  const gcSelectedUids = new Set();

  function renderGroupSelectedChips() {
    const chipsBox = $('#gc-to-chips');
    if (!chipsBox) return;
    chipsBox.textContent = '';
    gcSelectedUids.forEach(uid => {
      const pill = document.createElement('span');
      pill.className = 'ios-to-token';
      pill.innerHTML = `<span>${firstName(nameOf(uid))}</span><button type="button" aria-label="Remove">✕</button>`;
      pill.querySelector('button').addEventListener('click', () => {
        gcSelectedUids.delete(uid);
        renderGroupSelectedChips();
        renderGroupCreateMembersList();
      });
      chipsBox.appendChild(pill);
    });
  }

  function renderGroupCreateMembersList() {
    const box = $('#gc-members');
    if (!box || !S.me) return;
    box.textContent = '';
    const q = ($('#gc-search') ? $('#gc-search').value.trim().toLowerCase() : '');
    const friends = [...S.contacts.keys()].filter(uid => {
      if (!q) return true;
      const nm = nameOf(uid).toLowerCase();
      const u = S.users.get(uid) || {};
      return nm.includes(q) || String(u.username || '').toLowerCase().includes(q);
    });
    if ($('#gc-go')) {
      $('#gc-go').disabled = false;
    }
    if (!friends.length) {
      box.innerHTML = '<div class="empty" style="padding:20px 12px">No matching contacts in People.</div>';
      return;
    }
    friends.forEach(uid => {
      const u = S.users.get(uid) || { uid };
      const lbl = document.createElement('label');
      const checked = gcSelectedUids.has(uid);
      lbl.className = 'gc-member-row' + (checked ? ' checked' : '');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = uid;
      cb.checked = checked;
      cb.addEventListener('change', () => {
        triggerSingleTouchHaptic(8);
        if (cb.checked) gcSelectedUids.add(uid);
        else gcSelectedUids.delete(uid);
        lbl.classList.toggle('checked', cb.checked);
        renderGroupSelectedChips();
      });
      const body = document.createElement('span');
      body.className = 'rbody';
      const nm = document.createElement('span');
      nm.className = 'rname';
      nm.style.fontSize = '15.5px';
      paintName(nm, uid);
      const sub = document.createElement('span');
      sub.className = 'rprev';
      sub.style.fontSize = '12.5px';
      sub.textContent = '@' + (u.username || 'member');
      body.append(nm, sub);
      const checkCircle = document.createElement('span');
      checkCircle.className = 'gc-ios-check';
      checkCircle.innerHTML = '✓';
      lbl.append(cb, avw(uid, 42), body, checkCircle);
      box.appendChild(lbl);
    });
  }

  function openGroupCreate() {
    if (!S.me) return;
    triggerSingleTouchHaptic(10);
    gcPhoto = null;
    gcSelectedUids.clear();
    const av = $('#gc-av-prev');
    if (av) {
      av.textContent = 'G';
    }
    if ($('#gc-name')) $('#gc-name').value = '';
    if ($('#gc-bio')) $('#gc-bio').value = '';
    if ($('#gc-search')) $('#gc-search').value = '';
    setMsg('#gc-err', '');
    renderGroupSelectedChips();
    renderGroupCreateMembersList();
    const dlg = $('#dlg-grp-create');
    if (dlg && !dlg.open) dlg.showModal();
  }
  if ($('#chat-new-grp-btn')) $('#chat-new-grp-btn').addEventListener('click', openGroupCreate);
  if ($('#people-grp-btn')) $('#people-grp-btn').addEventListener('click', openGroupCreate);
  if ($('#gc-no')) $('#gc-no').addEventListener('click', () => $('#dlg-grp-create').close());
  if ($('#gc-search')) $('#gc-search').addEventListener('input', renderGroupCreateMembersList);
  if ($('#gc-name')) {
    $('#gc-name').addEventListener('input', e => {
      if (!gcPhoto && $('#gc-av-prev')) {
        $('#gc-av-prev').textContent = initials(e.target.value || 'G');
      }
    });
  }
  if ($('#gc-av-btn')) $('#gc-av-btn').addEventListener('click', () => $('#gc-file').click());
  if ($('#gc-file')) {
    $('#gc-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        gcPhoto = await toAvatar(f, 256);
        const av = $('#gc-av-prev');
        if (av) {
          av.textContent = '';
          const im = new Image();
          im.src = gcPhoto;
          av.appendChild(im);
        }
      } catch {
        toast('Couldn’t read image.', true);
      }
    });
  }
  if ($('#gc-go')) {
    $('#gc-go').addEventListener('click', async () => {
      if (!S.me) return;
      const name = ($('#gc-name') ? $('#gc-name').value.trim() : '');
      const bio = ($('#gc-bio') ? $('#gc-bio').value.trim() : '');
      if (name.length < 2) {
        setMsg('#gc-err', 'Enter a group name (at least 2 characters).', 'bad');
        return;
      }
      const btn = $('#gc-go');
      btn.disabled = true;
      const gid = 'g_' + (db.ref('groups').push().key || Date.now());
      const me = S.me.uid;
      const members = { [me]: 'admin' };
      gcSelectedUids.forEach(u => { members[u] = 'member'; });
      const gObj = { name, bio, owner: me, createdAt: TS, members };
      if (gcPhoto) gObj.photo = gcPhoto;
      const up = { ['groups/' + gid]: gObj };
      Object.keys(members).forEach(m => {
        up['userChats/' + m + '/' + gid] = { last: '', ts: TS, from: me, unread: 0 };
      });
      try {
        await db.ref().update(up);
        $('#dlg-grp-create').close();
        nav('#/u/' + encodeURIComponent(gid));
      } catch (e) {
        onDenied(e);
        setMsg('#gc-err', 'Couldn’t create group.', 'bad');
      } finally {
        btn.disabled = false;
      }
    });
  }

  /* ═══ 11. Page 2: People Tab (#v-people) & Page 3: Search Div Only (#v-search) ═══ */
  async function sendFollowRequest(targetUid) {
    if (!S.me || !targetUid || targetUid === S.me.uid) return;
    triggerSingleTouchHaptic(12);
    await db.ref('requests/' + targetUid + '/' + S.me.uid).set({ ts: TS, status: 'pending' }).catch(onDenied);
    S.sent.set(targetUid, 'pending');
    toast('Add request sent to ' + nameOf(targetUid));
    paintPeople();
    renderSearchOnlyPage();
  }

  async function acceptFollowRequest(peerUid) {
    if (!S.me || !peerUid) return;
    triggerSingleTouchHaptic(15);
    const me = S.me.uid;
    await db.ref().update({
      ['contacts/' + me + '/' + peerUid]: TS,
      ['contacts/' + peerUid + '/' + me]: TS,
      ['requests/' + me + '/' + peerUid]: null,
      ['requests/' + peerUid + '/' + me]: null
    }).catch(onDenied);
    S.incoming.delete(peerUid);
    S.contacts.set(peerUid, nowMs());
    toast('Added ' + nameOf(peerUid) + ' to your People!');
    paintPeople();
    renderSearchOnlyPage();
    scheduleListRender();
  }

  async function declineFollowRequest(peerUid) {
    if (!S.me || !peerUid) return;
    await db.ref('requests/' + S.me.uid + '/' + peerUid).remove().catch(onDenied);
    S.incoming.delete(peerUid);
    paintPeople();
  }

  async function removeFriend(peerUid) {
    if (!S.me || !peerUid) return;
    if (!(await ask('Remove ' + nameOf(peerUid) + '?', 'This removes ' + nameOf(peerUid) + ' from your People list.', 'Remove'))) return;
    const me = S.me.uid;
    await db.ref().update({
      ['contacts/' + me + '/' + peerUid]: null,
      ['contacts/' + peerUid + '/' + me]: null
    }).catch(onDenied);
    S.contacts.delete(peerUid);
    paintPeople();
    renderSearchOnlyPage();
    scheduleListRender();
    toast('Removed ' + nameOf(peerUid));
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
        acceptBtn.addEventListener('click', e => { e.stopPropagation(); acceptFollowRequest(uid); });
        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'pbtn line';
        decBtn.textContent = 'Decline';
        decBtn.addEventListener('click', e => { e.stopPropagation(); declineFollowRequest(uid); });
        row.append(body, acceptBtn, decBtn);
        row.addEventListener('click', () => openNfcUserProfileCard(uid));
        reqList.appendChild(row);
      });
    }

    const frList = $('#fr-list');
    const frEmpty = $('#fr-empty');
    if (!frList) return;
    frList.textContent = '';

    const friends = [...S.contacts.keys()];
    if ($('#fr-n')) $('#fr-n').textContent = `(${friends.length})`;
    if (!friends.length) {
      if (frEmpty) frEmpty.hidden = false;
      return;
    }
    if (frEmpty) frEmpty.hidden = true;
    friends.filter(uid => !isBogusOrIpEntry(uid)).forEach(uid => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';

      if (S.peopleEditMode) {
        const delCircle = document.createElement('button');
        delCircle.type = 'button';
        delCircle.className = 'imsg-row-del-circle';
        delCircle.innerHTML = '−';
        delCircle.title = 'Remove person';
        delCircle.addEventListener('click', e => {
          e.stopPropagation();
          removeFriend(uid);
        });
        row.appendChild(delCircle);
      }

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

      const acts = document.createElement('div');
      acts.style.display = 'inline-flex';
      acts.style.alignItems = 'center';
      acts.style.gap = '6px';

      if (S.peopleEditMode) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'pbtn warn-pill';
        rmBtn.textContent = 'Remove';
        rmBtn.title = 'Remove from People';
        rmBtn.addEventListener('click', e => {
          e.stopPropagation();
          removeFriend(uid);
        });
        acts.appendChild(rmBtn);
      } else {
        const msgBtn = document.createElement('button');
        msgBtn.type = 'button';
        msgBtn.className = 'pbtn';
        msgBtn.textContent = 'Message';
        msgBtn.addEventListener('click', e => {
          e.stopPropagation();
          nav('#/u/' + encodeURIComponent(uid));
        });
        acts.appendChild(msgBtn);
      }

      row.append(body, acts);
      row.addEventListener('click', () => {
        if (S.peopleEditMode) {
          removeFriend(uid);
          return;
        }
        openNfcUserProfileCard(uid);
      });
      frList.appendChild(row);
    });
  }

  if ($('#people-edit-btn')) {
    $('#people-edit-btn').addEventListener('click', () => {
      triggerSingleTouchHaptic(8);
      S.peopleEditMode = !S.peopleEditMode;
      $('#people-edit-btn').textContent = S.peopleEditMode ? 'Done' : 'Edit';
      paintPeople();
    });
  }

  /* ═══ Page 3: Dedicated Search People & Groups Div (#v-search) ═══ */
  function buildSearchGroupRow(gid) {
    const g = S.groups.get(gid) || { id: gid, name: 'Group Chat' };
    const row = document.createElement('div');
    row.className = 'row imsg-row search-group-row';
    row.dataset.uid = gid;
    row.appendChild(avw(gid, 48));

    const body = document.createElement('div');
    body.className = 'rbody';
    const nm = document.createElement('div');
    nm.className = 'rname';
    nm.textContent = g.name || 'Group Chat';
    const badge = document.createElement('span');
    badge.className = 'search-grp-badge';
    badge.textContent = 'GROUP';
    nm.appendChild(badge);

    const mCount = Object.keys(g.members || {}).length;
    const sub = document.createElement('div');
    sub.className = 'rprev';
    sub.textContent = (mCount ? `${mCount} member${mCount === 1 ? '' : 's'}` : 'Group') + (g.bio ? ` · ${g.bio}` : '');
    body.append(nm, sub);

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'pbtn';
    const isMember = !!(g.members && S.me && g.members[S.me.uid]);
    openBtn.textContent = isMember ? 'Open' : 'Join & Open';
    openBtn.addEventListener('click', async e => {
      e.stopPropagation();
      triggerSingleTouchHaptic(10);
      if (!isMember && S.me) {
        await db.ref('groups/' + gid + '/members/' + S.me.uid).set('member').catch(() => {});
        await db.ref('userChats/' + S.me.uid + '/' + gid).update({
          last: g.bio || 'Joined group',
          ts: TS,
          unread: 0
        }).catch(() => {});
      }
      nav('#/u/' + encodeURIComponent(gid));
    });

    row.append(body, openBtn);
    row.addEventListener('click', () => nav('#/u/' + encodeURIComponent(gid)));
    return row;
  }

  function buildSearchPersonRow(uid, fallbackUn = '') {
    const isFriend = S.contacts.has(uid);
    const row = document.createElement('div');
    row.className = 'row imsg-row';
    row.dataset.uid = uid;
    row.appendChild(avw(uid, 48));
    const body = document.createElement('div');
    body.className = 'rbody';
    const nm = document.createElement('div');
    nm.className = 'rname';
    paintName(nm, uid);
    const u = S.users.get(uid) || {};
    const sub = document.createElement('div');
    sub.className = 'rprev';
    sub.textContent = '@' + (u.username || fallbackUn || 'member');
    body.append(nm, sub);

    const actBtn = document.createElement('button');
    actBtn.type = 'button';
    actBtn.className = 'pbtn';
    if (isFriend) {
      actBtn.textContent = 'Message';
      actBtn.addEventListener('click', e => {
        e.stopPropagation();
        nav('#/u/' + encodeURIComponent(uid));
      });
    } else {
      actBtn.textContent = S.sent.has(uid) ? 'Requested' : '+ Add';
      actBtn.disabled = S.sent.has(uid);
      actBtn.addEventListener('click', e => {
        e.stopPropagation();
        sendFollowRequest(uid);
      });
    }
    row.append(body, actBtn);
    row.addEventListener('click', () => openNfcUserProfileCard(uid));
    return row;
  }

  function renderSearchOnlyPage() {
    const resBox = $('#search-only-results');
    if (!resBox || !S.me) return;
    const rawQ = (S.fq || '').trim();
    const q = rawQ.replace(/^@/, '').toLowerCase();
    resBox.textContent = '';

    // 1. Collect matching Groups (from S.groups and S.index)
    const groupIds = new Set([...S.groups.keys(), ...[...S.index.keys()].filter(isGroup)]);
    const matchingGroups = [...groupIds].filter(gid => {
      if (!gid || S.deletedChats.has(gid) || isBogusOrIpEntry(gid)) return false;
      const g = S.groups.get(gid) || {};
      const gName = String(g.name || nameOf(gid) || '').toLowerCase();
      const gBio = String(g.bio || '').toLowerCase();
      if (!q) {
        return !!(g.members && g.members[S.me.uid]) || S.index.has(gid);
      }
      return gName.includes(q) || gBio.includes(q) || 'group'.includes(q) || 'groups'.includes(q);
    });

    // 2. Collect matching People (from S.contacts and known S.users)
    const candidateUids = new Set([...S.contacts.keys(), ...S.users.keys()]);
    const matchingPeople = [...candidateUids].filter(uid => {
      if (!uid || uid === S.me.uid || isGroup(uid) || S.blocked.has(uid) || S.disabled.has(uid) || isBogusOrIpEntry(uid)) return false;
      if (!q) return S.contacts.has(uid);
      const nm = nameOf(uid).toLowerCase();
      const u = S.users.get(uid) || {};
      const un = String(u.username || '').toLowerCase();
      return nm.includes(q) || un.includes(q);
    });

    if (!q) {
      resBox.innerHTML = '<div class="empty"><strong>Search People &amp; Groups</strong>Type a name, @username, or group name above, or tap Scan on the right for nearby NFC.</div>';
      return;
    }

    if (matchingGroups.length > 0) {
      const grpSec = document.createElement('div');
      grpSec.className = 'sec search-sec-hdr';
      grpSec.textContent = q ? `GROUPS (${matchingGroups.length})` : `YOUR GROUPS (${matchingGroups.length})`;
      resBox.appendChild(grpSec);
      matchingGroups.forEach(gid => {
        watchGroup(gid);
        resBox.appendChild(buildSearchGroupRow(gid));
      });
    }

    if (matchingPeople.length > 0) {
      const pplSec = document.createElement('div');
      pplSec.className = 'sec search-sec-hdr';
      pplSec.textContent = q ? `PEOPLE (${matchingPeople.length})` : `PEOPLE (${matchingPeople.length})`;
      resBox.appendChild(pplSec);
      matchingPeople.forEach(uid => {
        resBox.appendChild(buildSearchPersonRow(uid));
      });
    }

    if (q && !matchingGroups.length && !matchingPeople.length) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'empty';
      emptyEl.id = 'search-live-empty';
      emptyEl.innerHTML = '<strong>Searching directory…</strong>Looking for matching @username or groups.';
      resBox.appendChild(emptyEl);
    }

    // 3. Live Firebase lookup for @username and groups
    if (q.length >= 2) {
      db.ref('usernames/' + q).once('value').then(snap => {
        const foundUid = snap.val();
        if (foundUid && foundUid !== S.me.uid && !S.blocked.has(foundUid)) {
          watchUser(foundUid);
          setTimeout(() => {
            if ((S.fq || '').trim().replace(/^@/, '').toLowerCase() !== q) return;
            if (resBox.querySelector(`[data-uid="${CSS.escape(foundUid)}"]`)) return;
            const emp = $('#search-live-empty', resBox);
            if (emp) emp.remove();
            resBox.appendChild(buildSearchPersonRow(foundUid, q));
          }, 150);
        } else {
          const emp = $('#search-live-empty', resBox);
          if (emp && resBox.querySelectorAll('.row').length === 0) {
            emp.innerHTML = '<strong>No results found</strong>Try another @username, person, or group name.';
          }
        }
      }).catch(() => {});

      db.ref('groups').limitToLast(60).once('value').then(snap => {
        const allG = snap.val() || {};
        if ((S.fq || '').trim().replace(/^@/, '').toLowerCase() !== q) return;
        Object.entries(allG).forEach(([gid, gData]) => {
          if (!gid || !gData) return;
          S.groups.set(gid, { id: gid, ...gData });
          const gName = String(gData.name || '').toLowerCase();
          const gBio = String(gData.bio || '').toLowerCase();
          if (gName.includes(q) || gBio.includes(q)) {
            if (!resBox.querySelector(`[data-uid="${CSS.escape(gid)}"]`)) {
              const emp = $('#search-live-empty', resBox);
              if (emp) emp.remove();
              resBox.prepend(buildSearchGroupRow(gid));
            }
          }
        });
      }).catch(() => {});
    }
  }

  if ($('#search-only-inp')) {
    $('#search-only-inp').addEventListener('input', e => {
      S.fq = e.target.value;
      if ($('#search-only-clear')) $('#search-only-clear').hidden = !S.fq;
      renderSearchOnlyPage();
    });
  }
  if ($('#search-only-clear')) {
    $('#search-only-clear').addEventListener('click', () => {
      S.fq = '';
      if ($('#search-only-inp')) $('#search-only-inp').value = '';
      $('#search-only-clear').hidden = true;
      renderSearchOnlyPage();
    });
  }

  /* ═══ Enhanced Chat Settings / Contact & Group Info Sheet (#v-user-profile) ═══ */
  function openUserProfile(uid) {
    if (!uid || !S.me) return;
    activeProfileUid = uid;
    const screen = $('#v-user-profile');
    if (!screen) return;
    screen.hidden = false;
    const grp = isGroup(uid);
    const u = S.users.get(uid) || {};
    const g = grp ? (S.groups.get(uid) || {}) : null;

    const isGrpAdmin = !!(grp && g && (g.owner === S.me.uid || (g.members && g.members[S.me.uid] === 'admin')));

    const profilePhotoSrc = grp ? safeImgSrc(g && g.photo) : safeImgSrc(S.photos.get(uid));
    const avWrap = $('#up-av-wrap');
    if (avWrap) {
      avWrap.replaceChildren(avw(uid, 116));
      if (isGrpAdmin) {
        const camBadge = document.createElement('span');
        camBadge.className = 'up-av-plus-badge';
        camBadge.title = 'Change group photo';
        camBadge.innerHTML = '<svg class="ic"><use href="#i-plus"/></svg>';
        camBadge.addEventListener('click', e => {
          e.stopPropagation();
          if ($('#up-grp-photo-file')) $('#up-grp-photo-file').click();
        });
        avWrap.appendChild(camBadge);
      }
      avWrap.style.cursor = (profilePhotoSrc || isGrpAdmin) ? 'pointer' : 'default';
      avWrap.onclick = () => {
        if (profilePhotoSrc) {
          openPhotoViewer(profilePhotoSrc);
        } else if (isGrpAdmin && $('#up-grp-photo-file')) {
          $('#up-grp-photo-file').click();
        }
      };
    }

    if ($('#up-view-photo-btn')) {
      $('#up-view-photo-btn').hidden = !profilePhotoSrc;
      $('#up-view-photo-btn').onclick = () => {
        if (profilePhotoSrc) openPhotoViewer(profilePhotoSrc);
      };
    }
    if ($('#up-grp-photo-btn')) {
      $('#up-grp-photo-btn').hidden = !isGrpAdmin;
    }

    if ($('.up-topbar-title')) {
      $('.up-topbar-title').textContent = grp ? 'Group Info' : 'Contact Info';
    }
    if ($('#up-name')) paintName($('#up-name'), uid);
    if ($('#up-un')) {
      if (grp) {
        const validMembers = Object.keys((g && g.members) || {}).filter(m => !isBogusOrIpEntry(m));
        const mCnt = validMembers.length || 1;
        $('#up-un').textContent = `${mCnt} member${mCnt === 1 ? '' : 's'}`;
      } else {
        const cleanUn = stripIpText(u.username || '') || 'member';
        $('#up-un').textContent = '@' + cleanUn;
      }
    }

    const presPill = $('#up-presence-pill');
    const heroBadges = $('#up-hero-badges');
    if (presPill) {
      if (grp) {
        presPill.textContent = '';
        presPill.hidden = true;
        if (heroBadges) heroBadges.hidden = true;
      } else {
        presPill.hidden = false;
        if (heroBadges) heroBadges.hidden = false;
        const on = isOnline(uid);
        const p = S.presence.get(uid) || S.presencePub.get(uid);
        presPill.textContent = on ? '● Online' : (p && p.lastSeen ? 'Last seen ' + seenText(p.lastSeen) : 'Offline');
        presPill.className = 'up-status-pill' + (on ? ' online' : '');
      }
    }

    const tilesBox = $('#up-tiles-row');
    if (tilesBox) {
      tilesBox.classList.toggle('single-tile', grp);
    }
    if ($('#up-call-audio')) $('#up-call-audio').hidden = grp;
    if ($('#up-call-video')) $('#up-call-video').hidden = grp;

    // Group Admin Edit Card (Edit Group Name + Change Group Photo)
    const grpAdminCard = $('#up-grp-admin-sec');
    if (grpAdminCard) {
      grpAdminCard.hidden = !isGrpAdmin;
      if (isGrpAdmin && $('#up-grp-name-inp') && document.activeElement !== $('#up-grp-name-inp')) {
        $('#up-grp-name-inp').value = (g && g.name) || '';
      }
    }

    const ix = S.index.get(uid) || {};
    if ($('#up-opt-pin-cb')) $('#up-opt-pin-cb').checked = !!ix.pinned;
    if ($('#up-opt-mute-cb')) $('#up-opt-mute-cb').checked = !!ix.muted;
    if ($('#up-opt-rm-friend-row')) $('#up-opt-rm-friend-row').hidden = grp || !S.contacts.has(uid);
    if ($('#up-opt-block-row')) $('#up-opt-block-row').hidden = grp;
    if ($('#up-opt-block-lbl')) $('#up-opt-block-lbl').textContent = S.blocked.has(uid) ? 'Unblock Contact' : 'Block Contact';
    if ($('#up-opt-del-lbl')) {
      $('#up-opt-del-lbl').textContent = grp ? (isGrpAdmin ? 'Delete Group' : 'Leave & Delete Group') : 'Delete Conversation';
    }
    syncWallpaperSwatchesUI(uid);

    // Group Members Section with Admin "+" Button to Add Friends
    const grpSec = $('#up-group-members-sec');
    const grpList = $('#up-group-members-list');
    const addMemBtn = $('#up-grp-add-member-btn');
    if (addMemBtn) addMemBtn.hidden = !isGrpAdmin;

    if (grpSec && grpList) {
      if (grp && g && g.members) {
        grpSec.hidden = false;
        grpList.textContent = '';
        Object.entries(g.members).forEach(([mUid, role]) => {
          if (isBogusOrIpEntry(mUid)) return;
          watchUser(mUid);
          const row = document.createElement('div');
          row.className = 'up-grp-member-row';
          row.appendChild(avw(mUid, 40));
          const b = document.createElement('div');
          b.className = 'rbody';
          const nm = document.createElement('div');
          nm.className = 'rname';
          nm.style.fontSize = '14.5px';
          paintName(nm, mUid);
          const mUser = S.users.get(mUid) || {};
          const sub = document.createElement('div');
          sub.className = 'rprev';
          sub.style.fontSize = '12px';
          sub.textContent = '@' + (mUser.username || 'member');
          b.append(nm, sub);
          const rolePill = document.createElement('span');
          const isOwnerOrAdmin = role === 'admin' || mUid === g.owner;
          rolePill.className = 'up-role-badge' + (isOwnerOrAdmin ? ' admin' : '');
          rolePill.textContent = isOwnerOrAdmin ? 'Admin' : 'Member';
          row.append(b, rolePill);

          if (isGrpAdmin && mUid !== S.me.uid) {
            const kickBtn = document.createElement('button');
            kickBtn.type = 'button';
            kickBtn.className = 'pbtn warn-pill';
            kickBtn.style.height = '26px';
            kickBtn.style.padding = '0 10px';
            kickBtn.style.fontSize = '11.5px';
            kickBtn.textContent = 'Remove';
            kickBtn.addEventListener('click', async e => {
              e.stopPropagation();
              await db.ref('groups/' + uid + '/members/' + mUid).remove().catch(onDenied);
              await db.ref('userChats/' + mUid + '/' + uid).remove().catch(() => {});
              toast('Removed ' + nameOf(mUid) + ' from group');
            });
            row.appendChild(kickBtn);
          }

          if (mUid !== S.me.uid) {
            row.addEventListener('click', () => openNfcUserProfileCard(mUid));
          }
          grpList.appendChild(row);
        });
      } else {
        grpSec.hidden = true;
      }
    }

    const mediaGrid = $('#up-shared-media-grid');
    const mediaSec = $('#up-shared-media-sec');
    if (mediaGrid && mediaSec) {
      mediaGrid.textContent = '';
      const photos = [];
      const cid = grp ? uid : chatId(S.me.uid, uid);
      const msgsSource = (S.cur && S.cur.uid === uid) ? S.cur.msgs : getCachedMessagesMap(cid);
      const clrAt = S.clearedChats.get(uid) || 0;
      msgsSource.forEach(m => {
        const mTs = Number(m.timestamp || m.ts || 0);
        if (clrAt && mTs <= clrAt + 1200) return;
        if (m && m.th && safeImgSrc(m.th)) photos.push(safeImgSrc(m.th));
      });
      mediaSec.hidden = photos.length === 0;
      photos.slice(-6).reverse().forEach(src => {
        const im = new Image();
        im.src = src;
        im.className = 'up-shared-thumb';
        im.addEventListener('click', () => openPhotoViewer(src));
        mediaGrid.appendChild(im);
      });
    }
  }
  function closeUserProfileScreen() {
    activeProfileUid = null;
    if ($('#v-user-profile')) $('#v-user-profile').hidden = true;
  }
  if ($('#up-back')) $('#up-back').addEventListener('click', closeUserProfileScreen);
  if ($('#up-done-btn')) $('#up-done-btn').addEventListener('click', closeUserProfileScreen);

  if ($('#up-grp-photo-btn')) {
    $('#up-grp-photo-btn').addEventListener('click', () => {
      if ($('#up-grp-photo-file')) $('#up-grp-photo-file').click();
    });
  }
  if ($('#up-grp-photo-file')) {
    $('#up-grp-photo-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      const gid = activeProfileUid;
      if (!f || !gid || !isGroup(gid)) return;
      try {
        const dataUrl = await toAvatar(f, 512);
        await db.ref('groups/' + gid + '/photo').set(dataUrl);
        const g = S.groups.get(gid) || { id: gid };
        g.photo = dataUrl;
        S.groups.set(gid, g);
        openUserProfile(gid);
        paintChatHeader();
        scheduleListRender();
        toast('Group photo updated ✨');
      } catch (err) {
        onDenied(err);
        toast('Could not update group photo.', true);
      }
    });
  }
  if ($('#up-grp-name-save')) {
    $('#up-grp-name-save').addEventListener('click', async () => {
      const gid = activeProfileUid;
      if (!gid || !isGroup(gid) || !$('#up-grp-name-inp')) return;
      const nextName = $('#up-grp-name-inp').value.trim().slice(0, 50);
      if (nextName.length < 2) {
        toast('Group name must be at least 2 characters.', true);
        return;
      }
      await db.ref('groups/' + gid + '/name').set(nextName).catch(onDenied);
      const g = S.groups.get(gid) || { id: gid };
      g.name = nextName;
      S.groups.set(gid, g);
      openUserProfile(gid);
      paintChatHeader();
      scheduleListRender();
      toast('Group name saved ✓');
    });
  }

  function renderAddFriendsToGroupModal() {
    const gid = activeProfileUid;
    const box = $('#gam-list');
    if (!box || !gid || !isGroup(gid)) return;
    const g = S.groups.get(gid) || {};
    const members = g.members || {};
    const q = ($('#gam-search') ? $('#gam-search').value.trim().toLowerCase() : '');
    box.textContent = '';

    const friends = [...S.contacts.keys()].filter(fUid => {
      if (!fUid || isBogusOrIpEntry(fUid)) return false;
      if (!q) return true;
      const nm = nameOf(fUid).toLowerCase();
      const u = S.users.get(fUid) || {};
      return nm.includes(q) || String(u.username || '').toLowerCase().includes(q);
    });

    if (!friends.length) {
      box.innerHTML = '<div class="empty"><strong>No matching friends</strong>Add friends in People first to invite them.</div>';
      return;
    }

    friends.forEach(fUid => {
      const alreadyIn = !!members[fUid];
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.appendChild(avw(fUid, 44));
      const body = document.createElement('div');
      body.className = 'rbody';
      const nm = document.createElement('div');
      nm.className = 'rname';
      paintName(nm, fUid);
      const u = S.users.get(fUid) || {};
      const sub = document.createElement('div');
      sub.className = 'rprev';
      sub.textContent = '@' + (u.username || 'member');
      body.append(nm, sub);

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = alreadyIn ? 'pbtn line' : 'pbtn';
      addBtn.innerHTML = alreadyIn ? 'Added ✓' : '+ Add';
      addBtn.disabled = alreadyIn;
      addBtn.addEventListener('click', async e => {
        e.stopPropagation();
        triggerSingleTouchHaptic(10);
        await db.ref('groups/' + gid + '/members/' + fUid).set('member').catch(onDenied);
        await db.ref('userChats/' + fUid + '/' + gid).update({
          last: '',
          ts: TS,
          from: S.me.uid,
          unread: 1
        }).catch(() => {});
        if (!g.members) g.members = {};
        g.members[fUid] = 'member';
        S.groups.set(gid, g);
        renderAddFriendsToGroupModal();
        openUserProfile(gid);
        toast('Added ' + nameOf(fUid) + ' to group ✓');
      });

      row.append(body, addBtn);
      box.appendChild(row);
    });
  }

  if ($('#up-grp-add-member-btn')) {
    $('#up-grp-add-member-btn').addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      if ($('#gam-search')) $('#gam-search').value = '';
      renderAddFriendsToGroupModal();
      const dlg = $('#dlg-grp-add-member');
      if (dlg && !dlg.open) dlg.showModal();
    });
  }
  if ($('#gam-x')) $('#gam-x').addEventListener('click', () => $('#dlg-grp-add-member').close());
  if ($('#gam-search')) $('#gam-search').addEventListener('input', renderAddFriendsToGroupModal);

  if ($('#up-call-audio')) $('#up-call-audio').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) window.__cognitoStartCall(u, 'audio'); });
  if ($('#up-call-video')) $('#up-call-video').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) window.__cognitoStartCall(u, 'video'); });
  if ($('#up-tile-search')) {
    $('#up-tile-search').addEventListener('click', () => {
      const u = activeProfileUid;
      closeUserProfileScreen();
      if (u && (!S.cur || S.cur.uid !== u)) nav('#/u/' + encodeURIComponent(u));
      if ($('#inchat-search-bar')) {
        $('#inchat-search-bar').hidden = false;
        if ($('#inchat-q')) $('#inchat-q').focus();
      }
    });
  }

  $$('#up-bg-grid .up-bg-swatch').forEach(btn => {
    btn.addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      const bgId = btn.dataset.bg || 'aurora';
      if (bgId === 'custom') {
        if ($('#up-bg-file')) $('#up-bg-file').click();
        return;
      }
      setChatWallpaperForPeer(activeProfileUid || (S.cur && S.cur.uid), bgId);
      toast('Chat wallpaper updated ✨');
    });
  });

  if ($('#up-bg-file')) {
    $('#up-bg-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        const dataUrl = await toAvatar(f, 1280);
        setChatWallpaperForPeer(activeProfileUid || (S.cur && S.cur.uid), dataUrl);
        toast('Custom chat wallpaper applied ✨');
      } catch {
        toast('Couldn’t load image.', true);
      }
    });
  }

  if ($('#up-opt-pin-cb')) {
    $('#up-opt-pin-cb').addEventListener('change', async e => {
      if (!activeProfileUid || !S.me) return;
      await db.ref('userChats/' + S.me.uid + '/' + activeProfileUid + '/pinned').set(!!e.target.checked).catch(onDenied);
    });
  }
  if ($('#up-opt-mute-cb')) {
    $('#up-opt-mute-cb').addEventListener('change', async e => {
      if (!activeProfileUid || !S.me) return;
      await db.ref('userChats/' + S.me.uid + '/' + activeProfileUid + '/muted').set(!!e.target.checked).catch(onDenied);
    });
  }
  if ($('#up-opt-clear-row')) {
    $('#up-opt-clear-row').addEventListener('click', async () => {
      const u = activeProfileUid;
      if (!u) return;
      await clearChatMessagesOnly(u);
      closeUserProfileScreen();
    });
  }
  if ($('#up-opt-rm-friend-row')) {
    $('#up-opt-rm-friend-row').addEventListener('click', async () => {
      const u = activeProfileUid;
      if (!u) return;
      await removeFriend(u);
      closeUserProfileScreen();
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
    paintProfile();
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

  /* ═══ 12. Clean Minimal Monochrome Settings Page (#v-profile — Top-Right Theme Button & No Rainbow Icons!) ═══ */
  function paintProfile() {
    if (!S.me) return;
    const rec = S.users.get(S.me.uid) || {};
    const avSlot = $('#pf-av');
    if (avSlot) {
      const old = avSlot.querySelector('.avw');
      if (old) old.remove();
      avSlot.prepend(avw(S.me.uid, 108));
    }
    if ($('#pf-title')) paintName($('#pf-title'), S.me.uid);
    if ($('#pf-hero-un')) $('#pf-hero-un').textContent = (rec.username ? ('@' + stripIpText(rec.username)) : '@member');
    const hasMyPhoto = S.photos.has(S.me.uid) && !!safeImgSrc(S.photos.get(S.me.uid));
    if ($('#pf-view')) $('#pf-view').hidden = !hasMyPhoto;
    if ($('#pf-remove')) $('#pf-remove').hidden = !hasMyPhoto;
    if ($('#pf-name') && document.activeElement !== $('#pf-name')) $('#pf-name').value = S.me.name || '';
    if ($('#pf-un')) $('#pf-un').textContent = rec.username ? ('@' + rec.username) : 'Not set';
    if ($('#pf-email')) $('#pf-email').textContent = S.me.email || '';
    if ($('#pf-blocked-n')) $('#pf-blocked-n').textContent = S.blocked.size ? (S.blocked.size + ' blocked') : 'None ›';
    if ($('#pf-sound')) $('#pf-sound').checked = !!prefs.sound;

    if ($('#pf-admin-hdr')) $('#pf-admin-hdr').hidden = !S.isAdmin;
    if ($('#pf-admin')) $('#pf-admin').hidden = !S.isAdmin;

    const upSub = $('#pf-update-sub');
    const upBtn = $('#pf-update-pill');
    if (upSub) {
      const u = S.appUpdate;
      const hasNew = !!(u && u.versionCode && u.versionCode > APP_VERSION_CODE && u.apkUrl);
      upSub.textContent = hasNew ? ('Update v' + u.versionName + ' available') : ('v' + APP_VERSION_NAME + ' · Up to date');
      if (upBtn) upBtn.textContent = hasNew ? 'Update' : 'Check';
    }
    if ($('#pf-bottom-version')) {
      $('#pf-bottom-version').textContent = `Orbia v${APP_VERSION_NAME} (Build ${APP_VERSION_CODE})`;
    }
    updateTopRightThemeButtonUI();
  }

  if ($('#pf-av')) {
    $('#pf-av').addEventListener('click', () => {
      const myPh = S.me && safeImgSrc(S.photos.get(S.me.uid));
      if (myPh) openPhotoViewer(myPh);
      else if ($('#pf-file')) $('#pf-file').click();
    });
  }
  if ($('#pf-view')) {
    $('#pf-view').addEventListener('click', () => {
      const myPh = S.me && safeImgSrc(S.photos.get(S.me.uid));
      if (myPh) openPhotoViewer(myPh);
    });
  }
  if ($('#pf-change')) $('#pf-change').addEventListener('click', () => $('#pf-file').click());
  if ($('#pf-file')) {
    $('#pf-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f || !S.me) return;
      try {
        const dataUrl = await toAvatar(f, 320);
        await db.ref().update({
          ['photos/' + S.me.uid]: dataUrl,
          ['users/' + S.me.uid + '/pv']: TS
        });
        S.photos.set(S.me.uid, dataUrl);
        refreshAvatarsForUid(S.me.uid);
        paintProfile();
        toast('Profile photo updated ✨');
      } catch (err) {
        onDenied(err);
        toast('Couldn’t update photo.', true);
      }
    });
  }

  if ($('#pf-remove')) {
    $('#pf-remove').addEventListener('click', async () => {
      if (!S.me || !S.photos.has(S.me.uid)) return;
      if (!(await ask('Remove profile photo?', 'Your profile will return to the grey circle with your initial letter.', 'Remove'))) return;
      try {
        await db.ref().update({
          ['photos/' + S.me.uid]: null,
          ['users/' + S.me.uid + '/pv']: null
        });
        S.photos.delete(S.me.uid);
        refreshAvatarsForUid(S.me.uid);
        paintProfile();
        toast('Profile photo removed');
      } catch (err) {
        onDenied(err);
        toast('Couldn’t remove photo.', true);
      }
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

  if ($('#pf-un-btn')) {
    $('#pf-un-btn').addEventListener('click', () => {
      if (!S.me) return;
      const rec = S.users.get(S.me.uid) || {};
      if ($('#un-in')) $('#un-in').value = rec.username || '';
      setMsg('#un-msg', '');
      if ($('#dlg-un')) $('#dlg-un').showModal();
    });
  }
  if ($('#un-no')) $('#un-no').addEventListener('click', () => $('#dlg-un').close());
  if ($('#un-ok')) {
    $('#un-ok').addEventListener('click', async () => {
      if (!S.me) return;
      const nextUn = ($('#un-in') ? $('#un-in').value.trim().toLowerCase() : '');
      const rec = S.users.get(S.me.uid) || {};
      if (!UN_RE.test(nextUn)) return setMsg('#un-msg', 'Use 3–20 letters, numbers, dot or underscore.', 'bad');
      const st = await checkName(nextUn, rec.username || null);
      if (st === 'taken') return setMsg('#un-msg', 'That username is already taken.', 'bad');
      await setUsername(S.me.uid, nextUn, rec.username || null, S.me.name, S.me.email || '').catch(onDenied);
      store.set('cognito.un.' + S.me.uid, nextUn);
      $('#dlg-un').close();
      toast('Username updated to @' + nextUn);
    });
  }

  function renderBlockedUsers() {
    const box = $('#bl-list');
    if (!box) return;
    box.textContent = '';
    if (!S.blocked.size) {
      box.innerHTML = '<div class="empty"><strong>No blocked users</strong></div>';
      return;
    }
    S.blocked.forEach((_, uid) => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.appendChild(avw(uid, 42));
      const nm = document.createElement('span');
      nm.className = 'rname';
      nm.style.flex = '1';
      paintName(nm, uid);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pbtn line';
      btn.textContent = 'Unblock';
      btn.addEventListener('click', async () => {
        await unblockUser(uid);
        renderBlockedUsers();
      });
      row.append(nm, btn);
      box.appendChild(row);
    });
  }
  if ($('#pf-blocked')) $('#pf-blocked').addEventListener('click', () => { renderBlockedUsers(); $('#dlg-blocked').showModal(); });
  if ($('#bl-x')) $('#bl-x').addEventListener('click', () => $('#dlg-blocked').close());

  if ($('#pf-sound')) {
    $('#pf-sound').addEventListener('change', e => {
      prefs.sound = !!e.target.checked;
      savePrefs();
    });
  }
  if ($('#pf-reset')) {
    $('#pf-reset').addEventListener('click', async () => {
      if (!S.me || !S.me.email) return;
      await auth.sendPasswordResetEmail(S.me.email).catch(onDenied);
      toast('Password reset email sent to ' + S.me.email);
    });
  }
  if ($('#pf-out')) {
    $('#pf-out').addEventListener('click', () => {
      history.replaceState(null, '', '#/');
      signOut();
    });
  }

  /* ═══ Admin Control Page (#dlg-bg Manage Users & Badges) ═══ */
  let adminWatchedAll = false;
  let selectedAdminUid = null;

  function watchAllUsersForAdmin() {
    if (adminWatchedAll) return;
    adminWatchedAll = true;
    const allRef = db.ref('users');
    listen(allRef, 'child_added', s => {
      const v = s.val();
      if (v) S.users.set(s.key, { uid: s.key, ...v });
      if ($('#dlg-bg') && $('#dlg-bg').open) renderAdminUsers();
    });
    listen(allRef, 'child_changed', s => {
      const v = s.val();
      if (v) S.users.set(s.key, { uid: s.key, ...v });
      if ($('#dlg-bg') && $('#dlg-bg').open) renderAdminUsers();
    });
  }

  function showAdminList() {
    selectedAdminUid = null;
    if ($('#bg-list')) $('#bg-list').hidden = false;
    if ($('#bg-wrap')) $('#bg-wrap').hidden = false;
    if ($('#bg-card')) $('#bg-card').hidden = true;
    if ($('#bg-back')) $('#bg-back').hidden = true;
    if ($('#bg-title')) $('#bg-title').textContent = 'Manage Users & Badges';
  }

  function renderAdminUsers() {
    if (selectedAdminUid) {
      renderAdminUserCard(selectedAdminUid);
      return;
    }
    const list = $('#bg-list');
    if (!list) return;
    const q = ($('#bg-q') ? $('#bg-q').value.trim().replace(/^@/, '').toLowerCase() : '');
    list.textContent = '';
    const all = [...S.users.values()].filter(u => {
      if (!u || !u.uid) return false;
      if (!q) return true;
      return String(u.name || '').toLowerCase().includes(q) || String(u.username || '').toLowerCase().includes(q);
    });
    if (!all.length) {
      list.innerHTML = '<div class="empty"><strong>No matching users</strong></div>';
      return;
    }
    all.forEach(u => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.appendChild(avw(u.uid, 44));
      const body = document.createElement('div');
      body.className = 'rbody';
      const nm = document.createElement('div');
      nm.className = 'rname';
      paintName(nm, u.uid);
      const sub = document.createElement('div');
      sub.className = 'rprev';
      sub.textContent = '@' + (u.username || 'member') + (S.disabled.has(u.uid) ? ' · DISABLED' : '');
      body.append(nm, sub);
      row.appendChild(body);
      row.addEventListener('click', () => {
        selectedAdminUid = u.uid;
        renderAdminUserCard(u.uid);
      });
      list.appendChild(row);
    });
  }

  function renderAdminUserCard(uid) {
    const card = $('#bg-card');
    if (!card) return;
    if ($('#bg-list')) $('#bg-list').hidden = true;
    if ($('#bg-wrap')) $('#bg-wrap').hidden = true;
    card.hidden = false;
    if ($('#bg-back')) $('#bg-back').hidden = false;
    if ($('#bg-title')) $('#bg-title').textContent = 'Manage User';

    const u = S.users.get(uid) || { uid };
    const isVer = !!(u.verified || u.badge);
    const isDis = S.disabled.has(uid);

    card.innerHTML = '';
    const hero = document.createElement('div');
    hero.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 0';
    hero.appendChild(avw(uid, 76));
    const nm = document.createElement('div');
    nm.className = 'pf-name-big';
    paintName(nm, uid);
    const un = document.createElement('div');
    un.className = 'pf-hero-un';
    un.textContent = '@' + (u.username || 'member');
    hero.append(nm, un);
    card.appendChild(hero);

    const acts = document.createElement('div');
    acts.style.cssText = 'display:flex;flex-direction:column;gap:10px;padding:8px 0';

    const verBtn = document.createElement('button');
    verBtn.type = 'button';
    verBtn.className = 'btn ' + (isVer ? '' : 'primary');
    verBtn.textContent = isVer ? 'Remove Verified Badge ✓' : 'Grant Verified Badge ✓';
    verBtn.addEventListener('click', async () => {
      await db.ref('users/' + uid + '/verified').set(isVer ? null : true).catch(onDenied);
      toast(isVer ? 'Verified badge removed' : 'Verified badge granted ✓');
    });

    const disBtn = document.createElement('button');
    disBtn.type = 'button';
    disBtn.className = 'btn warn';
    disBtn.textContent = isDis ? 'Re-Enable User Account' : 'Disable User Account';
    disBtn.addEventListener('click', async () => {
      await db.ref('disabled/' + uid).set(isDis ? null : true).catch(onDenied);
      toast(isDis ? 'Account re-enabled' : 'Account disabled');
      renderAdminUserCard(uid);
    });

    acts.append(verBtn, disBtn);
    card.appendChild(acts);
  }

  if ($('#pf-bg')) {
    $('#pf-bg').addEventListener('click', () => {
      watchAllUsersForAdmin();
      if ($('#bg-q')) $('#bg-q').value = '';
      showAdminList();
      renderAdminUsers();
      if ($('#dlg-bg')) $('#dlg-bg').showModal();
    });
  }
  if ($('#bg-x')) $('#bg-x').addEventListener('click', () => $('#dlg-bg').close());
  if ($('#bg-back')) $('#bg-back').addEventListener('click', () => { showAdminList(); renderAdminUsers(); });
  if ($('#bg-q')) $('#bg-q').addEventListener('input', renderAdminUsers);

  if ($('#pf-admin-update')) {
    $('#pf-admin-update').addEventListener('click', () => {
      const cur = S.appUpdate || {};
      if ($('#adu-code')) $('#adu-code').value = cur.versionCode ? String(cur.versionCode + 1) : String(APP_VERSION_CODE + 1);
      if ($('#adu-name')) $('#adu-name').value = cur.versionName || APP_VERSION_NAME;
      if ($('#adu-url')) $('#adu-url').value = cur.apkUrl || '';
      if ($('#adu-notes')) $('#adu-notes').value = cur.notes || '';
      if ($('#adu-force')) $('#adu-force').checked = !!cur.force;
      setMsg('#adu-err', '');
      if ($('#dlg-admin-update')) $('#dlg-admin-update').showModal();
    });
  }
  if ($('#adu-x')) $('#adu-x').addEventListener('click', () => $('#dlg-admin-update').close());
  if ($('#adu-no')) $('#adu-no').addEventListener('click', () => $('#dlg-admin-update').close());
  if ($('#adu-clear')) {
    $('#adu-clear').addEventListener('click', async () => {
      await db.ref('appUpdate').remove().catch(onDenied);
      $('#dlg-admin-update').close();
      toast('Active app update cleared');
    });
  }
  if ($('#adu-go')) {
    $('#adu-go').addEventListener('click', async () => {
      const versionCode = parseInt($('#adu-code').value.trim(), 10);
      const versionName = $('#adu-name').value.trim();
      const apkUrl = $('#adu-url').value.trim();
      const notes = $('#adu-notes').value.trim().slice(0, 500);
      const force = !!$('#adu-force').checked;
      if (!versionCode || !versionName || !apkUrl.startsWith('https://')) {
        return setMsg('#adu-err', 'Enter a valid build number, version name, and HTTPS APK URL.', 'bad');
      }
      await db.ref('appUpdate').set({ versionCode, versionName, apkUrl, notes, force, ts: TS }).catch(onDenied);
      $('#dlg-admin-update').close();
      toast('Published v' + versionName + ' OTA update 🚀');
    });
  }
  if ($('#pf-check-update')) {
    $('#pf-check-update').addEventListener('click', async () => {
      const snap = await db.ref('appUpdate').once('value').catch(() => null);
      const u = snap && snap.val();
      S.appUpdate = u || null;
      paintProfile();
      if (u && u.versionCode > APP_VERSION_CODE && u.apkUrl) {
        if (await ask('Update v' + u.versionName + ' Available 🚀', u.notes || 'Install the latest version of Orbia now.', 'Download')) {
          window.open(u.apkUrl, '_blank', 'noopener,noreferrer');
        }
      } else {
        toast('You’re running the latest version (' + APP_VERSION_NAME + ') ✓');
      }
    });
  }

  /* ═══ Instant Boot from Cached Auth + Realtime Firebase Auth Listener ═══ */
  let bootResolved = false;
  try {
    const cachedUserRaw = store.get('cognito.lastUser');
    if (cachedUserRaw) {
      const cu = JSON.parse(cachedUserRaw);
      if (cu && cu.uid) {
        if ($('#boot')) $('#boot').hidden = true;
        startSession(cu);
      }
    }
  } catch {}

  const bootFallbackTimer = setTimeout(() => {
    if (!bootResolved) {
      bootResolved = true;
      if ($('#boot')) $('#boot').hidden = true;
      if (!registering && !S.me) routeAuth(auth.currentUser);
    }
  }, 850);

  auth.onAuthStateChanged(user => {
    bootResolved = true;
    clearTimeout(bootFallbackTimer);
    if ($('#boot')) $('#boot').hidden = true;
    if (registering) return;
    routeAuth(user);
  });
}
// === END CONTROLLER ===

export default function App() {
  useEffect(() => {
    ensureFirebaseLoaded()
      .then(() => {
        bootOrbiaEngine();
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
          <symbol id="i-edit" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></symbol>
          <symbol id="i-reply" viewBox="0 0 24 24"><path d="M9 17l-5-5 5-5"/><path d="M4 12h11a5 5 0 0 1 5 5v2"/></symbol>
          <symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></symbol>
          <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></symbol>
          <symbol id="i-smile" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></symbol>
          <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"/></symbol>
          <symbol id="i-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></symbol>
          <symbol id="i-mic" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="19" x2="12" y2="22"/></symbol>
          <symbol id="i-speaker" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></symbol>
          <symbol id="i-flip" viewBox="0 0 24 24"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></symbol>
          <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></symbol>
          <symbol id="i-eye-off" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.5 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="m1 1 22 22"/></symbol>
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
          <symbol id="i-nfc" viewBox="0 0 24 24"><path d="M6 8.32a7.43 7.43 0 0 1 0 7.36"/><path d="M9.46 6.21a11.76 11.76 0 0 1 0 11.58"/><path d="M12.91 4.1a15.91 15.91 0 0 1 .01 15.8"/><path d="M16.37 2a20.16 20.16 0 0 1 0 20"/></symbol>
          <symbol id="i-trash" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></symbol>
          <symbol id="i-ban" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></symbol>
          <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></symbol>
          <symbol id="i-sparkles" viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"/></symbol>
        </defs>
      </svg>

      <div id="boot">
        <img className="mark" alt="Orbia" src="/logo.png" />
      </div>

      {/* ── AUTH SCREEN ── */}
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

      {/* ── MAIN APPLICATION (4 Pages: 1 Messages | 2 People | 3 Search Div Only | 4 Settings) ── */}
      <div id="app" hidden data-view="list">
        <nav id="nav" aria-label="Main">
          <button className="tab on" id="t-chats" data-t="chats" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-chat"/></svg>
              <b className="tbadge" id="tb-chats" hidden>1</b>
            </span>
            <span className="tab-lbl">Messages</span>
          </button>
          <button className="tab" id="t-people" data-t="people" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-users"/></svg>
              <b className="tbadge" id="tb-people" hidden></b>
            </span>
            <span className="tab-lbl">People</span>
          </button>
          <button className="tab" id="t-search" data-t="search" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-search"/></svg>
            </span>
            <span className="tab-lbl">Search</span>
          </button>
          <button className="tab" id="b-me" data-t="me" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-gear"/></svg>
            </span>
            <span className="tab-lbl">Settings</span>
          </button>
        </nav>

        <aside id="side">
          {/* ── PAGE 1: MESSAGES LIST SCREEN (Pen icon removed as requested) ── */}
          <section id="v-list" className="page">
            <div className="imsg-top-utility">
              <button type="button" className="imsg-edit-link" id="msg-edit-btn">Edit</button>
            </div>

            <header className="imsg-large-title-bar">
              <h1>Messages</h1>
            </header>

            <div id="chat-searchrow" className="imsg-search-bar">
              <svg className="ic search-ic"><use href="#i-search"/></svg>
              <input id="chat-q" type="text" placeholder="Search" autoComplete="off" autoCapitalize="off" spellCheck="false" aria-label="Search" />
              <button type="button" id="chat-q-clear" className="ios26-clear" hidden aria-label="Clear search">✕</button>
            </div>

            <div className="imsg-filter-pills" id="msg-chips-row">
              <button type="button" className="cognito-pill-chip on" id="msg-chip-all" data-mc="all">All</button>
              <button type="button" className="cognito-pill-chip" id="msg-chip-unread" data-mc="unread">Unread</button>
              <button type="button" className="cognito-pill-chip" id="msg-chip-groups" data-mc="groups">Groups</button>
            </div>

            <div id="list" className="scroll"></div>
            <div id="list-empty" className="empty" hidden></div>
          </section>

          {/* ── PAGE 2: PEOPLE TAB (Edit on Left + Create Group on Right) ── */}
          <section id="v-people" className="page" hidden>
            <div className="imsg-top-utility">
              <button type="button" className="imsg-edit-link" id="people-edit-btn">Edit</button>
              <button type="button" className="imsg-edit-link" id="people-grp-btn">Create Group</button>
            </div>
            <header className="imsg-large-title-bar">
              <h1>People</h1>
            </header>
            <div className="scroll" style={{ padding: '4px 16px 100px' }}>
              <div id="req-block" hidden>
                <div className="sec">Add Requests <span id="rq-n"></span></div>
                <div id="req-list"></div>
              </div>
              <div className="sec">Following &amp; Friends <span id="fr-n"></span></div>
              <div id="fr-list"></div>
              <div id="fr-empty" className="empty" hidden>
                <strong>No people added yet</strong>Open the Search tab to find people, groups, or scan nearby with NFC.
              </div>
            </div>
          </section>

          {/* ── PAGE 3: SEARCH PEOPLE & GROUPS DIV WITH RIGHT-SIDE NFC SCAN BUTTON (#v-search) ── */}
          <section id="v-search" className="page" hidden>
            <div className="search-only-page-wrap" id="search-only-wrap">
              <div className="imsg-search-bar search-only-bar">
                <svg className="ic search-ic"><use href="#i-search"/></svg>
                <input id="search-only-inp" type="text" placeholder="Search people" autoComplete="off" autoCapitalize="off" spellCheck="false" />
                <button type="button" id="search-only-clear" className="ios26-clear" hidden aria-label="Clear search">✕</button>
                <button type="button" className="search-nfc-scan-btn" id="search-nfc-scan-btn" title="Scan nearby via NFC">
                  <svg className="ic"><use href="#i-nfc"/></svg>
                  <span>Scan</span>
                </button>
              </div>
              <div id="search-only-results" className="scroll"></div>
            </div>
          </section>

          {/* ── PAGE 4: REDESIGNED APPLE iOS-STYLE SETTINGS PAGE (#v-profile) ── */}
          <section id="v-profile" className="page" hidden>
            <div className="imsg-top-utility" style={{ paddingTop: '14px' }}>
              <span style={{ fontSize: '13px', color: 'var(--muted)', fontWeight: '600' }}>Account &amp; App</span>
              <button type="button" className="pf-top-theme-pill" id="pf-top-theme-btn">
                <svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-moon"/></svg>
                <span>Dark</span>
              </button>
            </div>
            <header className="imsg-large-title-bar">
              <h1>Settings</h1>
            </header>

            <div className="pad scroll" style={{ paddingBottom: '112px' }}>
              <div className="pf-centered-hero">
                <button className="avbtn" id="pf-av" type="button" aria-label="Profile photo">
                  <span className="cam"><svg className="ic"><use href="#i-cam"/></svg></span>
                </button>
                <input type="file" id="pf-file" accept="image/*" hidden />
                <div className="pf-name-big" id="pf-title"></div>
                <div className="pf-hero-un" id="pf-hero-un"></div>
                <div className="pf-hero-pills">
                  <button type="button" className="pf-action-pill" id="pf-view" hidden>View Photo</button>
                  <button type="button" className="pf-action-pill primary" id="pf-change">Edit Photo</button>
                  <button type="button" className="pf-action-pill danger" id="pf-remove" hidden>Remove</button>
                </div>
              </div>

              <div className="pf-sec-title">ACCOUNT</div>
              <div className="group pf-mono-group">
                <label className="field pf-icon-row">
                  <span className="up-row-ic pin"><svg className="ic"><use href="#i-user"/></svg></span>
                  <span className="pf-mono-lbl">Name</span>
                  <input id="pf-name" maxLength="40" placeholder="Your name" />
                  <button className="pbtn" id="pf-save" type="button" hidden>Save</button>
                </label>
                <div className="field pf-icon-row">
                  <span className="up-row-ic clear"><svg className="ic"><use href="#i-at"/></svg></span>
                  <span className="pf-mono-lbl">Username</span>
                  <div className="val" id="pf-un"></div>
                  <button className="pbtn line" id="pf-un-btn" type="button">Edit</button>
                </div>
                <div className="field pf-icon-row">
                  <span className="up-row-ic mute"><svg className="ic"><use href="#i-mail"/></svg></span>
                  <span className="pf-mono-lbl">Email</span>
                  <div className="val" id="pf-email"></div>
                </div>
              </div>

              <div className="pf-sec-title">PREFERENCES &amp; PRIVACY</div>
              <div className="group pf-mono-group">
                <label className="toggle pf-icon-row">
                  <span className="up-row-ic pin"><svg className="ic"><use href="#i-bell"/></svg></span>
                  <span className="up-opt-body">
                    <span className="up-opt-title">Sounds &amp; Notifications</span>
                    <small className="up-opt-sub">Message ring, call alerts &amp; heart haptics</small>
                  </span>
                  <input type="checkbox" id="pf-sound" defaultChecked /><i></i>
                </label>
                <button className="row-btn pf-icon-row" id="pf-blocked" type="button">
                  <span className="up-row-ic danger"><svg className="ic"><use href="#i-ban"/></svg></span>
                  <span className="pf-mono-lbl" style={{ flex: 1 }}>Blocked Contacts</span>
                  <small id="pf-blocked-n" style={{ color: 'var(--muted)' }}>None ›</small>
                </button>
                <div className="field pf-icon-row" id="pf-check-update" style={{ cursor: 'pointer' }}>
                  <span className="up-row-ic clear"><svg className="ic"><use href="#i-sparkles"/></svg></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="pf-mono-lbl">App Updates</div>
                    <small id="pf-update-sub" style={{ color: 'var(--muted)', fontSize: '12px' }}>v4.1.0 · Up to date</small>
                  </div>
                  <button className="pbtn line" id="pf-update-pill" type="button">Check</button>
                </div>
              </div>

              <div className="pf-sec-title" id="pf-admin-hdr" hidden>ADMINISTRATION</div>
              <div className="group pf-mono-group" id="pf-admin" hidden>
                <button className="row-btn pf-icon-row" id="pf-bg" type="button">
                  <span className="up-row-ic pin"><svg className="ic"><use href="#i-shield"/></svg></span>
                  <span className="pf-mono-lbl" style={{ flex: 1 }}>Manage Users &amp; Verified Badges</span>
                  <small style={{ color: 'var(--muted)' }}>Open ›</small>
                </button>
                <button className="row-btn pf-icon-row" id="pf-admin-update" type="button">
                  <span className="up-row-ic clear"><svg className="ic"><use href="#i-up"/></svg></span>
                  <span className="pf-mono-lbl" style={{ flex: 1 }}>Push App Update (APK)</span>
                  <small style={{ color: 'var(--muted)' }}>OTA ›</small>
                </button>
              </div>

              <div className="pf-sec-title">SESSION</div>
              <div className="group pf-mono-group">
                <button className="row-btn pf-icon-row" id="pf-reset" type="button">
                  <span className="up-row-ic mute"><svg className="ic"><use href="#i-lock"/></svg></span>
                  <span className="pf-mono-lbl" style={{ flex: 1 }}>Reset Password via Email</span>
                  <svg className="ic up-row-chev"><use href="#i-chevron"/></svg>
                </button>
                <button className="row-btn danger pf-icon-row" id="pf-out" type="button">
                  <span className="up-row-ic danger"><svg className="ic"><use href="#i-x"/></svg></span>
                  <span style={{ fontWeight: '600', flex: 1 }}>Sign Out</span>
                </button>
              </div>

              <div className="settings-version-footer" id="pf-bottom-version">
                Orbia v4.1.0 (Build 13)
              </div>
            </div>
          </section>
        </aside>

        {/* ── CONVERSATION VIEW (#conv — Hovering Translucent Header + Transparent Bottom Composer + Matched/Liquid-Glass Bubbles!) ── */}
        <section id="chat">
          <div id="chat-empty">
            <img className="mark" alt="Orbia" src="/logo.png" />
            <strong data-app="">Orbia</strong>
            <span>Select a conversation to start messaging.</span>
          </div>

          <div id="conv" hidden>
            <header className="bar chat-bar imsg-chat-header hover-glass-hdr">
              <button className="imsg-back-btn" id="c-back" type="button" aria-label="Back to Messages">
                <svg className="ic"><use href="#i-back"/></svg>
              </button>

              <div className="chat-center-stack hover-profile-pill" id="c-who" style={{ cursor: 'pointer' }}>
                <span id="c-av"></span>
                <div className="who">
                  <div id="c-name"></div>
                  <div id="c-status" hidden></div>
                </div>
              </div>

              <div className="chat-call-actions" id="c-call-actions">
                <button className="imsg-hdr-btn" id="c-call-video" type="button" title="FaceTime Video" aria-label="Video Call">
                  <svg className="ic"><use href="#i-video"/></svg>
                </button>
                <button className="imsg-hdr-btn" id="c-call-audio" type="button" title="Audio Call" aria-label="Audio Call">
                  <svg className="ic"><use href="#i-phone"/></svg>
                </button>
              </div>
            </header>

            <div id="inchat-search-bar" className="inchat-search-bar" hidden>
              <svg className="ic" style={{ width: '16px', height: '16px', color: 'var(--muted)' }}><use href="#i-search"/></svg>
              <input id="inchat-q" type="text" placeholder="Search in conversation…" autoComplete="off" />
              <button type="button" className="link" id="inchat-q-close">Done</button>
            </div>

            <div id="pin-bar" hidden>
              <div className="pin-bar-line"></div>
              <div className="pin-bar-body">
                <div className="pin-bar-lbl"><svg className="ic" style={{ width: '12px', height: '12px' }}><use href="#i-pin"/></svg> Pinned message</div>
                <div className="pin-bar-txt" id="pin-bar-txt"></div>
              </div>
              <button className="icon" id="pin-bar-x" type="button" aria-label="Unpin"><svg className="ic" style={{ width: '16px', height: '16px' }}><use href="#i-x"/></svg></button>
            </div>

            <div id="msgs" className="scroll" data-chat-bg="aurora-dark" data-liquid-glass="0" role="log" aria-live="polite"></div>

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

            <div id="emoji-popover" className="imsg-emoji-popover" hidden></div>

            <footer className="composer imsg-composer hover-transparent-composer" id="composer" hidden>
              <button className="imsg-plus-btn" id="attach" type="button" aria-label="Add photo">
                <svg className="ic"><use href="#i-plus"/></svg>
              </button>
              <input type="file" id="img-file" accept="image/*" hidden />

              <div className="imsg-input-pill">
                <div className="imsg-att-card" id="imsg-att-card" hidden>
                  <div className="imsg-att-thumb-wrap">
                    <img id="imsg-att-img" alt="Attachment preview" />
                    <button type="button" className="imsg-att-remove" id="imsg-att-clear" aria-label="Remove photo">✕</button>
                  </div>
                </div>
                <div className="imsg-input-row">
                  <textarea id="in" rows="1" placeholder="Message" maxLength="4000" aria-label="Message" enterKeyHint="send"></textarea>
                  <button type="button" className="imsg-emoji-btn" id="emoji-btn" title="Emojis" aria-label="Emojis">
                    <svg className="ic"><use href="#i-smile"/></svg>
                  </button>
                </div>
              </div>

              <button className="send imsg-send-btn" id="send" type="button" aria-label="Send" disabled>
                <svg className="ic"><use href="#i-up"/></svg>
              </button>
            </footer>
          </div>
        </section>

        {/* ── APPLE MESSAGES-STYLE CHAT SETTINGS / CONTACT & GROUP INFO PAGE (#v-user-profile) ── */}
        <section id="v-user-profile" hidden aria-label="Chat Settings">
          <div className="up-shell-container">
            <header className="up-topbar">
              <button type="button" className="imsg-back-btn" id="up-back" aria-label="Back"><svg className="ic"><use href="#i-back"/></svg></button>
              <span className="up-topbar-title">Contact Info</span>
              <button type="button" className="up-done-pill" id="up-done-btn">Done</button>
            </header>

            <div className="up-hero hover-hero-card">
              <div className="up-av-wrap" id="up-av-wrap"></div>
              <div className="up-photo-actions">
                <button type="button" className="pf-action-pill" id="up-view-photo-btn" hidden>View Full Photo</button>
                <button type="button" className="pf-action-pill primary" id="up-grp-photo-btn" hidden>Change Group Photo</button>
              </div>
              <input type="file" id="up-grp-photo-file" accept="image/*" hidden />
              <div className="up-name" id="up-name"></div>
              <div className="up-un" id="up-un"></div>
              <div className="up-hero-badges" id="up-hero-badges">
                <span className="up-status-pill" id="up-presence-pill">Online</span>
              </div>
            </div>

            <div className="ios-contact-tiles" id="up-tiles-row">
              <button type="button" className="ios-contact-tile" id="up-call-audio">
                <span className="tile-ic-circle"><svg className="ic"><use href="#i-phone"/></svg></span>
                <span>audio</span>
              </button>
              <button type="button" className="ios-contact-tile" id="up-call-video">
                <span className="tile-ic-circle"><svg className="ic"><use href="#i-video"/></svg></span>
                <span>video</span>
              </button>
              <button type="button" className="ios-contact-tile" id="up-tile-search">
                <span className="tile-ic-circle"><svg className="ic"><use href="#i-search"/></svg></span>
                <span>search</span>
              </button>
            </div>

            <div id="up-grp-admin-sec" hidden>
              <div className="up-sec-hdr-row">
                <span className="up-sec-hdr">GROUP NAME</span>
              </div>
              <div className="up-card cognito-cs-card">
                <div className="up-opt-row" style={{ cursor: 'default' }}>
                  <span className="up-row-ic clear"><svg className="ic"><use href="#i-edit"/></svg></span>
                  <input id="up-grp-name-inp" className="up-clean-inp" maxLength="50" placeholder="Enter group name…" />
                  <button type="button" className="pbtn" id="up-grp-name-save">Save</button>
                </div>
              </div>
            </div>

            <div className="up-sec-hdr-row">
              <span className="up-sec-hdr">CHAT WALLPAPER</span>
            </div>
            <div className="up-card cognito-cs-card up-wallpaper-card">
              <div className="up-bg-grid" id="up-bg-grid">
                <button type="button" className="up-bg-swatch on" data-bg="aurora">
                  <span className="sw-preview sw-aurora-unified">
                    <span className="sw-mini-bub them"></span>
                    <span className="sw-mini-bub me"></span>
                    <span className="sw-check">✓</span>
                  </span>
                  <strong>Aurora</strong>
                  <small>Borealis</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="sunset">
                  <span className="sw-preview sw-sunset-unified">
                    <span className="sw-mini-bub them"></span>
                    <span className="sw-mini-bub me"></span>
                    <span className="sw-check">✓</span>
                  </span>
                  <strong>Sunset</strong>
                  <small>Horizon</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="sakura">
                  <span className="sw-preview sw-sakura-unified">
                    <span className="sw-mini-bub them"></span>
                    <span className="sw-mini-bub me"></span>
                    <span className="sw-check">✓</span>
                  </span>
                  <strong>Sakura</strong>
                  <small>Blossom</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="emerald">
                  <span className="sw-preview sw-emerald-unified">
                    <span className="sw-mini-bub them"></span>
                    <span className="sw-mini-bub me"></span>
                    <span className="sw-check">✓</span>
                  </span>
                  <strong>Emerald</strong>
                  <small>Sanctuary</small>
                </button>
              </div>
              <input type="file" id="up-bg-file" accept="image/*" hidden />
            </div>

            <div id="up-group-members-sec" hidden>
              <div className="up-sec-hdr-row">
                <span className="up-sec-hdr">GROUP MEMBERS</span>
                <button type="button" className="up-grp-plus-btn" id="up-grp-add-member-btn" title="Add Friends to Group">
                  <svg className="ic" style={{ width: '15px', height: '15px' }}><use href="#i-plus"/></svg>
                  <span>Add Friends</span>
                </button>
              </div>
              <div className="up-card cognito-cs-card" id="up-group-members-list"></div>
            </div>

            <div id="up-shared-media-sec" hidden>
              <div className="up-sec-hdr-row">
                <span className="up-sec-hdr">SHARED PHOTOS</span>
              </div>
              <div className="up-card cognito-cs-card" style={{ padding: '12px' }}>
                <div className="up-shared-media-grid" id="up-shared-media-grid"></div>
              </div>
            </div>

            <div className="up-sec-hdr-row">
              <span className="up-sec-hdr">CONVERSATION OPTIONS</span>
            </div>
            <div className="up-card cognito-cs-card">
              <label className="toggle up-opt-row" id="up-opt-pin-row">
                <span className="up-row-ic pin"><svg className="ic"><use href="#i-pin"/></svg></span>
                <span className="up-opt-body">
                  <span className="up-opt-title">Pin Conversation</span>
                </span>
                <input type="checkbox" id="up-opt-pin-cb" /><i></i>
              </label>
              <label className="toggle up-opt-row" id="up-opt-mute-row">
                <span className="up-row-ic mute"><svg className="ic"><use href="#i-bell-off"/></svg></span>
                <span className="up-opt-body">
                  <span className="up-opt-title">Hide Alerts</span>
                </span>
                <input type="checkbox" id="up-opt-mute-cb" /><i></i>
              </label>
              <button type="button" className="up-opt-row" id="up-opt-clear-row">
                <span className="up-row-ic clear"><svg className="ic"><use href="#i-sparkles"/></svg></span>
                <span className="up-opt-body">
                  <span className="up-opt-title" style={{ color: '#0A84FF', fontWeight: '600' }}>Clear Chat History</span>
                </span>
                <svg className="ic up-row-chev"><use href="#i-chevron"/></svg>
              </button>
            </div>

            <div className="up-card cognito-cs-card">
              <button type="button" className="up-opt-row" id="up-opt-rm-friend-row">
                <span className="up-row-ic danger"><svg className="ic"><use href="#i-user"/></svg></span>
                <span className="up-opt-body">
                  <span className="up-opt-title" style={{ color: 'var(--danger)', fontWeight: '600' }}>Remove from People</span>
                </span>
                <svg className="ic up-row-chev"><use href="#i-chevron"/></svg>
              </button>
              <button type="button" className="up-opt-row" id="up-opt-block-row">
                <span className="up-row-ic danger"><svg className="ic"><use href="#i-ban"/></svg></span>
                <span className="up-opt-body">
                  <span className="up-opt-title" id="up-opt-block-lbl" style={{ color: 'var(--danger)', fontWeight: '600' }}>Block Contact</span>
                </span>
                <svg className="ic up-row-chev"><use href="#i-chevron"/></svg>
              </button>
              <button type="button" className="up-opt-row" id="up-opt-del-row">
                <span className="up-row-ic danger"><svg className="ic"><use href="#i-trash"/></svg></span>
                <span className="up-opt-body">
                  <span className="up-opt-title" id="up-opt-del-lbl" style={{ color: 'var(--danger)', fontWeight: '600' }}>Delete Conversation</span>
                </span>
                <svg className="ic up-row-chev"><use href="#i-chevron"/></svg>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* ── FLOATING EMOJI REACTION & EDIT/REPLY/COPY/PIN/UNSEND PICKER (#picker) ── */}
      <div id="picker-backdrop" hidden></div>
      <div id="picker" role="menu" hidden></div>

      {/* ── ANIMATED NFC / AIRDROP RADAR CONNECT MODAL (#dlg-namedrop) ── */}
      <dialog id="dlg-namedrop" aria-label="Nearby NFC Connect">
        <div className="namedrop-box" id="namedrop-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', zIndex: 6 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span className="nfc-live-badge"><svg className="ic" style={{ width: '16px', height: '16px' }}><use href="#i-nfc"/></svg></span>
              <strong style={{ fontSize: '18px', fontWeight: '800', color: '#fff' }}>Nearby NFC Radar</strong>
            </div>
            <button className="icon" id="nd-close" type="button" aria-label="Close" style={{ color: '#fff' }}><svg className="ic"><use href="#i-x"/></svg></button>
          </div>
          <div className="connect-orbit-stage" id="connect-orbit-stage">
            <div className="nfc-radar-sweep"></div>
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
          <p id="nd-status" style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.84)', fontWeight: '600', textAlign: 'center', zIndex: 6, margin: '0' }}>
            Scanning for nearby users with NFC open…
          </p>
          <button type="button" className="btn primary" id="nd-pair-btn" style={{ width: '100%', height: '44px', fontSize: '14px', zIndex: 6, background: 'linear-gradient(135deg, #8B5CF6, #0A84FF)', border: 0 }}>
            Scan Nearby (NFC + Radar)
          </button>
        </div>
      </dialog>

      {/* ── NFC / USER PROFILE PREVIEW CARD MODAL (#dlg-card) ── */}
      <dialog id="dlg-card" aria-label="User Profile">
        <div className="dlg-h">
          <h2>Profile</h2>
          <button className="icon" id="card-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
        </div>
        <div id="pcard" className="dlg-b" style={{ alignItems: 'center', textAlign: 'center' }}></div>
      </dialog>

      {/* ── AUTHENTIC APPLE iOS 26 NEW GROUP SHEET WITH "To:" RECIPIENT BAR (#dlg-grp-create) ── */}
      <dialog id="dlg-grp-create" aria-label="New Group Message">
        <div className="ios-sheet-hdr">
          <button className="link" id="gc-no" type="button">Cancel</button>
          <h2>New Group</h2>
          <button className="link" id="gc-go" type="button" style={{ fontWeight: '700' }}>Create</button>
        </div>

        <div className="ios-to-bar">
          <span className="ios-to-lbl">To:</span>
          <div className="ios-to-chips" id="gc-to-chips"></div>
          <input id="gc-search" type="text" placeholder="Search contacts…" autoComplete="off" />
        </div>

        <div className="dlg-b" style={{ paddingTop: '12px' }}>
          <div className="ios-grp-identity-card">
            <button type="button" className="avbtn" id="gc-av-btn" aria-label="Group photo">
              <span className="avw grey-letter-av" style={{ '--s': '58px' }}>
                <span className="av" id="gc-av-prev">G</span>
              </span>
              <span className="cam"><svg className="ic"><use href="#i-cam"/></svg></span>
            </button>
            <input type="file" id="gc-file" accept="image/*" hidden />
            <div className="ios-grp-id-inputs">
              <input id="gc-name" maxLength="50" placeholder="Group Name (Required)" autoComplete="off" />
              <input id="gc-bio" maxLength="160" placeholder="Group topic or description (Optional)" autoComplete="off" />
            </div>
          </div>

          <div className="sec" style={{ margin: '2px 0 0' }}>SUGGESTED CONTACTS</div>
          <div id="gc-members" className="gc-members-box scroll"></div>
          <p className="status bad" id="gc-err" role="alert"></p>
        </div>
      </dialog>

      {/* ── ADD FRIENDS TO GROUP MODAL (#dlg-grp-add-member) ── */}
      <dialog id="dlg-grp-add-member" aria-label="Add Friends to Group">
        <div className="dlg-h">
          <h2>Add Friends to Group</h2>
          <button className="icon" id="gam-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
        </div>
        <div className="dlg-b">
          <input id="gam-search" type="text" placeholder="Search your friends…" autoComplete="off" />
          <div id="gam-list" className="scroll" style={{ maxHeight: '300px' }}></div>
        </div>
      </dialog>

      {/* ── FULL-PAGE APPLE iOS 26 CALL & FACETIME VIDEO CALL SCREEN (#dlg-call) ── */}
      <dialog id="dlg-call" aria-label="Call">
        <div className="call-stage">
          <div className="call-ambient-bg" id="call-ambient-bg"></div>
          <video id="call-remote-video" autoPlay playsInline hidden></video>
          <audio id="call-remote-audio" autoPlay playsInline hidden></audio>
          <div className="call-local-pip" id="call-local-pip" hidden>
            <video id="call-local-video" autoPlay playsInline muted></video>
          </div>
          <div className="call-top-info">
            <div className="call-e2e-pill" id="call-e2e-pill">📞 Orbia Audio</div>
            <div className="call-peer-name" id="call-peer-name">Member</div>
            <div className="call-state-txt" id="call-state-txt">Calling…</div>
          </div>
          <div className="call-center-avatar" id="call-center-av-wrap">
            <div className="call-pulse-ring"></div>
            <div className="call-pulse-ring delay"></div>
            <div id="call-center-av"></div>
          </div>
          <div className="call-bottom-bar">
            <div className="call-incoming-row" id="call-incoming-bar" hidden>
              <div className="call-inc-action">
                <button type="button" className="call-big-circle decline" id="call-decline-btn" aria-label="Decline">
                  <svg className="ic" style={{ transform: 'rotate(135deg)', width: '28px', height: '28px' }}><use href="#i-phone"/></svg>
                </button>
                <span>Decline</span>
              </div>
              <div className="call-inc-action">
                <button type="button" className="call-big-circle accept" id="call-accept-btn" aria-label="Accept">
                  <svg className="ic" style={{ width: '28px', height: '28px' }}><use href="#i-phone"/></svg>
                </button>
                <span>Accept</span>
              </div>
            </div>
            <div className="call-controls-pill" id="call-active-bar" hidden>
              <button type="button" className="call-ctrl-btn on" id="call-spk-btn">
                <span className="call-ctrl-circle"><svg className="ic"><use href="#i-speaker"/></svg></span>
                <span>Speaker</span>
              </button>
              <button type="button" className="call-ctrl-btn" id="call-cam-btn" hidden>
                <span className="call-ctrl-circle"><svg className="ic"><use href="#i-video"/></svg></span>
                <span>FaceTime</span>
              </button>
              <button type="button" className="call-ctrl-btn" id="call-mic-btn">
                <span className="call-ctrl-circle"><svg className="ic"><use href="#i-mic"/></svg></span>
                <span id="call-mic-lbl">Mute</span>
              </button>
              <button type="button" className="call-ctrl-btn" id="call-flip-btn" hidden>
                <span className="call-ctrl-circle"><svg className="ic"><use href="#i-flip"/></svg></span>
                <span>Flip</span>
              </button>
              <button type="button" className="call-ctrl-btn end" id="call-end-btn">
                <span className="call-ctrl-circle end-red">
                  <svg className="ic" style={{ transform: 'rotate(135deg)' }}><use href="#i-phone"/></svg>
                </span>
                <span>End</span>
              </button>
            </div>
          </div>
        </div>
      </dialog>

      {/* ── ADMIN CONTROL PAGE MODALS (#dlg-bg Manage Users & Badges + #dlg-admin-update Push APK) ── */}
      <dialog id="dlg-bg" aria-label="Manage users">
        <div className="dlg-h">
          <button className="icon" id="bg-back" type="button" aria-label="Back" hidden><svg className="ic"><use href="#i-back"/></svg></button>
          <h2 id="bg-title">Manage Users &amp; Badges</h2>
          <button className="icon" id="bg-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
        </div>
        <div className="dlg-b">
          <div id="bg-wrap">
            <input id="bg-q" type="text" placeholder="Search users by name or @username…" autoComplete="off" />
          </div>
          <div id="bg-list" className="scroll" style={{ maxHeight: '320px' }}></div>
          <div id="bg-card" hidden></div>
        </div>
      </dialog>

      <dialog id="dlg-admin-update" aria-label="Push App Update">
        <div className="dlg-h">
          <h2>Push App Update (APK)</h2>
          <button className="icon" id="adu-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
        </div>
        <div className="dlg-b">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <input id="adu-code" type="number" min="1" placeholder="Build # (e.g. 13)" />
            <input id="adu-name" placeholder="Version (e.g. 4.1.0)" />
          </div>
          <input id="adu-url" type="url" placeholder="Direct HTTPS APK URL" />
          <input id="adu-notes" maxLength="500" placeholder="Release notes (What’s new?)" />
          <label className="toggle" style={{ padding: '4px 0' }}>
            <span>Force mandatory update<small>Require users to update</small></span>
            <input type="checkbox" id="adu-force" /><i></i>
          </label>
          <p className="status bad" id="adu-err"></p>
          <div className="dlg-act" style={{ justifyContent: 'space-between' }}>
            <button className="btn warn" id="adu-clear" type="button">Clear Active</button>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn" id="adu-no" type="button">Cancel</button>
              <button className="btn primary" id="adu-go" type="button">Publish</button>
            </div>
          </div>
        </div>
      </dialog>

      {/* ── USERNAME, BLOCKED USERS, CHAT OPTIONS, PHOTO VIEW & CONFIRM MODALS ── */}
      <dialog id="dlg-un" aria-label="Change username">
        <div className="dlg-h"><h2>Change Username</h2></div>
        <div className="dlg-b">
          <input id="un-in" maxLength="20" placeholder="username" autoComplete="off" />
          <p className="status" id="un-msg"></p>
          <div className="dlg-act">
            <button className="btn" id="un-no" type="button">Cancel</button>
            <button className="btn primary" id="un-ok" type="button">Save</button>
          </div>
        </div>
      </dialog>

      <dialog id="dlg-blocked" aria-label="Blocked users">
        <div className="dlg-h"><h2>Blocked Contacts</h2><button className="icon" id="bl-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div id="bl-list" className="dlg-b scroll" style={{ maxHeight: '300px' }}></div>
      </dialog>

      <dialog id="dlg-row-chat" aria-label="Chat options">
        <div className="dlg-h"><h2 id="rc-title">Chat</h2><button className="icon" id="rc-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b">
          <button className="btn primary" id="rc-pin" type="button">Pin to Top 📌</button>
          <button className="btn" id="rc-profile" type="button">Chat Settings &amp; Wallpaper</button>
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

      <dialog id="dlg-img" aria-label="Photo">
        <div className="dlg-h"><h2>Photo</h2><button className="icon" id="iv-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b"><img id="iv-img" alt="Full" style={{ width: '100%', borderRadius: '14px' }} /></div>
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

      <audio id="msg-ring-audio" preload="auto" src="data:audio/wav;base64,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" hidden></audio>
      <div id="toast" role="status" aria-live="polite"></div>
    </div>
  );
}
