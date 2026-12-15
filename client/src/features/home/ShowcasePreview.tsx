import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  Pin,
  PinOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';

type ShowcaseMode = 'prep' | 'stage';

interface DemoParticipant {
  id: string;
  name: string;
  role: string;
  initials: string;
  resolution: string;
  speaking?: boolean;
  muted?: boolean;
  accent: string;
}

const DEMO_PARTICIPANTS: DemoParticipant[] = [
  {
    id: 'ananya',
    name: 'Ananya Rao',
    role: 'Design Lead',
    initials: 'AR',
    resolution: '1920×1080 · 30fps',
    speaking: true,
    accent: 'from-stone-700 via-stone-800 to-neutral-900',
  },
  {
    id: 'kabir',
    name: 'Kabir Mehta',
    role: 'Audio Eng',
    initials: 'KM',
    resolution: '1280×720 · 30fps',
    accent: 'from-zinc-700 via-zinc-800 to-neutral-900',
  },
  {
    id: 'meera',
    name: 'Meera Nair',
    role: 'Product',
    initials: 'MN',
    resolution: '1280×720 · 30fps',
    muted: true,
    accent: 'from-neutral-700 via-stone-800 to-zinc-900',
  },
  {
    id: 'rohan',
    name: 'Rohan Sen',
    role: 'Frontend',
    initials: 'RS',
    resolution: '1280×720 · 30fps',
    accent: 'from-slate-700 via-zinc-800 to-neutral-900',
  },
  {
    id: 'you',
    name: 'You',
    role: 'Host',
    initials: 'YO',
    resolution: '1920×1080 · 30fps',
    accent: 'from-amber-950/70 via-stone-800 to-neutral-900',
  },
];

interface ShowcasePreviewProps {
  activeCode?: string | null;
}

