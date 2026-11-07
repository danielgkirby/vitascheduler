// VitaScheduler service worker.
// Only job for now: let the app show system notifications and bring the app
// to the front when one is tapped. It deliberately does NOT cache pages or
// intercept fetches, so it can never serve a stale version of the app.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Dose reminders tell the app they were tapped so the pilot can count "reminder_opened".
  // Only the fact of the tap is passed along — nothing about which dose it was.
  const isDose = event.notification.data?.kind === 'dose';
  const target = new URL(event.notification.data?.url ?? '/', self.location.origin);
  if (isDose) target.searchParams.set('from', 'reminder');
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url.startsWith(self.location.origin));
      if (open) {
        if (isDose) open.postMessage({ type: 'reminder-opened' });
        return open.focus();
      }
      return self.clients.openWindow(target.href);
    }),
  );
});
