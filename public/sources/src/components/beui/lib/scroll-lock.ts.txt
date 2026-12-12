"use client";

import { useEffect } from "react";

export interface ScrollLockOptions {
  /**
   * Pin the body with `position: fixed` and restore the scroll offset on
   * release. iOS Safari still scrolls an `overflow: hidden` body under a
   * touch drag, so full-screen sheets that take touch gestures need this.
   */
  fixed?: boolean;
}

// Reference-counted, so overlays that close out of order never unlock the
// page under one that is still open. The first lock picks the technique.
let owners = 0;
let restore: (() => void) | null = null;

function apply({ fixed = false }: ScrollLockOptions) {
  const root = document.documentElement;
  const body = document.body;
  const scrollY = window.scrollY;
  const previous = {
    rootOverflow: root.style.overflow,
    overflow: body.style.overflow,
    position: body.style.position,
    top: body.style.top,
    left: body.style.left,
    right: body.style.right,
  };
  /* Body overflow propagates to the viewport, which stops the page from
     scrolling without moving it; hiding the root's overflow snaps a
     document-scrolled page back to the top. */
  body.style.overflow = "hidden";
  /* Hiding the root's overflow collapses the page to the top in Chromium
     when the document itself is the scroller; put the reader back where they
     were so an overlay never yanks the catalogue away from its card. */
  const hold = () => {
    if (Math.abs(window.scrollY - scrollY) > 1) window.scrollTo(0, scrollY);
  };
  hold();
  requestAnimationFrame(hold);
  if (fixed) {
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
  }
  return () => {
    root.style.overflow = previous.rootOverflow;
    body.style.overflow = previous.overflow;
    if (!fixed) return;
    body.style.position = previous.position;
    body.style.top = previous.top;
    body.style.left = previous.left;
    body.style.right = previous.right;
    window.scrollTo(0, scrollY);
  };
}

/** Locks page scroll. Call the returned function to release this lock. */
export function lockScroll(options: ScrollLockOptions = {}) {
  if (owners++ === 0) restore = apply(options);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--owners === 0) {
      restore?.();
      restore = null;
    }
  };
}

/** Locks page scroll while `locked` is true. */
export function useScrollLock(locked: boolean, { fixed = false }: ScrollLockOptions = {}) {
  useEffect(() => {
    if (!locked) return;
    return lockScroll({ fixed });
  }, [locked, fixed]);
}
