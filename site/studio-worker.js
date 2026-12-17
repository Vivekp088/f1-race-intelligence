// Limit offline storage to the studio and its public data. Never cache account or live API requests.
const cacheName = "ri-studio-1";
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  const path = url.pathname.slice(
    new URL(self.registration.scope).pathname.length,
  );
  if (
    !/^(studio\.html|studio\.webmanifest|grid\/seasons.json|data\/calendar_2027.json|assets\/(?:[\w.-]+\.(?:js|json|b64|css|svg|woff2)))$/.test(
      path,
    )
  )
    return;
  if (
    path !== "studio.html" &&
    !(
      e.request.referrer.split("?")[0].endsWith("/studio.html") ||
      e.request.referrer.includes("/assets/three.")
    )
  )
    return;
  if (path === "studio.html") url.search = "";
  e.respondWith(
    caches.open(cacheName).then(async (cache) => {
      try {
        const r = await fetch(e.request);
        if (r.ok) {
          try {
            await cache.put(url.href, r.clone());
          } catch {}
        }
        return r;
      } catch {
        return (await cache.match(url.href)) || Response.error();
      }
    }),
  );
});
