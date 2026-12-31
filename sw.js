// Solo recibe notificaciones. No guarda páginas, para que las actualizaciones lleguen siempre.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { }
  e.waitUntil(self.registration.showNotification(d.t || 'Gymbros', { body: d.b || 'Tienes un aviso', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.t || 'gymbros', renotify: true }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./')));
});
