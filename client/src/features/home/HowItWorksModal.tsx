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
      'Verify live 2K capture, switch front/rear cameras with automatic orientation, test your exact output speaker, and set your display name.',
    icon: SlidersHorizontal,
  },
  {
    step: '03',
    route: '/room/:code',
    title: 'Join the 10-Person Studio Stage',
    description:
      'Adaptive simulcast keeps every tile fluid while upgrading pinned speakers or fullscreen screen shares to full 2K.',
    icon: Video,
  },
];

export function HowItWorksModal({ open, onClose }: HowItWorksModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-surface border border-hairline shadow-2xl p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-vermilion font-medium">
              Three-Stage Architecture
            </p>
            <h2
              id="how-it-works-title"
              className="font-serif text-3xl sm:text-4xl text-ink mt-1 leading-tight"
            >
              From code to 2K stage
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-muted hover:text-ink hover:bg-alabaster transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl bg-alabaster border border-hairline p-4 flex items-start gap-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface border border-hairline text-ink">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-vermilion font-semibold">
                      {item.step}
                    </span>
                    <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                    <span className="font-mono text-[11px] text-muted bg-surface border border-hairline rounded-md px-1.5 py-0.5">
                      {item.route}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-hairline">
          <span className="font-mono text-xs text-muted">
            VP9 Simulcast · Max 10 Participants
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full bg-ink hover:bg-ink/90 text-white px-4 py-2 text-xs font-medium transition cursor-pointer"
          >
            Got it
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}