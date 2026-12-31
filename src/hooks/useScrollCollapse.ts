import { useEffect, useRef } from 'react';

export interface UseScrollCollapseOptions {
  /** Scroll container ref; defaults to window when omitted */
  scrollTargetRef?: React.RefObject<HTMLElement | null>;
  /** Scroll distance (CSS px) to reach full collapse progress 1 (default: 64) */
  collapseDistance?: number;
  /** Enable/disable listener (e.g. closed modal) */
  active?: boolean;
  /** Re-sync immediately when key changes (e.g. active tab or filter) */
  syncKey?: string | number | boolean | null;
}

/**
 * High-frequency, zero-rerender scroll progress driver using a passive listener +
 * requestAnimationFrame. Writes normalized `--nf-scroll-p` (`0..1`) onto `targetRef`
 * for continuous, reversible header collapsing & fade scrims while respecting
 * `prefers-reduced-motion`.
 */
export function useScrollCollapse<T extends HTMLElement = HTMLDivElement>({
  scrollTargetRef,
  collapseDistance = 64,
  active = true,
  syncKey,
}: UseScrollCollapseOptions = {}) {
  const headerRef = useRef<T | null>(null);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    const headerEl = headerRef.current;
    if (!headerEl) return;

    const containerEl = scrollTargetRef?.current ?? null;
    if (scrollTargetRef && !containerEl) return;

    let rafId: number | null = null;
    const distance = Math.max(16, collapseDistance);

    const readScrollTop = (): number => {
      if (containerEl) return containerEl.scrollTop;
      return window.scrollY || document.documentElement.scrollTop || 0;
    };

    const applyProgress = () => {
      rafId = null;
      const y = Math.max(0, readScrollTop());
      const progress = Math.min(1, y / distance);
      headerEl.style.setProperty('--nf-scroll-p', progress.toFixed(4));
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyProgress);
    };

    // Sync initial scroll position cleanly
    applyProgress();

    const target: EventTarget = containerEl || window;
    target.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      target.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [active, collapseDistance, scrollTargetRef, syncKey]);

  return headerRef;
}
