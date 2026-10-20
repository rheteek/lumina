// Cognito service worker — tiny on purpose.
// It does NOT cache anything (so you always get the latest app); it only lets Android Chrome show
// notifications and opens the right chat when you tap one.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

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
