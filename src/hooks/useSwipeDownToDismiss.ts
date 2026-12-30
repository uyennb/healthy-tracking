import React, { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Shared attributes + React synthetic touch isolation for all modal/popup backdrops
 * (prevents React portal event bubbling from triggering outer Overview day-swipe or Tab-swipe).
 */
export const MODAL_PORTAL_ISOLATION_PROPS = {
  'data-modal-root': 'true',
  'data-no-tab-swipe': 'true',
  role: 'dialog' as const,
  'aria-modal': true as const,
  onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
  onTouchMove: (e: React.TouchEvent) => e.stopPropagation(),
  onTouchEnd: (e: React.TouchEvent) => e.stopPropagation(),
  onTouchCancel: (e: React.TouchEvent) => e.stopPropagation(),
};

/**
 * Returns true if the touch event originated inside a modal/portal or outside the swipe container,
 * or while any modal dialog is open on screen.
 */
let activeModalLockCount = 0;
let savedModalLockStyles: {
  htmlOverflow: string;
  htmlOverscroll: string;
  bodyOverflow: string;
  bodyOverscroll: string;
  bodyTouchAction: string;
  rootPointerEvents: string;
  rootTouchAction: string;
  rootHadInert: boolean;
} | null = null;

/**
 * Locks background scrolling, touch gestures, and pointer/keyboard interaction on #root
 * whenever any portal modal is open (ref-counted for nested modals).
 */
export function useModalIsolationLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof document === 'undefined' || typeof window === 'undefined') return;

    const rootEl = document.getElementById('root');
    if (activeModalLockCount === 0) {
      savedModalLockStyles = {
        htmlOverflow: document.documentElement.style.overflow,
        htmlOverscroll: document.documentElement.style.overscrollBehavior,
        bodyOverflow: document.body.style.overflow,
        bodyOverscroll: document.body.style.overscrollBehavior,
        bodyTouchAction: document.body.style.touchAction,
        rootPointerEvents: rootEl ? rootEl.style.pointerEvents : '',
        rootTouchAction: rootEl ? rootEl.style.touchAction : '',
        rootHadInert: rootEl ? rootEl.hasAttribute('inert') : false,
      };
      document.documentElement.style.overflow = 'hidden';
      document.documentElement.style.overscrollBehavior = 'none';
      document.body.style.overflow = 'hidden';
      document.body.style.overscrollBehavior = 'none';
      document.body.style.touchAction = 'none';
      if (rootEl) {
        rootEl.setAttribute('inert', '');
        rootEl.style.pointerEvents = 'none';
        rootEl.style.touchAction = 'none';
      }
    }
    activeModalLockCount += 1;
    window.dispatchEvent(new CustomEvent('nutrifit:modal-open'));

    return () => {
      activeModalLockCount = Math.max(0, activeModalLockCount - 1);
      if (activeModalLockCount === 0 && savedModalLockStyles) {
        document.documentElement.style.overflow = savedModalLockStyles.htmlOverflow;
        document.documentElement.style.overscrollBehavior = savedModalLockStyles.htmlOverscroll;
        document.body.style.overflow = savedModalLockStyles.bodyOverflow;
        document.body.style.overscrollBehavior = savedModalLockStyles.bodyOverscroll;
        document.body.style.touchAction = savedModalLockStyles.bodyTouchAction;
        if (rootEl) {
          if (!savedModalLockStyles.rootHadInert) rootEl.removeAttribute('inert');
          rootEl.style.pointerEvents = savedModalLockStyles.rootPointerEvents;
          rootEl.style.touchAction = savedModalLockStyles.rootTouchAction;
        }
        savedModalLockStyles = null;
      }
    };
  }, [active]);
}

export function isEventInsideModalOrExternal(
  target: EventTarget | null,
  container: HTMLElement | null
): boolean {
  if (!(target instanceof Node) || !container) return true;
  if (!container.contains(target)) return true;
  if (
    target instanceof Element &&
    target.closest('[data-modal-root="true"], [role="dialog"][aria-modal="true"]')
  ) {
    return true;
  }
  if (
    typeof document !== 'undefined' &&
    document.querySelector('[data-modal-root="true"], [role="dialog"][aria-modal="true"]')
  ) {
    return true;
  }
  return false;
}

interface UseSwipeDownToDismissOptions {
  onClose: () => void;
  thresholdPx?: number;
}

function isScrollableAncestorScrolled(
  target: EventTarget | null,
  boundary: HTMLElement | null
): boolean {
  if (!(target instanceof HTMLElement) || !boundary) return false;
  let el: HTMLElement | null = target;
  while (el) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 2 &&
      el.scrollTop > 2
    ) {
      return true;
    }
    if (el === boundary) break;
    el = el.parentElement;
  }
  return false;
}

