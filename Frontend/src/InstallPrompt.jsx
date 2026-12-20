import { useEffect, useRef, useState } from "react";
import "./pwa.css";

/**
 * Elegant install banner for the SoulSync AI PWA.
 *
 * Captures `beforeinstallprompt`, shows a gold-glass banner, and remembers
 * a dismissal in localStorage so the user is not nagged on every visit
 * (it may reappear after the cooldown below, or never once installed).
 */

const DISMISS_KEY = "soulsync-install-dismissed-v1";
const DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const SHOW_DELAY_MS = 1500; // let the cinematic intro breathe first

function isStandalone() {
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
}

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

export default function InstallPrompt() {
  const [isVisible, setIsVisible] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const deferredPromptRef = useRef(null);
  const showTimerRef = useRef(null);

  useEffect(() => {
    if (isStandalone() || wasRecentlyDismissed()) return undefined;

    const onBeforeInstallPrompt = (event) => {
      // Keep Chrome's mini-infobar away; we present our own banner.
      event.preventDefault();
      deferredPromptRef.current = event;
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = window.setTimeout(
        () => setIsVisible(true),
        SHOW_DELAY_MS,
      );
    };

    const onAppInstalled = () => {
      deferredPromptRef.current = null;
      window.clearTimeout(showTimerRef.current);
      setIsVisible(false);
      persistDismissal();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      window.clearTimeout(showTimerRef.current);
    };
  }, []);

  async function handleInstall() {
    const deferredPrompt = deferredPromptRef.current;
    if (!deferredPrompt || isInstalling) return;
    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPromptRef.current = null;
      setIsVisible(false);
      if (choice?.outcome !== "accepted") {
        // Declined the native prompt — respect that for the cooldown.
        persistDismissal();
      }
    } catch {
      deferredPromptRef.current = null;
      setIsVisible(false);
    } finally {
      setIsInstalling(false);
    }
  }

  function handleDismiss() {
    persistDismissal();
    setIsVisible(false);
  }

  if (!isVisible) return null;

  return (
    <div
      className="soulsync-install-prompt"
      role="region"
      aria-label="Install SoulSync AI"
    >
      <span className="soulsync-install-mark" aria-hidden="true">
        SS
      </span>
      <div className="soulsync-install-copy">
        <strong>Install SoulSync AI</strong>
        <span>Your private match room, one tap away — even offline.</span>
      </div>
      <div className="soulsync-install-actions">
        <button
          type="button"
          className="soulsync-install-button"
          onClick={handleInstall}
          disabled={isInstalling}
        >
          {isInstalling ? "Installing…" : "Install"}
        </button>
        <button
          type="button"
          className="soulsync-install-dismiss"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
        >
          ×
        </button>
      </div>
    </div>
  );
}
