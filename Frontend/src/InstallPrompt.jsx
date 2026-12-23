import { useEffect, useRef, useState } from "react";
import "./pwa.css";

/**
 * Install banner for the SoulSync AI PWA.
 *
 * Always visible (after a short delay) whenever the app is not already
 * running standalone — Chrome does not reliably re-fire
 * `beforeinstallprompt` after an uninstall or a dismissed prompt, so the
 * install option must not depend on that event alone:
 *  - If Chrome gave us the event, the Install button opens the native
 *    install prompt and SoulSync installs app-like on the phone.
 *  - If the event has not fired, the button opens clear in-app steps for
 *    Chrome's menu -> Install app / Add to Home screen.
 * Dismissal is session-only: closing the banner hides it for this visit,
 * and it returns on the next visit until the app is installed.
 */

const LEGACY_DISMISS_KEY = "soulsync-install-dismissed-v1";
const SESSION_DISMISS_KEY = "soulsync-install-dismissed-session-v1";
const SHOW_DELAY_MS = 1500;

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

function isIos() {
  try {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent || "");
  } catch {
    return false;
  }
}

function dismissedThisSession() {
  try {
    return window.sessionStorage.getItem(SESSION_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export default function InstallPrompt() {
  const [isVisible, setIsVisible] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const deferredPromptRef = useRef(null);
  const showTimerRef = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_DISMISS_KEY);
    } catch {}
    if (isStandalone() || dismissedThisSession()) return undefined;
    showTimerRef.current = window.setTimeout(() => setIsVisible(true), SHOW_DELAY_MS);
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      deferredPromptRef.current = event;
      setCanPrompt(true);
      setShowSteps(false);
    };
    const onAppInstalled = () => {
      deferredPromptRef.current = null;
      window.clearTimeout(showTimerRef.current);
      setIsVisible(false);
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
    if (!deferredPrompt) {
      setShowSteps(true);
      return;
    }
    if (isInstalling) return;
    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPromptRef.current = null;
      setCanPrompt(false);
      if (choice?.outcome === "accepted") setIsVisible(false);
      else setShowSteps(true);
    } catch {
      deferredPromptRef.current = null;
      setCanPrompt(false);
      setShowSteps(true);
    } finally {
      setIsInstalling(false);
    }
  }

  function handleDismiss() {
    try {
      window.sessionStorage.setItem(SESSION_DISMISS_KEY, "1");
    } catch {}
    setIsVisible(false);
  }

  if (!isVisible) return null;

  return (
    <div className="soulsync-install-prompt" role="region" aria-label="Install SoulSync AI">
      <span className="soulsync-install-mark" aria-hidden="true">SS</span>
      <div className="soulsync-install-copy">
        <strong>Install SoulSync AI</strong>
        {showSteps ? (
          <span>
            {isIos()
              ? "Tap Share, then Add to Home Screen, then Add — SoulSync installs like an app."
              : "Tap Chrome menu (top-right), then Install app — or Add to Home screen — then Install. SoulSync will install like an app on your phone."}
          </span>
        ) : (
          <span>Your private match room, one tap away — even offline.</span>
        )}
      </div>
      <div className="soulsync-install-actions">
        <button type="button" className="soulsync-install-button" onClick={handleInstall} disabled={isInstalling}>
          {isInstalling ? "Installing…" : canPrompt || !showSteps ? "Install" : "How to install"}
        </button>
        <button type="button" className="soulsync-install-dismiss" onClick={handleDismiss} aria-label="Dismiss install prompt">×</button>
      </div>
    </div>
  );
}
