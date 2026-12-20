/* SoulSync AI service worker.
 *
 * Strategy:
 *  - Navigations: network-first, falling back to the cached app shell offline.
 *  - Static assets (JS/CSS/images/fonts, /assets/*): cache-first.
 *  - Everything else (non-GET, cross-origin, /api/*): never intercepted,
 *    never cached — API POSTs and live data always hit the network.
 *
 * Bump CACHE_VERSION on any release that must evict old static assets;
 * activation deletes every older soulsync-* cache.
 */

const CACHE_VERSION = "v3";
const STATIC_CACHE = `soulsync-static-${CACHE_VERSION}`;
const SHELL_CACHE = `soulsync-shell-${CACHE_VERSION}`;
const KNOWN_CACHES = [STATIC_CACHE, SHELL_CACHE];

const PRECACHE_URLS = ["/", "/index.html", "/favicon.svg", "/manifest.webmanifest"];

const STATIC_DESTINATIONS = new Set(["style", "script", "image", "font", "worker"]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch(() => {
        // Precache is best-effort: a failed asset must not block activation.
        self.skipWaiting();
      }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("soulsync-") && !KNOWN_CACHES.includes(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheableResponse(response) {
  // Only successful, same-origin (basic) responses are stored.
  return response && response.ok && response.type === "basic";
}

async function networkFirstNavigation(request) {
  try {
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put("/index.html", response.clone());
    }
    return response;
  } catch {
    const cached =
      (await caches.match("/index.html")) || (await caches.match("/"));
    if (cached) return cached;
    throw new Error("Offline and no cached app shell available");
  }
}

async function cacheFirstStatic(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isCacheableResponse(response)) {
    const cache = await caches.open(STATIC_CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Never touch non-GET requests (API POST/PUT/DELETE pass straight through).
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only same-origin http(s); cross-origin calls (e.g. the Render API and
  // photo CDNs) and extension/data URLs go straight to the network.
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // API responses are live data — never cache them.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  const isStatic =
    STATIC_DESTINATIONS.has(request.destination) ||
    url.pathname.startsWith("/assets/") ||
    /\.(?:js|css|svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf)$/i.test(url.pathname);

  if (isStatic) {
    event.respondWith(cacheFirstStatic(request));
  }
  // Any other same-origin GET is left to the browser default.
});

/* ------------------------------------------------------------------ */
/* Web Push (VAPID) — WhatsApp-style phone notifications.              */
/* Payload from the backend: { title, body, url, icon, badge, tag }    */
/* where url is an app-relative hash deep link, e.g.                   */
/* "/#/matches/chat/12" or "/#/matches/requests".                      */
/* ------------------------------------------------------------------ */

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    try {
      payload = { body: event.data ? event.data.text() : "" };
    } catch {
      payload = {};
    }
  }

  const title = payload.title || "SoulSync AI";
  const url = payload.url || "/";
  const options = {
    body: payload.body || "You have a new update on SoulSync AI.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    vibrate: [120, 60, 120],
    // Same tag replaces the previous notification for that chat/screen
    // instead of stacking duplicates; renotify still buzzes the phone.
    tag: payload.tag || `soulsync-${url}`,
    renotify: true,
    timestamp: Date.now(),
    data: { url },
    actions: [{ action: "open", title: "Open" }],
  };

  // userVisibleOnly subscriptions MUST show a notification for every push,
  // otherwise Chrome shows a generic "site updated in the background"
  // notice and can eventually revoke the subscription.
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath =
    (event.notification.data && event.notification.data.url) || "/";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        let clientUrl;
        try {
          clientUrl = new URL(client.url);
        } catch {
          continue;
        }
        if (clientUrl.origin !== self.location.origin) continue;
        // App already open: focus it and jump to the hash route.
        try {
          await client.focus();
        } catch {
          // Focus can reject on some platforms; navigation still helps.
        }
        if ("navigate" in client) {
          try {
            await client.navigate(targetUrl);
            return;
          } catch {
            // navigate() rejects for uncontrolled/cross-origin clients —
            // fall through to opening a fresh window.
          }
        } else {
          return;
        }
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});

// Some browsers fire this when a subscription is rotated/revoked. The page
// re-syncs the subscription on next login (push.js syncPushSubscription),
// so there is nothing safe to do here without the VAPID key + profileId.
self.addEventListener("pushsubscriptionchange", (event) => {
  // Re-subscribe with the same key so a rotated subscription keeps working;
  // the page re-saves it to the backend on next login/focus.
  const key = event.oldSubscription?.options?.applicationServerKey;
  if (!key) return;
  event.waitUntil(
    self.registration.pushManager
      .subscribe({ userVisibleOnly: true, applicationServerKey: key })
      .catch(() => null),
  );
});
