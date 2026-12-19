// Solo notificaciones push: no cachea ni intercepta peticiones.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || 'Star Grow OS', {
      body: data.body,
      icon: '/favicon.ico',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin);
  // Solo rutas de la propia app.
  if (url.origin === self.location.origin) event.waitUntil(self.clients.openWindow(url.href));
});
