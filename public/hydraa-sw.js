// Hydraa service worker: reminder notification actions + offline app shell.
const CACHE = "hydraa-shell-v2";
const SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("hydraa-") && k !== CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Only this app's own files. Google Sheet calls always go to the network.
  if (url.origin !== self.location.origin) return;

  // Pages: network first, so updates show up; cached copy when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(CACHE);
          cache.put("/index.html", fresh.clone());
          return fresh;
        } catch {
          return (
            (await caches.match("/index.html")) ||
            (await caches.match("/")) ||
            Response.error()
          );
        }
      })(),
    );
    return;
  }

  // Built files have content hashes in their names, so cache first is safe.
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        const fresh = await fetch(request);
        if (fresh.ok) {
          const cache = await caches.open(CACHE);
          cache.put(request, fresh.clone());
        }
        return fresh;
      })(),
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  const action =
    event.action || notification?.data?.action || "hydraa-open-reminder";

  notification?.close();

  event.waitUntil(
    (async () => {
      const openWindows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      const payload = {
        type: "HYDRAA_NOTIFICATION_ACTION",
        action,
      };

      if (openWindows.length > 0) {
        const target = openWindows[0];
        target.focus();
        target.postMessage(payload);
        return;
      }

      if (self.clients.openWindow) {
        const url = new URL(self.registration.scope).origin;
        const openedClient = await self.clients.openWindow(url);
        if (openedClient) {
          openedClient.postMessage(payload);
        }
      }
    })(),
  );
});