function isHorizontalCarouselTarget(
  target: EventTarget | null,
  boundary: HTMLElement | null
): boolean {
  if (!(target instanceof HTMLElement) || !boundary) return false;
  let el: HTMLElement | null = target;
  while (el && el !== boundary) {
    const style = window.getComputedStyle(el);
    if (
      (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
      el.scrollWidth > el.clientWidth + 2
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Enables silky 60fps iOS-style downward swipe-to-dismiss on modal bottom sheets:
 * - Overrides CSS `animate-sheetUp` fill-mode once dragging starts so inline transforms respond 1:1
 * - Uses native non-passive `touchmove` so downward drag at scrollTop <= 2 prevents Safari rubber-band fighting
 * - Slides smoothly off-screen on release instead of snapping back to 0 before closing
 */
export function useSwipeDownToDismiss({
  onClose,
  thresholdPx = 76,
}: UseSwipeDownToDismissOptions) {
  const [sheetEl, setSheetEl] = useState<HTMLElement | null>(null);
  const startPointRef = useRef<{ x: number; y: number; time: number; fromHandle: boolean } | null>(null);
  const axisLockRef = useRef<'x' | 'y' | null>(null);
  const dragYRef = useRef<number>(0);
  const closeTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  // Automatically lock background scroll/touch/interaction whenever this modal sheet is mounted
  useModalIsolationLock(Boolean(sheetEl));

  const scrollContainerRef = useCallback((node: HTMLElement | null) => {
    setSheetEl(node);
    if (node) {
      // Reset visual drag state cleanly whenever a modal mounts
      dragYRef.current = 0;
      setDragY(0);
      setIsDragging(false);
      setIsClosing(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!sheetEl) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || isClosing) return;
      const touch = e.touches[0];
      const rect = sheetEl.getBoundingClientRect();
      const fromTopHandle = touch.clientY - rect.top <= 48;

      if (!fromTopHandle && isScrollableAncestorScrolled(e.target, sheetEl)) {
        startPointRef.current = null;
        return;
      }

      axisLockRef.current = null;
      startPointRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
        fromHandle: fromTopHandle,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      const start = startPointRef.current;
      if (!start || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (!axisLockRef.current) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15 || (Math.abs(dx) > Math.abs(dy) && isHorizontalCarouselTarget(e.target, sheetEl))) {
          axisLockRef.current = 'x';
          startPointRef.current = null;
          return;
        }
        if (dy < 0) {
          // User is scrolling content upward -> release to native browser scroll
          startPointRef.current = null;
          dragYRef.current = 0;
          setIsDragging(false);
          setDragY(0);
          return;
        }
        if (!start.fromHandle && isScrollableAncestorScrolled(e.target, sheetEl)) {
          startPointRef.current = null;
          return;
        }
        axisLockRef.current = 'y';
      }

      if (axisLockRef.current !== 'y') return;

      if (dy <= 0) {
        dragYRef.current = 0;
        setDragY(0);
        return;
      }

      // Prevent native pull-to-refresh / overscroll bounce fighting 1:1 drag
      if (e.cancelable) {
        e.preventDefault();
      }

      const clamped = Math.min(dy, 420);
      dragYRef.current = clamped;
      setIsDragging(true);
      setDragY(clamped);
    };

    const handleTouchEnd = () => {
      const start = startPointRef.current;
      startPointRef.current = null;
      axisLockRef.current = null;

      if (!start) return;

      const currentDrag = dragYRef.current;
      const elapsed = Math.max(1, Date.now() - start.time);
      const velocity = currentDrag / elapsed; // px/ms
      const shouldClose = currentDrag > thresholdPx || (velocity > 0.36 && currentDrag > 24);

      setIsDragging(false);

      if (shouldClose) {
        setIsClosing(true);
        dragYRef.current = 0;
        closeTimerRef.current = window.setTimeout(() => {
          closeTimerRef.current = null;
          setIsClosing(false);
          setDragY(0);
          onCloseRef.current();
        }, 185);
      } else {
        dragYRef.current = 0;
        setDragY(0);
      }
    };

    sheetEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    sheetEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    sheetEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    sheetEl.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      sheetEl.removeEventListener('touchstart', handleTouchStart);
      sheetEl.removeEventListener('touchmove', handleTouchMove);
      sheetEl.removeEventListener('touchend', handleTouchEnd);
      sheetEl.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [sheetEl, thresholdPx, isClosing]);

  const sheetStyle: React.CSSProperties = isClosing
    ? {
        animation: 'none',
        transform: 'translate3d(0, 100%, 0)',
        opacity: 0.25,
        transition: 'transform 0.19s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.19s ease-out',
        willChange: 'transform, opacity',
      }
    : dragY > 0 || isDragging
    ? {
        animation: 'none',
        transform: `translate3d(0, ${dragY}px, 0)`,
        transition: isDragging ? 'none' : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
      }
    : {
        transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
      };

  return {
    scrollContainerRef,
    sheetStyle,
    touchHandlers: {} as {
      onTouchStart?: (e: React.TouchEvent) => void;
      onTouchMove?: (e: React.TouchEvent) => void;
      onTouchEnd?: (e: React.TouchEvent) => void;
      onTouchCancel?: (e: React.TouchEvent) => void;
    },
  };
}
