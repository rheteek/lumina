// Cognito Service Worker — reliable Android Chrome & Desktop push notifications
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let payload = { title: 'Cognito', body: 'New message received', uid: null };
  try {
    if (e.data) payload = Object.assign(payload, e.data.json());
  } catch {
    if (e.data) payload.body = e.data.text();
  }
  e.waitUntil(
    self.registration.showNotification(payload.title || 'Cognito', {
      body: payload.body || 'New message',
      icon: '/logo.png',
      badge: '/logo.png',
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
