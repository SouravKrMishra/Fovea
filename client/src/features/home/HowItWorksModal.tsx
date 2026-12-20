import { useEffect } from 'react';
import { ArrowRight, KeyRound, SlidersHorizontal, Video, X } from 'lucide-react';

interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    step: '01',
    route: '/',
    title: 'Generate or Enter a 6-Character Code',
    description:
      'No accounts or passwords. Create a typo-resistant room code in one click or paste an existing code to verify the room.',
    icon: KeyRound,
  },
  {
    step: '02',
    route: '/prep/:code',
    title: 'Check Optics & Audio in the Prep Room',
    description:
      'Verify live camera capture, switch front/rear lenses with automatic orientation, test your output speaker, and set your display name.',
    icon: SlidersHorizontal,
  },
  {
    step: '03',
    route: '/room/:code',
    title: 'Join the 10-Person Studio Stage',
    description:
      'Adaptive streaming keeps every tile fluid while upgrading pinned speakers and fullscreen screen shares up to 2K.',
    icon: Video,
  },
];

export function HowItWorksModal({ open, onClose }: HowItWorksModalProps) {
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/45 backdrop-blur-xs p-2.5 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
    >
      <div
        className="w-full max-w-lg sm:max-w-xl max-h-[88dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden rounded-[26px] sm:rounded-3xl bg-surface border border-hairline shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 pt-5 pb-3.5 sm:px-7 sm:pt-7 sm:pb-4 border-b border-hairline/70">
          <div className="min-w-0">
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-vermilion font-medium">
              Three-Stage Architecture
            </p>
            <h2
              id="how-it-works-title"
              className="font-serif text-2xl sm:text-4xl text-ink mt-0.5 leading-tight"
            >
              From code to studio stage
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline text-muted hover:text-ink hover:bg-alabaster transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Steps Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-7 sm:py-5 space-y-2.5 sm:space-y-3">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl bg-alabaster border border-hairline p-3.5 sm:p-4 flex items-start gap-3 sm:gap-4"
              >
                <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-surface border border-hairline text-ink">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-[11px] text-vermilion font-semibold">
                      {item.step}
                    </span>
                    <h3 className="text-sm font-semibold text-ink leading-snug">
                      {item.title}
                    </h3>
                    <span className="font-mono text-[10px] sm:text-[11px] text-muted bg-surface border border-hairline rounded-md px-1.5 py-0.5">
                      {item.route}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-7 sm:py-4 border-t border-hairline bg-surface">
          <span className="font-mono text-[11px] sm:text-xs text-muted truncate">
            Up to 2K · Max 10 Participants
          </span>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-ink hover:bg-ink/90 text-white px-4 py-2 text-xs font-medium transition cursor-pointer"
          >
            Got it
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}