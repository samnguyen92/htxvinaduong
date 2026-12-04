// Service worker của trang quản trị Vinaduong: chỉ dùng để nhận thông báo đẩy.
// Không chặn/lưu đệm request nào nên không ảnh hưởng website.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Vinaduong CSKH";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/brand/icon-192.png",
      tag: data.tag,
      renotify: Boolean(data.tag),
      requireInteraction: true,
      data: { url: data.url || "/inbox" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/inbox", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // Ưu tiên dùng lại tab quản trị đang mở.
      const tab = windows.find((w) => new URL(w.url).origin === self.location.origin && !new URL(w.url).pathname.startsWith("/tin-tuc"));
      if (tab) {
        await tab.focus();
        if ("navigate" in tab) return tab.navigate(url);
        return;
      }
      return self.clients.openWindow(url);
    })(),
  );
});
