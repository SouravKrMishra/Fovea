import { useCallback, useEffect, useRef, useState } from 'react';

interface UsePullToRefreshGuardOptions {
  /** Only guard while actively inside or reconnecting to a call */
  enabled: boolean;
  /** Optional cleanup (e.g. leaveRoom) run right before reloading */
  onBeforeRefresh?: () => Promise<void> | void;
}

interface UsePullToRefreshGuardResult {
  /** Visual pull distance in px (0 when idle) */
  pullDistance: number;
  /** 0..1 progress toward triggering the confirmation popup */
  pullProgress: number;
  /** True once pulled past the trigger threshold */
  isThresholdReached: boolean;
  /** True while the confirmation modal should be shown */
  confirmOpen: boolean;
  /** True while disconnecting and reloading */
  isRefreshing: boolean;
  cancelRefresh: () => void;
  confirmRefresh: () => Promise<void>;
}

const DEADZONE_PX = 40;
const DAMPING = 0.45;
const TRIGGER_DISTANCE_PX = 125;
const MAX_VISUAL_PULL_PX = 155;

function isInsideIgnoredOrScrolledArea(target: EventTarget | null): boolean {
  if(document.fullscreenElement) return true;
  if (!(target instanceof Element)) return false;

  // Never trigger from dialogs, bottom sheets, rosters, or form controls
  if (
    target.closest(
      '[data-no-pull-refresh="true"], [role="dialog"], [role="alertdialog"], aside, select, input, textarea',
    )
  ) {
    return true;
  }

  // If the touch starts inside a scrollable element that isn't at the very top, let it scroll
  let el: Element | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const canScrollY =
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 1;

    if (canScrollY && el.scrollTop > 0) {
      return true;
    }
    el = el.parentElement;
  }

  return window.scrollY > 0;
}

export function usePullToRefreshGuard({
  enabled,
  onBeforeRefresh,
}: UsePullToRefreshGuardOptions): UsePullToRefreshGuardResult {
  const [pullDistance, setPullDistance] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const allowNativeReloadRef = useRef(false);
  const confirmOpenRef = useRef(false);
  const pullDistanceRef = useRef(0);

  const touchStartYRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const isTrackingPullRef = useRef(false);

  useEffect(() => {
    confirmOpenRef.current = confirmOpen;
  }, [confirmOpen]);

  // 1. Disable native browser pull-to-refresh while inside the conference room
  useEffect(() => {
    if (!enabled) return;

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverscroll = html.style.overscrollBehaviorY;
    const prevBodyOverscroll = body.style.overscrollBehaviorY;

    html.style.overscrollBehaviorY = 'none';
    body.style.overscrollBehaviorY = 'none';

    return () => {
      html.style.overscrollBehaviorY = prevHtmlOverscroll;
      body.style.overscrollBehaviorY = prevBodyOverscroll;
    };
  }, [enabled]);

  // 2. Intercept touch pull-down gesture on mobile
  useEffect(() => {
    if (!enabled) {
      setPullDistance(0);
      pullDistanceRef.current = 0;
      return;
    }

    const resetTouch = () => {
      touchStartYRef.current = null;
      touchStartXRef.current = null;
      isTrackingPullRef.current = false;
      pullDistanceRef.current = 0;
      setPullDistance(0);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (confirmOpenRef.current || e.touches.length !== 1) {
        resetTouch();
        return;
      }

      if (isInsideIgnoredOrScrolledArea(e.target)) {
        resetTouch();
        return;
      }

      touchStartYRef.current = e.touches[0].clientY;
      touchStartXRef.current = e.touches[0].clientX;
      isTrackingPullRef.current = true;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (
        !isTrackingPullRef.current ||
        touchStartYRef.current === null ||
        touchStartXRef.current === null ||
        e.touches.length !== 1
      ) {
        return;
      }

      const dy = e.touches[0].clientY - touchStartYRef.current;
      const dx = e.touches[0].clientX - touchStartXRef.current;

      // Cancel if swiping upward or mostly horizontally (e.g., scrolling a filmstrip)
      if (dy <= 0 || Math.abs(dx) > dy * 0.9) {
        if (pullDistanceRef.current > 0) {
          pullDistanceRef.current = 0;
          setPullDistance(0);
        }
        if (dy < -10 || Math.abs(dx) > 18) {
          isTrackingPullRef.current = false;
        }
        return;
      }

      if (dy > DEADZONE_PX) {
        if (e.cancelable) {
          e.preventDefault();
        }
        const damped = Math.min(MAX_VISUAL_PULL_PX, (dy - DEADZONE_PX) * DAMPING);
        pullDistanceRef.current = damped;
        setPullDistance(damped);
      }
    };

    const handleTouchEnd = () => {
      const shouldPrompt = pullDistanceRef.current >= TRIGGER_DISTANCE_PX;
      resetTouch();
      if (shouldPrompt) {
        setConfirmOpen(true);
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', resetTouch, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', resetTouch);
    };
  }, [enabled]);

  // 3. Desktop keyboard reload intercept (F5 / Ctrl+R / Cmd+R) + browser reload safety net
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const isReloadShortcut =
        e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r');

      if (!isReloadShortcut) return;
      e.preventDefault();
      setConfirmOpen(true);
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (allowNativeReloadRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [enabled]);

  const cancelRefresh = useCallback(() => {
    if (isRefreshing) return;
    setConfirmOpen(false);
  }, [isRefreshing]);

  const confirmRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    allowNativeReloadRef.current = true;

    try {
      if (onBeforeRefresh) {
        // Disconnect cleanly, but cap wait so reload never stalls
        await Promise.race([
          Promise.resolve(onBeforeRefresh()),
          new Promise<void>((resolve) => window.setTimeout(resolve, 600)),
        ]);
      }
    } finally {
      window.location.reload();
    }
  }, [isRefreshing, onBeforeRefresh]);

  return {
    pullDistance,
    pullProgress: Math.min(1, pullDistance / TRIGGER_DISTANCE_PX),
    isThresholdReached: pullDistance >= TRIGGER_DISTANCE_PX,
    confirmOpen,
    isRefreshing,
    cancelRefresh,
    confirmRefresh,
  };
}