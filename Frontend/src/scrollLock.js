/* SoulSync scroll lock — background page must NEVER scroll while a
   modal/panel is open; only the open chat/modal scrolls (sir, 2026-12-20).
 *
 * Why not just body{overflow:hidden}? That was already set and failed:
 *  - iOS Safari touch-scroll ignores it,
 *  - the backdrop itself was a scroll container, so wheel/touch at the
 *    chat's end chained chat -> backdrop -> page,
 *  - nested modals reset each other's overflow on cleanup.
 *
 * This is the robust position:fixed technique with a reference counter:
 * first lock freezes the body at the current scroll position (visually
 * identical, scrollbar width compensated so nothing shifts), nested /
 * stacked modals just bump the counter, and the last unlock restores
 * every inline style and the exact scroll position (instantly, bypassing
 * the app's smooth scroll-behavior). */
import { useEffect } from "react";

let lockCount = 0;
let saved = null;

export function lockScroll() {
  lockCount += 1;
  if (lockCount > 1 || typeof document === "undefined") return;

  const { body, documentElement: html } = document;
  const scrollY = window.scrollY || html.scrollTop || 0;
  const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);
  const bodyPaddingRight = parseFloat(getComputedStyle(body).paddingRight) || 0;
  const bodyPaddingTop = parseFloat(getComputedStyle(body).paddingTop) || 0;
  /* Sticky top-nav: under a fixed body it would render at its natural
     (scrolled-off) position, taking the notification panel with it.
     scroll-lock.css pins it fixed while locked; compensate its height
     with body padding so the page behind doesn't shift. */
  const nav = document.querySelector(".top-nav");
  const navHeight = nav ? nav.getBoundingClientRect().height : 0;

  saved = {
    scrollY,
    htmlOverflow: html.style.overflow,
    htmlOverscroll: html.style.overscrollBehavior,
    bodyPosition: body.style.position,
    bodyTop: body.style.top,
    bodyLeft: body.style.left,
    bodyRight: body.style.right,
    bodyWidth: body.style.width,
    bodyOverflow: body.style.overflow,
    bodyPaddingRight: body.style.paddingRight,
    bodyPaddingTop: body.style.paddingTop,
  };

  html.classList.add("modal-scroll-locked");
  body.classList.add("modal-scroll-locked");
  html.style.overflow = "hidden";
  html.style.overscrollBehavior = "none";
  body.style.position = "fixed";
  body.style.top = `-${scrollY}px`;
  body.style.left = "0";
  body.style.right = "0";
  body.style.width = "100%";
  body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    body.style.paddingRight = `${bodyPaddingRight + scrollbarWidth}px`;
  }
  body.style.setProperty("--scroll-lock-scrollbar", `${scrollbarWidth}px`);
  if (navHeight > 0) {
    body.style.paddingTop = `${bodyPaddingTop + navHeight}px`;
  }
}

export function unlockScroll() {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0 || typeof document === "undefined" || !saved) return;

  const { body, documentElement: html } = document;
  const restore = saved;
  saved = null;

  html.classList.remove("modal-scroll-locked");
  body.classList.remove("modal-scroll-locked");
  html.style.overflow = restore.htmlOverflow;
  html.style.overscrollBehavior = restore.htmlOverscroll;
  body.style.position = restore.bodyPosition;
  body.style.top = restore.bodyTop;
  body.style.left = restore.bodyLeft;
  body.style.right = restore.bodyRight;
  body.style.width = restore.bodyWidth;
  body.style.overflow = restore.bodyOverflow;
  body.style.paddingRight = restore.bodyPaddingRight;
  body.style.paddingTop = restore.bodyPaddingTop;
  body.style.removeProperty("--scroll-lock-scrollbar");

  /* Restore instantly — app.css sets scroll-behavior:smooth on html,
     which would otherwise animate the page back to where sir was. */
  const prevBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = "auto";
  window.scrollTo(0, restore.scrollY);
  html.style.scrollBehavior = prevBehavior;
}

/* Lock while `active` is true. Safe for nested/stacked modals: each
   mounted modal holds one count, background unlocks only when the
   last one closes. */
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return undefined;
    lockScroll();
    return () => unlockScroll();
  }, [active]);
}
