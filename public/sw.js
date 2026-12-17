// Notification-only worker: no fetch interception, caches, or background timers.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const home = new URL("/", self.location.origin).href;
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(home);
        await client.focus();
        return;
      }
    }
    await self.clients.openWindow(home);
  })());
});