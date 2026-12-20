/**
 * SoulSync AI — free standard Web Push (VAPID), no Firebase / paid service.
 *
 * Flow: fetch the server's VAPID public key -> ask Notification permission ->
 * pushManager.subscribe() on the service worker -> POST the subscription to
 * the backend, which later pushes chat / interest notifications to this
 * device even when the app is closed (WhatsApp-style).
 *
 * `apiBase` may be passed either as the app's API base including "/api"
 * (e.g. "https://soulsync-ai-8hyt.onrender.com/api", as main.jsx uses) or as
 * the bare origin — both are normalised here.
 *
 * Every function resolves (never rejects for expected failures) so UI code
 * can branch on `result.ok` / `result.reason`.
 */

const READY_TIMEOUT_MS = 8000;

export function normalizeApiBase(apiBase) {
  const base = String(apiBase || "").trim().replace(/\/+$/, "");
  if (!base) return "/api";
  return base.endsWith("/api") ? base : `${base}/api`;
}

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** Convert a base64url VAPID public key to the Uint8Array subscribe() wants. */
export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getRegistration() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    let registration = await navigator.serviceWorker.getRegistration("/");
    if (!registration) {
      // pwa.js registers only in production; if the user explicitly enables
      // notifications before/without that, register here so push still works.
      registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    }
    // serviceWorker.ready never resolves if nothing is registered — race it.
    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => window.setTimeout(() => resolve(null), READY_TIMEOUT_MS)),
    ]);
    return ready || registration || null;
  } catch {
    return null;
  }
}

/** GET { publicKey, enabled } from the backend. Resolves null on failure. */
export async function fetchPushConfig(apiBase) {
  try {
    const response = await fetch(`${normalizeApiBase(apiBase)}/push/vapid-public-key`);
    if (!response.ok) return null;
    const data = await response.json();
    return {
      publicKey: typeof data?.publicKey === "string" ? data.publicKey : "",
      enabled: Boolean(data?.enabled && data?.publicKey),
    };
  } catch {
    return null;
  }
}

/**
 * Current push state on this device:
 * { supported, permission: "default"|"granted"|"denied"|"unsupported",
 *   subscribed, subscription }
 */
export async function getPushState() {
  if (!isPushSupported()) {
    return { supported: false, permission: "unsupported", subscribed: false, subscription: null };
  }
  let subscription = null;
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    subscription = registration ? await registration.pushManager.getSubscription() : null;
  } catch {
    subscription = null;
  }
  return {
    supported: true,
    permission: Notification.permission,
    subscribed: Boolean(subscription),
    subscription,
  };
}

