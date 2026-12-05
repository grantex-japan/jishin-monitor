// 地震モニターの通知係（MacのアプリからiPhoneに届いた緊急地震速報を、通知にして出す）
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch(_) { d = {title:"地震モニター", body: e.data ? e.data.text() : ""}; }
  e.waitUntil(self.registration.showNotification(d.title || "緊急地震速報", {
    body: d.body || "", tag: d.tag || "eew", renotify: true, requireInteraction: true,
    icon: "icon-180.png", badge: "icon-180.png", data: {url: "./?from=push"}
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({type:"window", includeUncontrolled:true});
    for (const c of list){ if ("focus" in c) return c.focus(); }
    return self.clients.openWindow("./?from=push");
  })());
});
// 開くたびに、いちばん新しい画面を取りにいく（古い画面が残らないように）
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== "GET") return;
  e.respondWith(fetch(e.request, {cache:"no-store"}).catch(() => fetch(e.request)));
});
