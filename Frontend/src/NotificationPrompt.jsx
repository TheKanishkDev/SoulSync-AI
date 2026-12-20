import { useEffect, useRef, useState } from "react";
import { enablePush, fetchPushConfig, getPushState, isPushSupported } from "./push.js";
import "./push.css";

/**
 * Cinematic gold-glass prompt asking to enable WhatsApp-style phone
 * notifications (chat messages + interest requests) via Web Push.
 *
 * Shows only when ALL of these hold:
 *  - a profile is logged in (`profileId` prop),
 *  - the browser supports push and permission is still "default"
 *    (never nag after granted/denied — denied can only be undone in
 *    browser site settings anyway),
 *  - the backend actually has VAPID keys configured (enabled),
 *  - the user has not dismissed it within the cooldown below.
 *
 * Props: { profileId, apiBase, onEnabled? }
 * `apiBase` is the app's API base, with or without the trailing "/api".
 */

const DISMISS_KEY = "soulsync-push-dismissed-v1";
const DISMISS_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12h max — never block for days
const SHOW_DELAY_MS = 2500; // let the cinematic intro / install prompt breathe

function wasRecentlyDismissed() {
  try {
    const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY));
    return (
      Number.isFinite(dismissedAt) &&
      dismissedAt > 0 &&
      Date.now() - dismissedAt < DISMISS_COOLDOWN_MS
    );
  } catch {
    return false;
  }
}

function persistDismissal() {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Private mode / storage disabled — dismissal just won't persist.
  }
}

export default function NotificationPrompt({ profileId, apiBase, onEnabled }) {
  const [phase, setPhase] = useState("hidden"); // hidden|visible|enabling|enabled|error
  const [errorText, setErrorText] = useState("");
  const showTimerRef = useRef(null);
  const hideTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    if (!profileId || !isPushSupported() || wasRecentlyDismissed()) {
      setPhase("hidden");
      return undefined;
    }

    (async () => {
      const state = await getPushState();
      if (cancelled || state.permission === "denied" || state.subscribed) return;
      // Don't offer a button that cannot work: only show when the backend
      // has VAPID keys configured.
      const config = await fetchPushConfig(apiBase);
      if (cancelled || !config?.enabled) return;
      showTimerRef.current = window.setTimeout(() => {
        if (!cancelled) setPhase("visible");
      }, SHOW_DELAY_MS);
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(showTimerRef.current);
      window.clearTimeout(hideTimerRef.current);
    };
  }, [profileId, apiBase]);

  async function handleEnable() {
    if (phase === "enabling") return;
    setPhase("enabling");
    setErrorText("");
    const result = await enablePush(profileId, apiBase);
    if (result.ok) {
      setPhase("enabled");
      if (typeof onEnabled === "function") onEnabled(result);
      hideTimerRef.current = window.setTimeout(() => setPhase("hidden"), 2600);
      return;
    }
    if (result.reason === "denied") {
      // Browser will not re-ask; respect it and stop prompting for a while.
      persistDismissal();
      setErrorText("Notifications are blocked in browser settings for this site.");
      setPhase("error");
      hideTimerRef.current = window.setTimeout(() => setPhase("hidden"), 4200);
      return;
    }
    if (result.reason === "dismissed") {
      // Do NOT persist a cooldown for a dismissed browser prompt — that
      // silently blocked re-enabling for 7 days with no manual fallback.
      setPhase("hidden");
      return;
    }
    setErrorText(
      result.reason === "disabled"
        ? "Notifications are not switched on yet. Please try again later."
        : "Could not enable notifications on this device. Please try again.",
    );
    setPhase("error");
  }

  function handleDismiss() {
    persistDismissal();
    setPhase("hidden");
  }

  if (phase === "hidden") return null;

  const isBusy = phase === "enabling";
  const isEnabled = phase === "enabled";

  return (
    <div
      className="soulsync-push-prompt"
      role="region"
      aria-label="Enable SoulSync notifications"
    >
      <span className="soulsync-push-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      </span>
      <div className="soulsync-push-copy">
        <strong>{isEnabled ? "Notifications are on 💛" : "Never miss a message"}</strong>
        <span>
          {isEnabled
            ? "Chat messages and interest requests will reach this phone, even when SoulSync is closed."
            : errorText ||
              "Get WhatsApp-style alerts on this phone for new chats and interest requests."}
        </span>
      </div>
      {!isEnabled && (
        <div className="soulsync-push-actions">
          <button
            type="button"
            className="soulsync-push-button"
            onClick={handleEnable}
            disabled={isBusy}
          >
            {isBusy ? "Enabling…" : "Enable"}
          </button>
          <button
            type="button"
            className="soulsync-push-dismiss"
            onClick={handleDismiss}
            disabled={isBusy}
            aria-label="Dismiss notification prompt"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * In-app toast for a notification-worthy event while the app is open
 * (e.g. a chat message arriving over the socket). Parent owns the state:
 *   const [toast, setToast] = useState(null);
 *   <NotificationToast toast={toast} onDismiss={() => setToast(null)} />
 * `toast` is { title, body, url } (url like "/#/matches/chat/12") or a
 * plain string. Clicking navigates to toast.url's hash route.
 */
export function NotificationToast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => {
      if (typeof onDismiss === "function") onDismiss();
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;
  const title = typeof toast === "string" ? "SoulSync AI" : toast.title || "SoulSync AI";
  const body = typeof toast === "string" ? toast : toast.body || "";
  const url = typeof toast === "string" ? "" : toast.url || "";

  function handleClick() {
    const hashIndex = url.indexOf("#");
    if (hashIndex >= 0) {
      window.location.hash = url.slice(hashIndex + 1);
    }
    if (typeof onDismiss === "function") onDismiss();
  }

  return (
    <div className="soulsync-push-toast" role="status" aria-live="polite">
      <button type="button" className="soulsync-push-toast-main" onClick={handleClick}>
        <span className="soulsync-push-mark" aria-hidden="true">
          💛
        </span>
        <span className="soulsync-push-copy">
          <strong>{title}</strong>
          {body ? <span>{body}</span> : null}
        </span>
      </button>
      <button
        type="button"
        className="soulsync-push-dismiss"
        onClick={onDismiss}
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
}