function keyToBase64Url(buffer) {
  if (!buffer) return undefined;
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function subscriptionPayload(profileId, subscription) {
  const json = subscription.toJSON();
  // Exact key names the backend DTO expects: keys.p256dh / keys.auth.
  // Fall back to getKey() if toJSON() ever omits them — a missing key means
  // the server cannot encrypt the payload and the phone shows a generic
  // notification instead of sender name + message.
  const p256dh = json.keys?.p256dh || keyToBase64Url(subscription.getKey?.("p256dh"));
  const auth = json.keys?.auth || keyToBase64Url(subscription.getKey?.("auth"));
  return {
    profileId: Number(profileId),
    subscription: {
      endpoint: json.endpoint || subscription.endpoint,
      keys: { p256dh, auth },
    },
  };
}

async function postSubscription(profileId, apiBase, subscription) {
  const response = await fetch(`${normalizeApiBase(apiBase)}/push/subscriptions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscriptionPayload(profileId, subscription)),
  });
  if (!response.ok) {
    throw new Error(`Subscription save failed (HTTP ${response.status})`);
  }
}

function sameApplicationServerKey(subscription, expectedKeyBytes) {
  try {
    const current = subscription.options?.applicationServerKey;
    if (!current) return false;
    const currentBytes = new Uint8Array(current);
    if (currentBytes.length !== expectedKeyBytes.length) return false;
    return currentBytes.every((byte, index) => byte === expectedKeyBytes[index]);
  } catch {
    return false;
  }
}

/**
 * Ask permission (if needed), subscribe this device and save the
 * subscription against `profileId` on the backend.
 *
 * Resolves { ok: true, permission, subscription } or
 * { ok: false, reason: "unsupported"|"disabled"|"denied"|"dismissed"|
 *   "no-service-worker"|"error", permission?, error? }.
 * "disabled" means the backend has no VAPID keys configured yet.
 */
export async function enablePush(profileId, apiBase) {
  if (!isPushSupported()) {
    return { ok: false, reason: "unsupported", permission: "unsupported" };
  }
  if (!profileId) {
    return { ok: false, reason: "error", error: new Error("No profile is logged in") };
  }

  // IMPORTANT: request permission FIRST, synchronously inside the click
  // gesture. Doing an async fetch before requestPermission() loses the
  // user-activation on iOS Safari / installed PWAs and the prompt is
  // silently dismissed — permission then never becomes "granted", no
  // subscription is ever created, and notifications only appear in-app.
  let permission = Notification.permission;
  if (permission === "default") {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }
  if (permission !== "granted") {
    return {
      ok: false,
      reason: permission === "denied" ? "denied" : "dismissed",
      permission,
    };
  }

  const config = await fetchPushConfig(apiBase);
  if (!config?.enabled) {
    return { ok: false, reason: "disabled", permission };
  }
  const registration = await getRegistration();
  if (!registration?.pushManager) {
    return { ok: false, reason: "no-service-worker", permission };
  }

  try {
    const applicationServerKey = urlBase64ToUint8Array(config.publicKey);
    let subscription = await registration.pushManager.getSubscription();
    // One-time forced FRESH subscription (v2 repair): subscriptions saved
    // while the backend was mangling keys / short-TTL expiring pushes are
    // replaced once, so the backend stores clean keys for a clean endpoint.
    let needsFresh = false;
    try { needsFresh = window.localStorage.getItem("soulsync-push-fresh-v2") !== "1"; } catch {}
    if (subscription && needsFresh) {
      await subscription.unsubscribe().catch(() => false);
      subscription = null;
    }
    if (subscription && !sameApplicationServerKey(subscription, applicationServerKey)) {
      // Server keys were rotated — the old subscription can never receive
      // pushes signed with the new key, so replace it.
      await subscription.unsubscribe().catch(() => false);
      subscription = null;
    }
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }
    try {
      await postSubscription(profileId, apiBase, subscription);
    } catch {
      // One retry — Render cold start / transient network must not leave a
      // browser subscription that the backend does not know about.
      await new Promise((r) => window.setTimeout(r, 1500));
      await postSubscription(profileId, apiBase, subscription);
    }
    try {
      window.localStorage.removeItem("soulsync-push-dismissed-v1");
      window.localStorage.setItem("soulsync-push-fresh-v2", "1");
    } catch {}
    console.info("[SoulSync push] subscription saved for profile", Number(profileId));
    return { ok: true, permission, subscription };
  } catch (error) {
    return { ok: false, reason: "error", permission, error };
  }
}

/**
 * If this device is already subscribed (permission granted earlier), re-save
 * the subscription against the currently logged-in profile. Call after login
 * so a shared device follows the active account. Silent no-op otherwise.
 */
export async function syncPushSubscription(profileId, apiBase) {
  try {
    if (!profileId || !isPushSupported() || Notification.permission !== "granted") {
      return { ok: false, reason: "not-granted" };
    }
    // enablePush() with permission already granted shows no prompt, and it
    // also repairs the subscription if the server VAPID keys were rotated.
    return await enablePush(profileId, apiBase);
  } catch (error) {
    return { ok: false, reason: "error", error };
  }
}

/** Unsubscribe this device and (when apiBase is given) delete it server-side. */
export async function disablePush(apiBase) {
  if (!isPushSupported()) return { ok: false, reason: "unsupported" };
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = registration
      ? await registration.pushManager.getSubscription()
      : null;
    if (!subscription) return { ok: true, reason: "not-subscribed" };
    if (apiBase) {
      // Best-effort: local unsubscribe below is what actually stops pushes.
      await fetch(
        `${normalizeApiBase(apiBase)}/push/subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`,
        { method: "DELETE" },
      ).catch(() => null);
    }
    await subscription.unsubscribe();
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: "error", error };
  }
}

/** Ask backend to push a test notification to this profile's devices. */
export async function sendTestPush(profileId, apiBase) {
  try {
    const response = await fetch(
      `${normalizeApiBase(apiBase)}/push/test/${Number(profileId)}`,
      { method: "POST" },
    );
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, ...data };
  } catch (error) {
    return { ok: false, reason: "error", error };
  }
}

/**
 * Show a notification right now from the page (e.g. a new message arrived
 * over the socket while the app is open but backgrounded). Prefers the
 * service worker registration, falls back to the Notification constructor.
 * Resolves true if a notification was shown.
 */
export async function showLocalNotification(title, body, url = "/") {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return false;
  }
  const options = {
    body: body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: `soulsync-${url}`,
    data: { url },
  };
  try {
    const registration = await navigator.serviceWorker?.getRegistration("/");
    if (registration?.showNotification) {
      await registration.showNotification(title || "SoulSync AI", options);
      return true;
    }
  } catch {
    // Fall through to the page-level constructor.
  }
  try {
    const notification = new Notification(title || "SoulSync AI", options);
    notification.onclick = () => {
      window.focus();
      const hashIndex = String(url || "").indexOf("#");
      if (hashIndex >= 0) window.location.hash = url.slice(hashIndex + 1);
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
