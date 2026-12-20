import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BrandLogo } from '../../components/ui/BrandLogo'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Copy,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  SlidersHorizontal,
  User,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { useMediaSettings } from '../../context/MediaSettingsContext';
import { useMediaDevices } from '../../hooks/useMediaDevices';
import { ApiError, checkRoom } from '../../lib/api';
import { isRearCameraTrack } from '../../lib/media';
import { usePreviewStream } from './usePreviewStream';
import { useSpeakerTest } from './useSpeakerTest';

export function PrepRoomPage() {
  const { roomCode: rawCode } = useParams();
  const roomCode = (rawCode ?? '').trim().toUpperCase();
  const navigate = useNavigate();

  const { settings, updateSettings } = useMediaSettings();
  const { cameras, microphones, speakers, refreshDevices } = useMediaDevices();
  const { isTesting, testError, playTestSound, stopTestSound } = useSpeakerTest();

  const [roomStatus, setRoomStatus] = useState<'checking' | 'valid' | 'invalid'>('checking');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [devicesSheetOpen, setDevicesSheetOpen] = useState(false);
  const [flipRotated, setFlipRotated] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    let active = true;

    async function verifyRoom() {
      if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
        setRoomStatus('invalid');
        setRoomError('Invalid room code format.');
        return;
      }

      setRoomStatus('checking');
      try {
        await checkRoom(roomCode);
        if (active) {
          setRoomStatus('valid');
          setRoomError(null);
        }
      } catch (err) {
        if (!active) return;
        setRoomStatus('invalid');
        setRoomError(
          err instanceof ApiError ? err.message : 'Could not verify room with server.',
        );
      }
    }

    void verifyRoom();
    return () => {
      active = false;
    };
  }, [roomCode]);

  const { videoStream, resolution, micLevel, mediaError } = usePreviewStream({
    camEnabled: roomStatus === 'valid' && settings.camEnabled,
    micEnabled: roomStatus === 'valid' && settings.micEnabled,
    videoDeviceId: settings.videoDeviceId,
    audioInputDeviceId: settings.audioInputDeviceId,
    onDevicesUnlocked: refreshDevices,
  });

  const isRearCamera = isRearCameraTrack(videoStream?.getVideoTracks()[0]);
  const canFlipCamera = cameras.length > 1;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = videoStream;
    return () => {
      el.srcObject = null;
    };
  }, [videoStream, settings.camEnabled]);

  useEffect(() => {
    if (!settings.videoDeviceId && cameras[0]?.deviceId) {
      updateSettings({ videoDeviceId: cameras[0].deviceId });
    }
  }, [cameras, settings.videoDeviceId, updateSettings]);

  useEffect(() => {
    if (!settings.audioInputDeviceId && microphones[0]?.deviceId) {
      updateSettings({ audioInputDeviceId: microphones[0].deviceId });
    }
  }, [microphones, settings.audioInputDeviceId, updateSettings]);

  useEffect(() => {
    if (!settings.audioOutputDeviceId && speakers[0]?.deviceId) {
      updateSettings({ audioOutputDeviceId: speakers[0].deviceId });
    }
  }, [speakers, settings.audioOutputDeviceId, updateSettings]);

  useEffect(() => {
    if (!devicesSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopTestSound();
        setDevicesSheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [devicesSheetOpen, stopTestSound]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleFlipCamera = () => {
    if (!settings.camEnabled || cameras.length < 2) return;
    const currentIndex = cameras.findIndex(
      (c) => c.deviceId === settings.videoDeviceId,
    );
    const safeIndex = currentIndex === -1 ? 0 : currentIndex;
    const nextCamera = cameras[(safeIndex + 1) % cameras.length];
    if (!nextCamera?.deviceId) return;

    setFlipRotated((r) => !r);
    updateSettings({ videoDeviceId: nextCamera.deviceId });
  };

  const handleCloseSheet = () => {
    stopTestSound();
    setDevicesSheetOpen(false);
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    stopTestSound();
    navigate(`/room/${roomCode}`);
  };

  if (roomStatus === 'checking') {
    return (
      <main className="h-[100dvh] bg-alabaster text-ink flex items-center justify-center p-6">
        <div className="inline-flex items-center gap-3 rounded-full bg-surface border border-hairline px-5 py-3 shadow-xs">
          <Loader2 className="w-4 h-4 animate-spin text-vermilion" />
          <span className="font-mono text-xs uppercase tracking-[0.14em] text-muted">
            Verifying room <strong className="text-ink">{roomCode}</strong>
          </span>
        </div>
      </main>
    );
  }

  if (roomStatus === 'invalid') {
    return (
      <main className="h-[100dvh] bg-alabaster text-ink flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl bg-surface border border-hairline shadow-[0_20px_50px_-24px_rgba(20,20,19,0.18)] p-8 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-vermilion/10 border border-vermilion/20 text-vermilion">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
              Room {roomCode || 'Invalid'}
            </p>
            <h1 className="font-serif text-3xl text-ink">Room unavailable</h1>
            <p className="text-sm text-muted leading-relaxed">{roomError}</p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-ink hover:bg-ink/90 text-white px-5 py-2.5 text-sm font-medium transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Home
          </Link>
        </div>
      </main>
    );
  }

  const renderDeviceSelectors = (idPrefix: string) => (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-camera`}
          className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
        >
          <Camera className="w-3.5 h-3.5" />
          Camera
        </label>
        <select
          id={`${idPrefix}-camera`}
          value={settings.videoDeviceId}
          onChange={(e) => updateSettings({ videoDeviceId: e.target.value })}
          disabled={cameras.length === 0}
          className="w-full rounded-xl bg-alabaster border border-hairline focus:border-ink/50 focus:bg-surface focus:outline-none px-3.5 py-2.5 text-sm text-ink disabled:opacity-50 transition"
        >
          {cameras.length === 0 ? (
            <option value="">No cameras found</option>
          ) : (
            cameras.map((cam, idx) => (
              <option key={cam.deviceId || idx} value={cam.deviceId}>
                {cam.label || `Camera ${idx + 1}`}
              </option>
            ))
          )}
        </select>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-mic`}
          className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
        >
          <Mic className="w-3.5 h-3.5" />
          Microphone
        </label>
        <select
          id={`${idPrefix}-mic`}
          value={settings.audioInputDeviceId}
          onChange={(e) => updateSettings({ audioInputDeviceId: e.target.value })}
          disabled={microphones.length === 0}
          className="w-full rounded-xl bg-alabaster border border-hairline focus:border-ink/50 focus:bg-surface focus:outline-none px-3.5 py-2.5 text-sm text-ink disabled:opacity-50 transition"
        >
          {microphones.length === 0 ? (
            <option value="">No microphones found</option>
          ) : (
            microphones.map((mic, idx) => (
              <option key={mic.deviceId || idx} value={mic.deviceId}>
                {mic.label || `Microphone ${idx + 1}`}
              </option>
            ))
          )}
        </select>
      </div>

      {speakers.length > 0 && (
        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-speaker`}
            className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Speaker Output
          </label>

          <div className="flex items-center gap-2">
            <select
              id={`${idPrefix}-speaker`}
              value={settings.audioOutputDeviceId}
              onChange={(e) => {
                stopTestSound();
                updateSettings({ audioOutputDeviceId: e.target.value });
              }}
              className="flex-1 min-w-0 rounded-xl bg-alabaster border border-hairline focus:border-ink/50 focus:bg-surface focus:outline-none px-3.5 py-2.5 text-sm text-ink transition"
            >
              {speakers.map((spk, idx) => (
                <option key={spk.deviceId || idx} value={spk.deviceId}>
                  {spk.label || `Speaker ${idx + 1}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void playTestSound(settings.audioOutputDeviceId)}
              disabled={isTesting}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-alabaster hover:bg-hairline/60 disabled:opacity-70 border border-hairline px-3.5 py-2.5 text-xs font-semibold text-ink transition cursor-pointer"
            >
              <Volume2
                className={`w-3.5 h-3.5 ${
                  isTesting ? 'text-vermilion animate-pulse' : 'text-muted'
                }`}
              />
              {isTesting ? 'Playing' : 'Test'}
            </button>
          </div>

          {testError && <p className="text-xs text-vermilion">{testError}</p>}
        </div>
      )}
    </div>
  );

  return (
    <div className="h-[100dvh] lg:h-auto lg:min-h-screen bg-alabaster text-ink flex flex-col overflow-y-auto lg:overflow-visible">
      {/* Compact Top Bar on Mobile, Architectural Header on Desktop */}
      <header className="shrink-0 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-3 pb-2 lg:py-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 lg:gap-4 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 lg:px-3.5 rounded-full bg-surface border border-hairline hover:border-ink/30 text-xs font-medium text-ink transition shrink-0"
            aria-label="Return to home"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-muted" />
            <span className="hidden sm:inline">Home</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
          <BrandLogo size="md" />
            <span className="hidden sm:inline text-hairline">/</span>
            <span className="hidden sm:inline font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              Prep Room
            </span>
          </div>
        </div>

        {/* Copyable Room Code Pill */}
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-2 rounded-full bg-surface border border-hairline hover:border-ink/30 h-9 px-3 sm:px-4 text-xs transition cursor-pointer shadow-2xs shrink-0"
          title="Copy 6-character room code"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
          <span className="hidden sm:inline font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            Room
          </span>
          <span className="font-mono text-xs sm:text-sm font-semibold tracking-[0.18em] text-ink">
            {roomCode}
          </span>
          <span className="h-3.5 w-px bg-hairline" />
          {copied ? (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <Check className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Copied</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-muted">
              <Copy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Copy</span>
            </span>
          )}
        </button>
      </header>

      {/* Main Workspace: Single-Screen Mobile Viewfinder + Desktop 12-Col Split */}
      <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-1 pb-0 lg:py-6 flex flex-col lg:grid lg:grid-cols-12 lg:gap-8 lg:items-center">
        {/* Optical Monitor Section */}
        <section className="flex-1 min-h-[260px] flex flex-col lg:col-span-7 lg:block lg:space-y-4">
          <div className="flex-1 min-h-0 flex flex-col rounded-[26px] lg:rounded-[28px] bg-obsidian border border-zinc-800 shadow-[0_22px_55px_-22px_rgba(20,20,19,0.38)] overflow-hidden p-2.5 sm:p-3.5 gap-2.5">
            {/* Compact Top Telemetry Strip */}
            <div className="shrink-0 flex items-center justify-between gap-2 px-1.5 pt-0.5">
              <div className="flex items-center gap-2 font-mono text-[10px] sm:text-[11px] text-zinc-400 truncate">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    settings.camEnabled && videoStream
                      ? 'bg-emerald-400'
                      : 'bg-zinc-600'
                  }`}
                />
                <span className="truncate">
                  {resolution && settings.camEnabled
                    ? `${resolution.width}×${resolution.height}${
                        resolution.frameRate ? ` · ${resolution.frameRate}FPS` : ''
                      }`
                    : 'OPTICS STANDBY'}
                </span>
              </div>

              {settings.camEnabled && videoStream && (
                <span className="shrink-0 rounded-md bg-zinc-900 border border-zinc-800 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300">
                  {isRearCamera ? 'Rear · True' : 'Front'}
                </span>
              )}
            </div>

            {/* Uncropped Live Camera Viewport (Portrait-Native on Mobile, 16:9 on Desktop) */}
            <div className="relative flex-1 min-h-0 lg:flex-none lg:aspect-video w-full overflow-hidden rounded-[20px] lg:rounded-2xl bg-black border border-zinc-800/90">
              {settings.camEnabled && videoStream ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-contain bg-black ${
                    isRearCamera ? '' : '-scale-x-100'
                  }`}
                />
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_50%_35%,#22211E_0%,#121210_68%,#090908_100%)] text-zinc-500 px-6">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/[0.05] border border-white/10 text-zinc-300">
                    <VideoOff className="w-6 h-6" />
                  </div>
                  <div className="text-center space-y-1">
                    <p className="text-sm font-medium text-zinc-200">
                      Camera shutter closed
                    </p>
                    <p className="font-mono text-[11px] text-zinc-500">
                      Join audio-only or turn it on anytime
                    </p>
                  </div>
                </div>
              )}

              {/* Floating Studio Control Dock */}
              <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-obsidian/80 backdrop-blur-xl border border-white/12 p-1.5 shadow-[0_14px_35px_rgba(0,0,0,0.65)]">
                <button
                  type="button"
                  onClick={() => updateSettings({ micEnabled: !settings.micEnabled })}
                  className={`flex h-11 w-11 items-center justify-center rounded-full border transition active:scale-95 cursor-pointer ${
                    settings.micEnabled
                      ? 'bg-white/[0.08] border-white/12 hover:bg-white/[0.16] text-zinc-100'
                      : 'bg-vermilion border-vermilion hover:bg-vermilion/90 text-white'
                  }`}
                  aria-label={settings.micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                  title={settings.micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                >
                  {settings.micEnabled ? (
                    <Mic className="w-[18px] h-[18px]" />
                  ) : (
                    <MicOff className="w-[18px] h-[18px]" />
                  )}
                </button>

                {/* Camera Toggle + Smoothly Collapsible Mobile Flip Button */}
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => updateSettings({ camEnabled: !settings.camEnabled })}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border transition active:scale-95 cursor-pointer ${
                      settings.camEnabled
                        ? 'bg-white/[0.08] border-white/12 hover:bg-white/[0.16] text-zinc-100'
                        : 'bg-vermilion border-vermilion hover:bg-vermilion/90 text-white'
                    }`}
                    aria-label={settings.camEnabled ? 'Turn off camera' : 'Turn on camera'}
                    title={settings.camEnabled ? 'Turn off camera' : 'Turn on camera'}
                  >
                    {settings.camEnabled ? (
                      <Video className="w-[18px] h-[18px]" />
                    ) : (
                      <VideoOff className="w-[18px] h-[18px]" />
                    )}
                  </button>

                  {canFlipCamera && (
                    <div
                      className={`lg:hidden overflow-hidden transition-[width,margin,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        settings.camEnabled
                          ? 'w-11 ml-2 opacity-100 scale-100'
                          : 'w-0 ml-0 opacity-0 scale-75 pointer-events-none'
                      }`}
                      aria-hidden={!settings.camEnabled}
                    >
                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        tabIndex={settings.camEnabled ? 0 : -1}
                        className="flex h-11 w-11 items-center justify-center rounded-full border bg-white/[0.08] border-white/12 hover:bg-white/[0.16] text-zinc-100 transition active:scale-95 cursor-pointer"
                        aria-label="Flip front or rear camera"
                        title="Flip camera"
                      >
                        <RefreshCw
                          className={`w-[18px] h-[18px] transition-transform duration-300 ${
                            flipRotated ? 'rotate-180' : 'rotate-0'
                          }`}
                        />
                      </button>
                    </div>
                  )}
                </div>

                {/* Mobile Devices & Speaker Test Sheet Trigger */}
                <button
                  type="button"
                  onClick={() => setDevicesSheetOpen(true)}
                  className={`lg:hidden flex h-11 w-11 items-center justify-center rounded-full border transition active:scale-95 cursor-pointer ${
                    devicesSheetOpen
                      ? 'bg-alabaster border-alabaster text-ink'
                      : 'bg-white/[0.08] border-white/12 hover:bg-white/[0.16] text-zinc-100'
                  }`}
                  aria-label="Audio and video device settings"
                  title="Devices & speaker test"
                >
                  <SlidersHorizontal className="w-[18px] h-[18px]" />
                </button>
              </div>
            </div>

            {/* Slim Integrated Mic Level Bar */}
            <div className="shrink-0 rounded-xl bg-zinc-950/90 border border-zinc-800/90 px-3 py-2 flex items-center gap-2.5">
              {settings.micEnabled ? (
                <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <MicOff className="w-3.5 h-3.5 text-vermilion shrink-0" />
              )}
              <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-75"
                  style={{ width: `${settings.micEnabled ? micLevel : 0}%` }}
                />
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 w-14 text-right">
                {settings.micEnabled ? 'Mic live' : 'Muted'}
              </span>
            </div>
          </div>

          {mediaError && (
            <div className="mt-2.5 lg:mt-0 flex items-start gap-2 rounded-2xl bg-vermilion/8 border border-vermilion/25 px-3.5 py-2.5 text-xs sm:text-sm text-vermilion">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{mediaError}</span>
            </div>
          )}
        </section>

        {/* Bottom Thumb-Zone Join Dock (Mobile) / Editorial Config Card (Desktop) */}
        <form
          onSubmit={handleJoin}
          className="shrink-0 pt-3 pb-[calc(0.85rem+env(safe-area-inset-bottom))] lg:py-7 lg:px-7 lg:col-span-5 lg:rounded-3xl lg:bg-surface lg:border lg:border-hairline lg:shadow-[0_16px_44px_-22px_rgba(20,20,19,0.16)] space-y-2.5 lg:space-y-5"
        >
          {/* Desktop Editorial Intro */}
          <div className="hidden lg:block space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vermilion font-medium">
              Pre-Join Check
            </p>
            <h1 className="font-serif text-4xl text-ink leading-tight">
              Step into the studio
            </h1>
            <p className="text-sm text-muted">
              Verify your framing and audio before anyone sees or hears you.
            </p>
          </div>

          {/* Display Name Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="displayName"
              className="hidden lg:flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
            >
              <User className="w-3.5 h-3.5" />
              Display Name
            </label>
            <div className="relative flex items-center">
              <User className="lg:hidden pointer-events-none absolute left-3.5 w-4 h-4 text-muted" />
              <input
                id="displayName"
                type="text"
                value={settings.displayName}
                onChange={(e) => updateSettings({ displayName: e.target.value })}
                placeholder="Your display name (optional)"
                maxLength={40}
                className="w-full rounded-2xl lg:rounded-xl bg-surface lg:bg-alabaster border border-hairline focus:border-ink/50 focus:bg-surface focus:outline-none pl-10 lg:pl-3.5 pr-3.5 py-3 lg:py-2.5 text-sm text-ink placeholder:text-muted/70 shadow-2xs lg:shadow-none transition"
              />
            </div>
          </div>

          {/* Desktop Inline Device Selectors */}
          <div className="hidden lg:block">{renderDeviceSelectors('desktop')}</div>

          {/* Primary Join CTA */}
          <div className="lg:pt-2 space-y-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-ink hover:bg-ink/90 active:scale-[0.99] text-white px-5 py-3.5 text-sm font-semibold transition cursor-pointer shadow-sm"
            >
              Join Conference Room
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="hidden lg:block text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              High-Clarity Studio · Up to 10 Participants
            </p>
          </div>
        </form>
      </main>

      {/* Mobile Bottom Sheet for Camera, Mic & Speaker Test */}
      {devicesSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-ink/45 backdrop-blur-xs flex items-end"
          onClick={handleCloseSheet}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-devices-title"
        >
          <div
            className="w-full rounded-t-3xl bg-surface border-t border-hairline px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-hairline" />

            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vermilion font-medium">
                  Hardware Setup
                </p>
                <h2 id="mobile-devices-title" className="font-serif text-2xl text-ink">
                  Audio & Video Devices
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseSheet}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-alabaster border border-hairline text-muted hover:text-ink transition cursor-pointer"
                aria-label="Close device settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderDeviceSelectors('mobile')}

            <button
              type="button"
              onClick={handleCloseSheet}
              className="w-full rounded-2xl bg-ink text-white py-3 text-sm font-semibold transition active:scale-[0.99] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}