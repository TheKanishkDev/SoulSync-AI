/* SoulSync scroll lock + modal perf (deep lag fix, sir 2026-12-20:
   PASS/LIKE popup STILL very laggy open/close).
 *
 * Root cause in the old lock: body{position:fixed;top:-scrollY;
 * padding-*} + pinned nav forced a FULL-PAGE relayout+repaint on open
 * AND close, in useEffect (after first paint) — a second repaint
 * right on the animation's first frames.
 *
 * New lock is paint-cheap: overflow:hidden + overscroll none on
 * html/body (scrollbar-gutter:stable prevents shift, browser keeps
 * scroll position), applied in useLayoutEffect before first paint.
 * iOS touch-scroll (which ignores overflow:hidden) is stopped by a
 * touchmove guard that only allows gestures inside modal scroll
 * containers. Backdrops fixed+overflow:hidden, modal containers
 * overscroll:contain (scroll-lock.css) stop wheel chaining.
 * Reference-counted for nested modals.
 *
 * body.modal-scroll-locked also pauses background work: CSS pauses
 * ticker/glows/constellation, IntelligenceNetwork stops its rAF. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

let lockCount = 0;
let saved = null;

const SCROLLABLE = ".ss2-liked-modal,.assistant-popover,.person-chat-popover,"
  + ".request-center,.edit-profile-modal,.profile-modal,.report-panel,"
  + ".chat-window,.person-chat-window,.feat-menu,.feat-panel,.profile-dropdown,"
  + "textarea,input,select";

function onTouchMove(e) {
  if (!e.target.closest?.(SCROLLABLE)) e.preventDefault();
}

export function lockScroll() {
  lockCount += 1;
  if (lockCount > 1 || typeof document === "undefined") return;
  const { body, documentElement: html } = document;
  saved = {
    htmlOverflow: html.style.overflow,
    htmlOverscroll: html.style.overscrollBehavior,
    bodyOverflow: body.style.overflow,
    bodyOverscroll: body.style.overscrollBehavior,
  };
  html.classList.add("modal-scroll-locked");
  body.classList.add("modal-scroll-locked");
  html.style.overflow = "hidden";
  html.style.overscrollBehavior = "none";
  body.style.overflow = "hidden";
  body.style.overscrollBehavior = "none";
  document.addEventListener("touchmove", onTouchMove, { passive: false });
}

export function unlockScroll() {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0 || typeof document === "undefined" || !saved) return;
  const { body, documentElement: html } = document;
  const restore = saved;
  saved = null;
  document.removeEventListener("touchmove", onTouchMove);
  html.classList.remove("modal-scroll-locked");
  body.classList.remove("modal-scroll-locked");
  html.style.overflow = restore.htmlOverflow;
  html.style.overscrollBehavior = restore.htmlOverscroll;
  body.style.overflow = restore.bodyOverflow;
  body.style.overscrollBehavior = restore.bodyOverscroll;
}

/* Layout effect: lock lands before the modal's first paint. */
export function useScrollLock(active = true) {
  useLayoutEffect(() => {
    if (!active) return undefined;
    lockScroll();
    return () => unlockScroll();
  }, [active]);
}

/* Defer heavy modal content until the entrance settles: first frame
 * is shell only (no grid mount / image decode / form layout on the
 * animation frames); content mounts once after `delay` ms.
 * Reduced motion: immediate. */
export function useDeferredContent(delay = 360, active = true) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!active) { setReady(false); return undefined; }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setReady(true);
      return undefined;
    }
    let timer = 0;
    const raf = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => setReady(true), delay);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [delay, active]);
  return ready;
}

/* Smooth close for modals: play the reverse entrance (.is-closing in
 * soulsync2.css, 300ms) and only then unmount, instead of vanishing
 * instantly. Reduced motion / already closing: close right away.
 * `active=false` resets state for modals that stay mounted while
 * hidden (My Profile). Internal navigation actions should keep
 * calling onClose directly so they stay instant. */
export function useSmoothClose(onClose, delay = 310, active = true) {
  const [closing, setClosing] = useState(false);
  const timerRef = useRef(null);
  useEffect(() => { if (!active) setClosing(false); }, [active]);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  const requestClose = useCallback(() => {
    if (closing) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    setClosing(true);
    timerRef.current = window.setTimeout(onClose, delay);
  }, [closing, delay, onClose]);
  return [closing, requestClose];
}
