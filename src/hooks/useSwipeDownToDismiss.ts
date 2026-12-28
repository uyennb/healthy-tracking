import React, { useRef, useState } from 'react';

interface UseSwipeDownToDismissOptions {
  onClose: () => void;
  thresholdPx?: number;
}

/**
 * Enables iOS-style downward drag on modal sheets when their scroll container is at top (scrollTop <= 0).
 */
export function useSwipeDownToDismiss({
  onClose,
  thresholdPx = 85,
}: UseSwipeDownToDismissOptions) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const scroller = scrollContainerRef.current;
    if (scroller && scroller.scrollTop > 2) {
      startYRef.current = null;
      return;
    }
    startYRef.current = e.touches[0].clientY;
    startTimeRef.current = Date.now();
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null || e.touches.length !== 1) return;
    const scroller = scrollContainerRef.current;
    if (scroller && scroller.scrollTop > 2) {
      startYRef.current = null;
      setDragY(0);
      setIsDragging(false);
      return;
    }

    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 6) {
      setIsDragging(true);
      setDragY(Math.min(delta, 320));
    } else if (delta < -6) {
      // User is scrolling content upward
      startYRef.current = null;
      setDragY(0);
      setIsDragging(false);
    }
  };

  const onTouchEnd = () => {
    if (startYRef.current === null) return;
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = dragY / elapsed;
    const shouldClose = dragY > thresholdPx || (velocity > 0.45 && dragY > 28);

    startYRef.current = null;
    setIsDragging(false);
    setDragY(0);

    if (shouldClose) {
      onClose();
    }
  };

  const sheetStyle: React.CSSProperties = {
    transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
    transition: isDragging ? 'none' : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
  };

  return {
    scrollContainerRef,
    sheetStyle,
    touchHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: onTouchEnd,
    },
  };
}
