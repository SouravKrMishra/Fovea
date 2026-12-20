import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';

type FullscreenDiv = HTMLDivElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'portrait' | 'natural') => Promise<void>;
  unlock?: () => void;
};

export type FullscreenOrientation = 'portrait' | 'landscape';

interface UseFullscreenPlayerOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  enabled: boolean;
  autoHideMs?: number;
}

function getPhysicalOrientation(): FullscreenOrientation {
  if (typeof window === 'undefined') return 'landscape';
  return window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait';
}

export function useFullscreenPlayer({
  containerRef,
  enabled,
  autoHideMs = 2500,
}: UseFullscreenPlayerOptions) {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const [physicalOrientation, setPhysicalOrientation] =
    useState<FullscreenOrientation>(getPhysicalOrientation);
  const [isCssRotated, setIsCssRotated] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const hideTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const isFullscreen = isNativeFullscreen || isPseudoFullscreen;

  const effectiveOrientation: FullscreenOrientation = isCssRotated
    ? physicalOrientation === 'landscape'
      ? 'portrait'
      : 'landscape'
    : physicalOrientation;

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, autoHideMs);
  }, [autoHideMs, clearHideTimer]);

  const keepControlsAlive = useCallback(() => {
    setControlsVisible(true);
    if (isFullscreen) {
      scheduleHide();
    }
  }, [isFullscreen, scheduleHide]);

  const unlockOrientation = useCallback(() => {
    setIsCssRotated(false);
    const orientation = window.screen?.orientation as LockableScreenOrientation | undefined;
    try {
      orientation?.unlock?.();
    } catch {
      // Orientation unlock unsupported on this browser
    }
  }, []);

  // Track native fullscreen changes (Esc key / browser back)
  useEffect(() => {
    const doc = document as FullscreenDoc;
    const handleFullscreenChange = () => {
      const activeEl = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      const active = activeEl === containerRef.current;
      setIsNativeFullscreen(active);
      if (!active) {
        unlockOrientation();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, [containerRef, unlockOrientation]);

  // Keep physical orientation synced on device rotation or resize
  useEffect(() => {
    if (!isFullscreen) return;

    const syncOrientation = () => {
      setPhysicalOrientation(getPhysicalOrientation());
    };

    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.screen?.orientation?.addEventListener?.('change', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.screen?.orientation?.removeEventListener?.('change', syncOrientation);
    };
  }, [isFullscreen]);

  // Auto-hide controls & wake on keyboard input while in fullscreen
  useEffect(() => {
    if (!isFullscreen) {
      clearHideTimer();
      setControlsVisible(true);
      return;
    }

    setControlsVisible(true);
    scheduleHide();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isPseudoFullscreen) {
        setIsPseudoFullscreen(false);
        unlockOrientation();
        return;
      }
      keepControlsAlive();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearHideTimer();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen, isPseudoFullscreen, clearHideTimer, scheduleHide, keepControlsAlive, unlockOrientation]);

  // Exit fullscreen automatically if the screen share ends
  useEffect(() => {
    if (enabled || !isFullscreen) return;

    const doc = document as FullscreenDoc;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      void doc.exitFullscreen?.();
      void doc.webkitExitFullscreen?.();
    }
    setIsPseudoFullscreen(false);
    unlockOrientation();
  }, [enabled, isFullscreen, unlockOrientation]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearHideTimer();
      unlockOrientation();
    };
  }, [clearHideTimer, unlockOrientation]);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current as FullscreenDiv | null;
    const doc = document as FullscreenDoc;

    try {
      if (isPseudoFullscreen) {
        setIsPseudoFullscreen(false);
        unlockOrientation();
        return;
      }

      const currentFs = doc.fullscreenElement ?? doc.webkitFullscreenElement;
      if (currentFs) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        unlockOrientation();
        return;
      }

      if (container?.requestFullscreen) {
        await container.requestFullscreen();
      } else if (container?.webkitRequestFullscreen) {
        await container.webkitRequestFullscreen();
      } else {
        // iPhone Safari fallback: full-viewport layer so Rotate & auto-hide controls work
        setIsPseudoFullscreen(true);
      }
    } catch {
      // Fallback to viewport fullscreen if native requestFullscreen is blocked
      setIsPseudoFullscreen((prev) => {
        if (prev) unlockOrientation();
        return !prev;
      });
    }
  }, [containerRef, isPseudoFullscreen, unlockOrientation]);

  const toggleOrientation = useCallback(async () => {
    if (!isFullscreen) return;
    keepControlsAlive();

    const target: FullscreenOrientation =
      effectiveOrientation === 'landscape' ? 'portrait' : 'landscape';

    const orientation = window.screen?.orientation as LockableScreenOrientation | undefined;

    // 1. Try native OS screen orientation lock (works in fullscreen on Android Chrome/Edge/Firefox)
    if (orientation?.lock && isNativeFullscreen) {
      try {
        await orientation.lock(target);
        setIsCssRotated(false);
        setPhysicalOrientation(target);
        return;
      } catch {
        // Fall through to CSS 90° rotation (iOS Safari, desktop, or OS-locked phones)
      }
    }

    // 2. Fallback: rotate viewport cleanly via CSS
    const currentPhysical = getPhysicalOrientation();
    setPhysicalOrientation(currentPhysical);
    setIsCssRotated(target !== currentPhysical);
  }, [effectiveOrientation, isFullscreen, isNativeFullscreen, keepControlsAlive]);

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (!isFullscreen || e.pointerType === 'touch') return;
      keepControlsAlive();
    },
    [isFullscreen, keepControlsAlive],
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (!isFullscreen) return;
      if (e.pointerType === 'touch') {
        touchStartRef.current = { x: e.clientX, y: e.clientY };
      } else {
        keepControlsAlive();
      }
    },
    [isFullscreen, keepControlsAlive],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (!isFullscreen || e.pointerType !== 'touch' || !touchStartRef.current) return;

      const dx = Math.abs(e.clientX - touchStartRef.current.x);
      const dy = Math.abs(e.clientY - touchStartRef.current.y);
      touchStartRef.current = null;

      // Ignore drags/swipes; toggle controls cleanly on a simple tap
      if (dx > 10 || dy > 10) return;

      if (controlsVisible) {
        clearHideTimer();
        setControlsVisible(false);
      } else {
        keepControlsAlive();
      }
    },
    [isFullscreen, controlsVisible, clearHideTimer, keepControlsAlive],
  );

  return {
    isFullscreen,
    isPseudoFullscreen,
    isCssRotated,
    effectiveOrientation,
    controlsVisible,
    toggleFullscreen,
    toggleOrientation,
    keepControlsAlive,
    handlePointerMove,
    handlePointerDown,
    handlePointerUp,
  };
}