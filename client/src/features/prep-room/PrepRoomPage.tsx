import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  User,
  Video,
  VideoOff,
  Volume2,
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

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    stopTestSound();
    navigate(`/room/${roomCode}`);
  };

  if (roomStatus === 'checking') {
    return (
      <main className="min-h-screen bg-alabaster text-ink flex items-center justify-center p-6">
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
      <main className="min-h-screen bg-alabaster text-ink flex items-center justify-center p-6">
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

  return (
    <div className="min-h-screen bg-alabaster text-ink flex flex-col">
      {/* Top Architectural Header */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-surface border border-hairline hover:border-ink/30 px-3.5 py-2 text-xs font-medium text-ink transition"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-muted" />
            Home
          </Link>

          <div className="hidden sm:flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-ink">
              <span className="h-2 w-2 rounded-full bg-vermilion" />
            </div>
            <span className="font-serif text-xl tracking-tight text-ink">Fovea</span>
            <span className="text-hairline">/</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              Prep Room
            </span>
          </div>
        </div>

        {/* Copyable Room Ticket Pill */}
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-2.5 rounded-full bg-surface border border-hairline hover:border-ink/30 px-4 py-2 text-xs transition cursor-pointer shadow-2xs"
          title="Copy 6-character room code"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            Room
          </span>
          <span className="font-mono text-sm font-semibold tracking-[0.2em] text-ink">
            {roomCode}
          </span>
          <span className="h-3.5 w-px bg-hairline" />
          {copied ? (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <Check className="w-3.5 h-3.5" />
              Copied
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-muted">
              <Copy className="w-3.5 h-3.5" />
              Copy
            </span>
          )}
        </button>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-2 pb-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Obsidian Optical Monitor */}
          <section className="lg:col-span-7 space-y-4">
            <div className="rounded-[28px] bg-obsidian border border-zinc-800 shadow-[0_24px_60px_-20px_rgba(20,20,19,0.35)] overflow-hidden p-3 sm:p-3.5 space-y-3">
              {/* Monitor Top Telemetry Strip */}
              <div className="flex items-center justify-between px-2 pt-0.5">
                <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      settings.camEnabled && videoStream
                        ? 'bg-emerald-400'
                        : 'bg-zinc-600'
                    }`}
                  />
                  <span>
                    {resolution && settings.camEnabled
                      ? `${resolution.width}×${resolution.height}${
                          resolution.frameRate ? ` · ${resolution.frameRate}FPS` : ''
                        }`
                      : 'OPTICS STANDBY'}
                  </span>
                </div>

                {settings.camEnabled && videoStream && (
                  <span className="rounded-md bg-zinc-900 border border-zinc-800 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300">
                    {isRearCamera ? 'Rear · True View' : 'Front · Mirrored'}
                  </span>
                )}
              </div>

              {/* 16:9 Uncropped Video Viewport */}
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black border border-zinc-800/90">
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
                  <div className="h-full w-full flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-zinc-900/70 to-black text-zinc-500">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400">
                      <VideoOff className="w-6 h-6" />
                    </div>
                    <div className="text-center space-y-0.5">
                      <p className="text-sm font-medium text-zinc-300">Camera shutter closed</p>
                      <p className="font-mono text-[11px] text-zinc-500">
                        You can join audio-only or turn it on anytime
                      </p>
                    </div>
                  </div>
                )}

                {/* Floating Mic & Camera Controls */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2.5 rounded-full bg-obsidian/80 backdrop-blur-md border border-white/10 p-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={() => updateSettings({ micEnabled: !settings.micEnabled })}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer ${
                      settings.micEnabled
                        ? 'bg-zinc-900/90 border-zinc-700 hover:bg-zinc-800 text-zinc-100'
                        : 'bg-vermilion border-vermilion hover:bg-vermilion/90 text-white'
                    }`}
                    aria-label={settings.micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                    title={settings.micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                  >
                    {settings.micEnabled ? (
                      <Mic className="w-4 h-4" />
                    ) : (
                      <MicOff className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSettings({ camEnabled: !settings.camEnabled })}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer ${
                      settings.camEnabled
                        ? 'bg-zinc-900/90 border-zinc-700 hover:bg-zinc-800 text-zinc-100'
                        : 'bg-vermilion border-vermilion hover:bg-vermilion/90 text-white'
                    }`}
                    aria-label={settings.camEnabled ? 'Turn off camera' : 'Turn on camera'}
                    title={settings.camEnabled ? 'Turn off camera' : 'Turn on camera'}
                  >
                    {settings.camEnabled ? (
                      <Video className="w-4 h-4" />
                    ) : (
                      <VideoOff className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Integrated Mic Level Meter */}
              <div className="rounded-xl bg-zinc-950/90 border border-zinc-800/90 px-3.5 py-2.5 flex items-center gap-3">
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
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 w-16 text-right">
                  {settings.micEnabled ? 'Mic live' : 'Muted'}
                </span>
              </div>
            </div>

            {mediaError && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-vermilion/8 border border-vermilion/25 px-4 py-3 text-xs sm:text-sm text-vermilion">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{mediaError}</span>
              </div>
            )}
          </section>

          {/* Right: Editorial Pre-Join Configuration Card */}
          <form
            onSubmit={handleJoin}
            className="lg:col-span-5 rounded-3xl bg-surface border border-hairline shadow-[0_16px_44px_-22px_rgba(20,20,19,0.16)] p-6 sm:p-7 space-y-5"
          >
            <div className="space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vermilion font-medium">
                Pre-Join Check
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl text-ink leading-tight">
                Step into the studio
              </h1>
              <p className="text-xs sm:text-sm text-muted">
                Verify your framing and audio before anyone sees or hears you.
              </p>
            </div>

            <div className="space-y-4">
              {/* Display Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="displayName"
                  className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
                >
                  <User className="w-3.5 h-3.5" />
                  Display Name
                </label>
                <input
                  id="displayName"
                  type="text"
                  value={settings.displayName}
                  onChange={(e) => updateSettings({ displayName: e.target.value })}
                  placeholder="How others will see you (optional)"
                  maxLength={40}
                  className="w-full rounded-xl bg-alabaster border border-hairline focus:border-ink/50 focus:bg-surface focus:outline-none px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/65 transition"
                />
              </div>

              {/* Camera Selector */}
              <div className="space-y-1.5">
                <label
                  htmlFor="cameraSelect"
                  className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Camera
                </label>
                <select
                  id="cameraSelect"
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

              {/* Microphone Selector */}
              <div className="space-y-1.5">
                <label
                  htmlFor="micSelect"
                  className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Microphone
                </label>
                <select
                  id="micSelect"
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

              {/* Speaker Selector + Live Chime Test */}
              {speakers.length > 0 && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="speakerSelect"
                    className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Speaker Output
                  </label>

                  <div className="flex items-center gap-2">
                    <select
                      id="speakerSelect"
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

            <div className="pt-2 space-y-2.5">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-ink hover:bg-ink/90 text-white px-5 py-3.5 text-sm font-semibold transition cursor-pointer shadow-sm"
              >
                Join Conference Room
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                2K VP9 Simulcast · Up to 10 Participants
              </p>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}