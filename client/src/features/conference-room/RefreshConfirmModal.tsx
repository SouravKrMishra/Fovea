import { useEffect } from 'react';
import { Loader2, RefreshCw, ShieldAlert } from 'lucide-react';

interface RefreshConfirmModalProps {
  roomCode: string;
  pullDistance: number;
  pullProgress: number;
  isThresholdReached: boolean;
  open: boolean;
  isRefreshing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function RefreshConfirmModal({
  roomCode,
  pullDistance,
  pullProgress,
  isThresholdReached,
  open,
  isRefreshing,
  onCancel,
  onConfirm,
}: RefreshConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRefreshing) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isRefreshing, onCancel]);

  return (
    <>
      {/* Subtle Top Pull-Down Indicator Pill */}
      {pullDistance > 2 && !open && (
        <div
          className="pointer-events-none fixed top-0 inset-x-0 z-50 flex justify-center"
          style={{
            transform: `translateY(${Math.round(pullDistance * 0.85)}px)`,
            opacity: Math.min(1, pullProgress * 1.4),
          }}
        >
          <div
            className={`inline-flex items-center gap-2 rounded-full backdrop-blur-xl border px-3.5 py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] transition-colors duration-150 ${
              isThresholdReached
                ? 'bg-[#1D1513]/95 border-vermilion/45 text-alabaster'
                : 'bg-[#181816]/90 border-white/12 text-zinc-300'
            }`}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 transition-colors ${
                isThresholdReached ? 'text-vermilion' : 'text-zinc-400'
              }`}
              style={{
                transform: `translateY(${Math.min(84, Math.round(pullDistance * 0.55))}px)`,
                opacity: Math.min(1, pullProgress * 1.4),
              }}
            />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
              {isThresholdReached ? 'Release to confirm refresh' : 'Pull to refresh'}
            </span>
          </div>
        </div>
      )}

      {/* Confirmation Popup */}
      {open && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="refresh-confirm-title"
          aria-describedby="refresh-confirm-desc"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-3.5 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-6"
          onClick={onCancel}
        >
          <div
            className="w-full max-w-sm rounded-[28px] bg-[#161614] border border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.85)] p-6 sm:p-7 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header & Optical Icon */}
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-vermilion/12 border border-vermilion/30 text-vermilion">
                <ShieldAlert className="w-5 h-5" />
              </div>

              <div className="min-w-0 space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vermilion font-medium">
                  Active Studio · {roomCode}
                </p>
                <h2
                  id="refresh-confirm-title"
                  className="font-serif text-[28px] leading-tight text-alabaster"
                >
                  Refresh this page?
                </h2>
              </div>
            </div>

            <p
              id="refresh-confirm-desc"
              className="text-sm leading-relaxed text-zinc-400"
            >
              You’re currently connected to this call. Reloading will temporarily
              disconnect your camera and microphone from room{' '}
              <span className="font-mono text-xs tracking-wider text-alabaster">
                {roomCode}
              </span>
              .
            </p>

            {/* Actions (Safe Option Highlighted First) */}
            <div className="flex flex-col sm:flex-row-reverse gap-2.5 pt-1">
              <button
                type="button"
                onClick={onCancel}
                disabled={isRefreshing}
                autoFocus
                className="flex-1 inline-flex items-center justify-center rounded-2xl bg-alabaster hover:bg-white disabled:opacity-60 text-ink px-4 py-3 text-sm font-semibold transition active:scale-[0.98] cursor-pointer"
              >
                Stay in Call
              </button>

              <button
                type="button"
                onClick={onConfirm}
                disabled={isRefreshing}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-vermilion/14 hover:bg-vermilion/22 border border-vermilion/35 disabled:opacity-60 text-vermilion px-4 py-3 text-sm font-semibold transition active:scale-[0.98] cursor-pointer"
              >
                {isRefreshing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Refreshing…
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Refresh Page
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}