self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch { /* an empty alert */ }
  e.waitUntil(self.registration.showNotification(d.title || "Hunt Agent", { body: d.body || "", icon: "/icon-192.png", badge: "/icon-192.png", tag: "hunt", renotify: true, data: { to: d.to || "/app" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const to = new URL(e.notification.data?.to || "/app", self.location.origin);
  if (to.origin !== self.location.origin) return;
  e.waitUntil(clients.matchAll({ type: "window" }).then(async l => { const w = l.find(c => new URL(c.url).pathname === "/app"); if (w) { await w.focus(); return w.navigate(to.href).catch(() => {}); } return clients.openWindow(to.href); }));
});