export function ShowcasePreview({ activeCode }: ShowcasePreviewProps) {
  const [mode, setMode] = useState<ShowcaseMode>('prep');

  // Prep Room demo states
  const [camType, setCamType] = useState<'front' | 'rear'>('front');
  const [prepCamOn, setPrepCamOn] = useState(true);
  const [prepMicOn, setPrepMicOn] = useState(true);
  const [micLevel, setMicLevel] = useState(42);
  const [isTestingSpeaker, setIsTestingSpeaker] = useState(false);

  // Conference Stage demo states
  const [pinnedId, setPinnedId] = useState<string>('ananya');
  const [screenShareOn, setScreenShareOn] = useState(false);
  const [stageFullscreen, setStageFullscreen] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeTimerRef = useRef<number | null>(null);

  // Smooth simulated mic bar movement while Prep Room mic is live
  useEffect(() => {
    if (mode !== 'prep' || !prepMicOn) {
      setMicLevel(0);
      return;
    }
    const id = window.setInterval(() => {
      setMicLevel(22 + Math.floor(Math.random() * 58));
    }, 220);
    return () => window.clearInterval(id);
  }, [mode, prepMicOn]);

  const stopChime = useCallback(() => {
    if (chimeTimerRef.current !== null) {
      window.clearTimeout(chimeTimerRef.current);
      chimeTimerRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setIsTestingSpeaker(false);
  }, []);

  useEffect(() => stopChime, [stopChime]);

  const playDemoChime = useCallback(async () => {
    stopChime();
    setIsTestingSpeaker(true);
    try {
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') await ctx.resume();

      const master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);

      const notes = [523.25, 659.25, 783.99];
      const base = ctx.currentTime + 0.02;

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = base + idx * 0.14;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(1, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + 0.27);
      });

      chimeTimerRef.current = window.setTimeout(stopChime, 800);
    } catch {
      stopChime();
    }
  }, [stopChime]);

  const displayCode = activeCode || 'K7M9P2';
  const pinnedUser =
    DEMO_PARTICIPANTS.find((p) => p.id === pinnedId) ?? DEMO_PARTICIPANTS[0];
  const sideUsers = DEMO_PARTICIPANTS.filter((p) => p.id !== pinnedUser.id);

  return (
    <section aria-label="Interactive Fovea Studio Preview" className="space-y-4">
      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-full bg-surface border border-hairline p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => {
              setMode('prep');
              setStageFullscreen(false);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
              mode === 'prep'
                ? 'bg-ink text-white'
                : 'text-muted hover:text-ink'
            }`}
          >
            1. Prep Room
          </button>
          <button
            type="button"
            onClick={() => setMode('stage')}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
              mode === 'stage'
                ? 'bg-ink text-white'
                : 'text-muted hover:text-ink'
            }`}
          >
            2. Conference Stage
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-muted">
          <span className="inline-block h-2 w-2 rounded-full bg-vermilion animate-pulse" />
          <span>
            {mode === 'prep'
              ? `/prep/${displayCode} · PRE-JOIN CHECK`
              : `/room/${displayCode} · 5 / 10 LIVE`}
          </span>
        </div>
      </div>

      {/* Obsidian Hardware Frame */}
      <div className="rounded-[28px] bg-obsidian text-zinc-100 border border-zinc-800 shadow-[0_24px_70px_-20px_rgba(20,20,19,0.35)] overflow-hidden">
        {/* Top Window Chrome */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-800/80 bg-zinc-950/60">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="ml-2 font-mono text-[11px] text-zinc-400 tracking-wider">
              FOVEA STUDIO · {displayCode}
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400">
            <span className="rounded-md bg-zinc-900 border border-zinc-800 px-2 py-0.5 text-zinc-300">
              VP9 · 2K30
            </span>
          </div>
        </div>

        {mode === 'prep' ? (
          <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Left: Camera Viewport */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center">
                {prepCamOn ? (
                  <div
                    className={`h-full w-full bg-gradient-to-br ${
                      camType === 'front'
                        ? 'from-stone-800 via-zinc-900 to-black'
                        : 'from-emerald-950/60 via-zinc-900 to-black'
                    } flex flex-col items-center justify-center relative`}
                  >
                    {/* Viewfinder Framing Brackets */}
                    <div className="pointer-events-none absolute inset-4 border border-white/10 rounded-xl" />
                    <div className="h-20 w-20 rounded-full bg-white/10 border border-white/15 flex items-center justify-center font-serif text-3xl text-zinc-100">
                      {camType === 'front' ? 'You' : '4K'}
                    </div>
                    <p className="mt-3 font-mono text-[11px] text-zinc-300 tracking-wide">
                      {camType === 'front'
                        ? 'FRONT LENS · MIRRORED PREVIEW'
                        : 'REAR LENS · UN-MIRRORED (TRUE ORIENTATION)'}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-zinc-500">
                    <VideoOff className="w-7 h-7" />
                    <span className="text-xs font-mono">CAMERA SHUTTER CLOSED</span>
                  </div>
                )}

                <div className="absolute top-3 left-3 rounded-lg bg-black/75 backdrop-blur border border-white/10 px-2.5 py-1 font-mono text-[11px] text-zinc-200">
                  {prepCamOn ? '1920×1080 @ 30fps' : 'VIDEO OFF'}
                </div>

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPrepMicOn((v) => !v)}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
                      prepMicOn
                        ? 'bg-zinc-900/90 border-zinc-700 hover:bg-zinc-800 text-white'
                        : 'bg-vermilion border-vermilion text-white'
                    }`}
                    aria-label="Toggle preview mic"
                  >
                    {prepMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrepCamOn((v) => !v)}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
                      prepCamOn
                        ? 'bg-zinc-900/90 border-zinc-700 hover:bg-zinc-800 text-white'
                        : 'bg-vermilion border-vermilion text-white'
                    }`}
                    aria-label="Toggle preview camera"
                  >
                    {prepCamOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Live Mic Level Meter */}
              <div className="rounded-xl bg-zinc-900/80 border border-zinc-800 px-3.5 py-2.5 flex items-center gap-3">
                <Mic
                  className={`w-3.5 h-3.5 shrink-0 ${
                    prepMicOn ? 'text-emerald-400' : 'text-zinc-600'
                  }`}
                />
                <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-[width] duration-150"
                    style={{ width: `${micLevel}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-zinc-400 w-14 text-right">
                  {prepMicOn ? 'MIC LIVE' : 'MUTED'}
                </span>
              </div>
            </div>

            {/* Right: Interactive Hardware Controls */}
            <div className="lg:col-span-5 rounded-2xl bg-zinc-900/70 border border-zinc-800 p-4 sm:p-5 space-y-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                  Hardware Verification
                </p>
                <p className="text-sm font-medium text-zinc-100 mt-1">
                  Test devices before anyone sees you
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                  <Camera className="w-3.5 h-3.5" />
                  Camera Orientation
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCamType('front')}
                    className={`rounded-xl px-3 py-2 text-xs font-medium border transition cursor-pointer ${
                      camType === 'front'
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    Front Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => setCamType('rear')}
                    className={`rounded-xl px-3 py-2 text-xs font-medium border transition cursor-pointer ${
                      camType === 'rear'
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    Rear Camera
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                  <Volume2 className="w-3.5 h-3.5" />
                  Output Speaker Routing
                </span>
                <div className="flex items-center gap-2">
                  <div className="flex-1 truncate rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-300">
                    Studio Monitor / Default Output
                  </div>
                  <button
                    type="button"
                    onClick={() => void playDemoChime()}
                    disabled={isTestingSpeaker}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-100 transition cursor-pointer"
                  >
                    <Volume2
                      className={`w-3.5 h-3.5 ${
                        isTestingSpeaker ? 'text-emerald-400 animate-pulse' : ''
                      }`}
                    />
                    {isTestingSpeaker ? 'Playing' : 'Test'}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMode('stage')}
                className="w-full rounded-xl bg-vermilion hover:bg-vermilion/90 text-white py-2.5 text-xs font-semibold transition cursor-pointer"
              >
                Preview Conference Stage →
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-4">
            <div
              className={`grid gap-3 ${
                stageFullscreen
                  ? 'grid-cols-1'
                  : 'grid-cols-1 lg:grid-cols-12'
              }`}
            >
              {/* Main Pinned 2K Stage */}
              <div
                className={`${
                  stageFullscreen ? 'col-span-1' : 'lg:col-span-9'
                } relative aspect-video rounded-2xl overflow-hidden bg-gradient-to-br ${
                  screenShareOn
                    ? 'from-zinc-900 via-neutral-950 to-black'
                    : pinnedUser.accent
                } border-2 ${
                  pinnedUser.speaking && !screenShareOn
                    ? 'border-emerald-500/80'
                    : 'border-zinc-800'
                } flex flex-col items-center justify-center`}
              >
                {screenShareOn ? (
                  <div className="w-[82%] max-w-md rounded-xl border border-zinc-700/80 bg-zinc-950/90 p-4 space-y-2.5 shadow-2xl">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-vermilion uppercase tracking-wider">
                        Screen Share · Uncropped Contain
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        4.0 Mbps · 30fps
                      </span>
                    </div>
                    <div className="h-2 w-2/3 rounded bg-zinc-800" />
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="h-14 rounded-lg bg-zinc-900 border border-zinc-800" />
                      <div className="h-14 rounded-lg bg-zinc-900 border border-zinc-800" />
                      <div className="h-14 rounded-lg bg-zinc-900 border border-zinc-800" />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="h-20 w-20 rounded-full bg-white/10 border border-white/15 flex items-center justify-center font-serif text-3xl text-white">
                      {pinnedUser.initials}
                    </div>
                    <p className="mt-2.5 text-sm font-medium text-zinc-100">
                      {pinnedUser.name}
                    </p>
                    <p className="font-mono text-[11px] text-zinc-400">
                      {pinnedUser.role} · Pinned 2K Layer
                    </p>
                  </>
                )}

                <div className="absolute top-3 left-3 flex items-center gap-2 rounded-lg bg-black/70 backdrop-blur border border-white/10 px-2.5 py-1 font-mono text-[11px] text-zinc-200">
                  <Pin className="w-3 h-3 text-vermilion" />
                  <span>{screenShareOn ? 'Ananya — Screen' : pinnedUser.resolution}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setStageFullscreen((v) => !v)}
                  className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-lg bg-black/75 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 transition cursor-pointer"
                  aria-label="Toggle stage fullscreen preview"
                >
                  {stageFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Side Rail (Click Any Tile to Pin) */}
              {!stageFullscreen && (
                <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-2.5">
                  {sideUsers.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => {
                        setPinnedId(person.id);
                        setScreenShareOn(false);
                      }}
                      className={`group relative rounded-xl bg-gradient-to-br ${person.accent} border border-zinc-800 hover:border-zinc-600 p-3 flex items-center justify-between text-left transition cursor-pointer`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-8 w-8 shrink-0 rounded-full bg-white/10 flex items-center justify-center font-mono text-xs text-zinc-100">
                          {person.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-zinc-100 truncate">
                            {person.name}
                          </p>
                          <p className="font-mono text-[10px] text-zinc-400">
                            {person.muted ? 'Muted' : '720p tile'}
                          </p>
                        </div>
                      </div>
                      <Pin className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Stage Preview Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-zinc-800/80">
              <span className="font-mono text-[11px] text-zinc-400">
                Click any participant tile on the right to promote them to 2K focus.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScreenShareOn((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium border transition cursor-pointer ${
                    screenShareOn
                      ? 'bg-vermilion border-vermilion text-white'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  {screenShareOn ? 'Stop Screen Demo' : 'Screen Share'}
                </button>
                {stageFullscreen && (
                  <button
                    type="button"
                    onClick={() => setStageFullscreen(false)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 border border-zinc-700 px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <PinOff className="w-3.5 h-3.5" />
                    Show Rail
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}