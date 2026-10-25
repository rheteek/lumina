// Cognito Service Worker — Firebase Cloud Messaging (FCM Web Push) + IndexedDB Background Sync
try {
  importScripts(
    'https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js'
  );
  firebase.initializeApp({
    apiKey: "AIzaSyBzUaAuJ0_EG-fcKrCGXHMCFcx7vzUIjmw",
    authDomain: "lumina-chat-21207.firebaseapp.com",
    databaseURL: "https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "lumina-chat-21207",
    storageBucket: "lumina-chat-21207.firebasestorage.app",
    messagingSenderId: "1008255883121",
    appId: "1:1008255883121:web:b92e1601299f0f9319c8d0"
  });
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage(payload => {
    const n = (payload && (payload.notification || payload.data)) || {};
    const title = n.title || 'Cognito';
    const body = n.body || 'New message received';
    const uid = (payload && payload.data && payload.data.uid) || null;
    self.registration.showNotification(title, {
      body,
      icon: '/logo.png?v=2.2',
      badge: '/logo.png?v=2.2',
      vibrate: [200, 100, 200],
      renotify: true,
      tag: uid ? 'cognito-' + uid : 'cognito-fcm',
      data: { uid }
    });
  });
} catch (err) {
  // Fallback to standard Service Worker push & sync below
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

function openSwDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('cognito_sw_bg', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function swGet(key) {
  try {
    const db = await openSwDb();
    return await new Promise(res => {
      const tx = db.transaction('kv', 'readonly');
      const r = tx.objectStore('kv').get(key);
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    });
  } catch { return null; }
}
async function swSet(key, val) {
  try {
    const db = await openSwDb();
    await new Promise(res => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(val, key);
      tx.oncomplete = () => res();
      tx.onerror = () => res();
    });
  } catch {}
}

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'COGNITO_BG_SESSION') {
    e.waitUntil(swSet('session', d));
  } else if (d.type === 'COGNITO_BG_LOGOUT') {
    e.waitUntil(swSet('session', null));
  }
});

async function checkFirebaseUnreadInBackground() {
  const sess = await swGet('session');
  if (!sess || !sess.uid || !sess.dbUrl || !sess.notif) return;
  let token = sess.idToken;
  let res = await fetch(sess.dbUrl + '/userChats/' + sess.uid + '.json?auth=' + encodeURIComponent(token));
  if (res.status === 401 && sess.refreshToken && sess.apiKey) {
    const tr = await fetch('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(sess.apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(sess.refreshToken)
    });
    if (tr.ok) {
      const tj = await tr.json();
      if (tj.id_token) {
        token = tj.id_token;
        sess.idToken = token;
        await swSet('session', sess);
        res = await fetch(sess.dbUrl + '/userChats/' + sess.uid + '.json?auth=' + encodeURIComponent(token));
      }
    }
  }
  if (!res.ok) return;
  const chats = (await res.json()) || {};
  const lastMap = (await swGet('last_ts_' + sess.uid)) || {};
  let updated = false;
  for (const [peerId, c] of Object.entries(chats)) {
    if (!c) continue;
    const ts = c.ts || 0;
    const prevTs = lastMap[peerId] || 0;
    if (!prevTs) {
      lastMap[peerId] = ts || Date.now();
      updated = true;
      continue;
    }
    if ((c.unread || 0) > 0 && c.from && c.from !== sess.uid && ts > prevTs) {
      lastMap[peerId] = ts;
      updated = true;
      const bodyTxt = (peerId.startsWith('g_') && c.senderName ? c.senderName + ': ' : '') + (c.last || 'New message');
      await self.registration.showNotification('Cognito', {
        body: bodyTxt,
        icon: '/logo.png?v=2.2',
        badge: '/logo.png?v=2.2',
        vibrate: [200, 100, 200],
        renotify: true,
        tag: 'cognito-' + peerId,
        data: { uid: peerId }
      });
    }
  }
  if (updated) await swSet('last_ts_' + sess.uid, lastMap);
}

self.addEventListener('sync', e => {
  if (e.tag === 'cognito-bg-sync') e.waitUntil(checkFirebaseUnreadInBackground());
});
self.addEventListener('periodicsync', e => {
  if (e.tag === 'cognito-bg-check') e.waitUntil(checkFirebaseUnreadInBackground());
});

self.addEventListener('push', e => {
  let payload = { title: 'Cognito', body: 'New message received', uid: null };
  try {
    if (e.data) {
      const j = e.data.json();
      if (j.notification) payload = Object.assign(payload, j.notification, j.data || {});
      else payload = Object.assign(payload, j);
    }
  } catch {
    if (e.data) payload.body = e.data.text();
  }
  e.waitUntil(
    self.registration.showNotification(payload.title || 'Cognito', {
      body: payload.body || 'New message',
      icon: '/logo.png?v=2.2',
      badge: '/logo.png?v=2.2',
      vibrate: [200, 100, 200],
      renotify: true,
      tag: payload.uid ? 'cognito-' + payload.uid : 'cognito-push',
      data: { uid: payload.uid || null }
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const uid = e.notification.data && e.notification.data.uid;
  const url = uid ? '/#/u/' + encodeURIComponent(uid) : '/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if ('focus' in c) {
          c.postMessage({ type: 'OPEN_CHAT', uid });
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
