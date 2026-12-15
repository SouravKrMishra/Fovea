import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Layers,
  Loader2,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { ApiError, checkRoom, createRoom } from '../../lib/api';
import { HowItWorksModal } from './HowItWorksModal';
import { ShowcasePreview } from './ShowcasePreview';

const SPECS = [
  {
    icon: Layers,
    label: '2K VP9 Simulcast',
    detail: 'Adaptive layers keep 10-person grids smooth while pinned tiles stay razor sharp.',
  },
  {
    icon: Users,
    label: 'Intimate 10-User Rooms',
    detail: 'Built for small teams, critiques, and study groups—never bloated webinar lobbies.',
  },
  {
    icon: ShieldCheck,
    label: 'Zero Login Friction',
    detail: 'Share a 6-character code, verify your camera and speaker in Prep, and step in.',
  },
];

export function HomePage() {
  const navigate = useNavigate();

  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  const triggerError = (message: string) => {
    setError(message);
    setShakeKey((k) => k + 1);
  };

  const handleCreateRoom = async () => {
    setError(null);
    setIsCreating(true);
    try {
      const { roomCode } = await createRoom();
      setCreatedCode(roomCode);
      setCopied(false);
    } catch (err) {
      triggerError(
        err instanceof ApiError
          ? err.message
          : 'Could not reach the server. Check that your backend is running.',
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopyCreatedCode = async () => {
    if (!createdCode) return;
    try {
      await navigator.clipboard.writeText(createdCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleJoinRoom = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalized = roomCodeInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
      triggerError('Enter a valid 6-character alphanumeric room code.');
      return;
    }

    setIsJoining(true);
    try {
      await checkRoom(normalized);
      navigate(`/prep/${normalized}`);
    } catch (err) {
      triggerError(
        err instanceof ApiError
          ? err.message
          : 'Could not verify room code. Check your server connection.',
      );
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-alabaster text-ink flex flex-col">
      {/* Top Navigation */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-ink text-alabaster">
            <span className="h-2.5 w-2.5 rounded-full bg-vermilion" />
          </div>
          <span className="font-serif text-2xl tracking-tight text-ink">Fovea</span>
        </div>

        <nav className="flex items-center gap-3 sm:gap-5">
          <span className="hidden sm:inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            SFU 2K Ready
          </span>
          <button
            type="button"
            onClick={() => setHowItWorksOpen(true)}
            className="rounded-full bg-surface border border-hairline hover:border-ink/30 px-4 py-2 text-xs font-medium text-ink transition cursor-pointer"
          >
            How It Works
          </button>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-20 space-y-14 sm:space-y-16">
        {/* Editorial Hero + Unified Action Console */}
        <section className="max-w-3xl mx-auto text-center space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full bg-surface border border-hairline px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
            Uncompressed Clarity · Up to 10 People
          </div>

          <h1 className="font-serif text-5xl sm:text-6xl md:text-[68px] leading-[1.02] tracking-tight text-ink">
            Video calls built for{' '}
            <span className="italic text-vermilion">optical clarity</span>, not crowds.
          </h1>

          <p className="text-sm sm:text-base text-muted max-w-xl mx-auto leading-relaxed">
            Spin up a private 6-character studio room in a second. Test your lens, mic, and
            speakers in the Prep Room before anyone sees you.
          </p>

          {/* Unified Room Command Bar */}
          <div
            key={shakeKey}
            className={`max-w-2xl mx-auto rounded-3xl bg-surface border border-hairline shadow-[0_14px_40px_-18px_rgba(20,20,19,0.14)] p-3 sm:p-3.5 space-y-3 ${
              error ? 'animate-fovea-shake border-vermilion/40' : ''
            }`}
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* Primary: Create Room */}
              <button
                type="button"
                onClick={handleCreateRoom}
                disabled={isCreating || isJoining}
                className="sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl bg-ink hover:bg-ink/90 disabled:opacity-50 text-white px-5 py-3.5 text-sm font-medium transition cursor-pointer"
              >
                {isCreating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                New Room
              </button>

              <div className="hidden sm:block h-7 w-px bg-hairline mx-0.5" />

              {/* Secondary: Join with 6-Char Code */}
              <form
                onSubmit={handleJoinRoom}
                className="flex-1 flex items-center gap-2 rounded-2xl bg-alabaster border border-hairline focus-within:border-ink/40 px-3 py-1.5 transition"
              >
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => {
                    const cleaned = e.target.value
                      .replace(/[^a-zA-Z0-9]/g, '')
                      .toUpperCase();
                    setRoomCodeInput(cleaned.slice(0, 6));
                    if (error) setError(null);
                  }}
                  placeholder="Enter 6-char code"
                  maxLength={6}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="6-character room code"
                  className="w-full min-w-0 bg-transparent px-2 py-2 font-mono text-sm sm:text-base tracking-[0.22em] text-ink placeholder:font-sans placeholder:tracking-normal placeholder:text-muted/70 focus:outline-none uppercase"
                />

                <button
                  type="submit"
                  disabled={isCreating || isJoining || roomCodeInput.length !== 6}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-vermilion hover:bg-vermilion/90 disabled:bg-hairline disabled:text-muted text-white px-4 py-2 text-xs sm:text-sm font-medium transition cursor-pointer disabled:cursor-not-allowed"
                >
                  {isJoining ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      Join
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Inline Created Room Ticket */}
            {createdCode && (
              <div className="rounded-2xl bg-alabaster border border-hairline px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                      Room Created · Ready for Prep
                    </p>
                    <p className="font-mono text-lg font-semibold tracking-[0.22em] text-ink">
                      {createdCode}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCreatedCode}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-surface border border-hairline hover:border-ink/30 px-3 py-2 text-xs font-medium text-ink transition cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-muted" />
                        Copy Code
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/prep/${createdCode}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion hover:bg-vermilion/90 text-white px-4 py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    Enter Prep Room
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Inline Validation / Server Error */}
            {error && (
              <div
                role="alert"
                className="flex items-center justify-center gap-2 rounded-xl bg-vermilion/8 border border-vermilion/25 px-3.5 py-2 text-xs sm:text-sm text-vermilion"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </section>

        {/* Interactive Two-Mode Obsidian Hardware Showcase */}
        <ShowcasePreview activeCode={createdCode} />

        {/* Architectural Specs Strip */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {SPECS.map((spec) => {
            const Icon = spec.icon;
            return (
              <div
                key={spec.label}
                className="rounded-2xl bg-surface border border-hairline p-5 space-y-2.5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-alabaster border border-hairline text-ink">
                  <Icon className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-semibold text-ink">{spec.label}</h2>
                <p className="text-xs leading-relaxed text-muted">{spec.detail}</p>
              </div>
            );
          })}
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-hairline py-6 px-5 sm:px-8">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span className="font-serif text-base text-ink">Fovea</span>
          <span className="font-mono text-[11px]">
            No accounts · 6-char rooms · 2K VP9 SFU
          </span>
        </div>
      </footer>

      <HowItWorksModal
        open={howItWorksOpen}
        onClose={() => setHowItWorksOpen(false)}
      />
    </div>
  );
}