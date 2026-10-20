// Cognito Service Worker — supports Android Home Screen PWA installation & background notifications
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Keep service worker responsive for PWA installability on Android Chrome
self.addEventListener('fetch', () => {});

// Allow background push or client-triggered notifications
self.addEventListener('push', e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch {}
  const title = data.title || 'Cognito';
  const opts = {
    body: data.body || 'You have a new message',
    icon: '/logo.png',
    badge: '/logo.png',
    tag: data.tag || 'cognito-push',
    renotify: true,
    data: { uid: data.uid || null },
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const uid = e.notification.data && e.notification.data.uid;
  const url = uid ? '/#/u/' + encodeURIComponent(uid) : '/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if ('focus' in c) {
          return c.focus().then(w => (w && 'navigate' in w ? w.navigate(url) : w)).catch(() => {});
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
