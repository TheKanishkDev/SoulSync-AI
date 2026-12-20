/**
 * Register the SoulSync AI service worker (public/sw.js).
 *
 * Production only — in dev the worker would cache Vite's modules and make
 * hot-reload stale. Every failure path is swallowed: a PWA enhancement must
 * never break the app itself.
 *
 * @returns {Promise<ServiceWorkerRegistration | null>}
 */
export async function registerServiceWorker() {
  if (!import.meta.env.PROD) return null;
  if (typeof window === "undefined") return null;
  if (!("serviceWorker" in navigator)) return null;

  const register = async () => {
    try {
      const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
      registration.update().catch(() => null);
      return registration;
    } catch {
      return null;
    }
  };

  try {
    // Wait for load so registration never competes with first paint;
    // if load already fired (late import), register right away.
    if (document.readyState === "complete") {
      return await register();
    }
    return await new Promise((resolve) => {
      window.addEventListener("load", () => resolve(register()), { once: true });
    });
  } catch {
    return null;
  }
}
