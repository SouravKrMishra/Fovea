import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefreshConfirmModal } from './RefreshConfirmModal';
import { usePullToRefreshGuard } from './usePullToRefreshGuard';
import {
  ConnectionState,
  Track,
  type Participant,
  type RemoteParticipant,
} from 'livekit-client';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  LayoutGrid,
  Loader2,
  Mic,
  MicOff,
  Pin,
  RectangleHorizontal,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { useMediaSettings } from '../../context/MediaSettingsContext';
import { ControlBar } from './ControlBar';
import { ParticipantTile } from './ParticipantTile';
import { useLiveKitRoom } from './useLiveKitRoom';

interface TileDescriptor {
  key: string;
  participant: Participant;
  source: Track.Source.Camera | Track.Source.ScreenShare;
}

function RemoteAudioRenderer({ participant }: { participant: RemoteParticipant }) {
  const micRef = useRef<HTMLAudioElement | null>(null);
  const screenAudioRef = useRef<HTMLAudioElement | null>(null);

  const micTrack = participant.getTrackPublication(Track.Source.Microphone)?.audioTrack;
  const screenAudioTrack = participant.getTrackPublication(
    Track.Source.ScreenShareAudio,
  )?.audioTrack;

  useEffect(() => {
    const el = micRef.current;
    if (!el || !micTrack) return;
    micTrack.attach(el);
    return () => {
      micTrack.detach(el);
    };
  }, [micTrack]);

  useEffect(() => {
    const el = screenAudioRef.current;
    if (!el || !screenAudioTrack) return;
    screenAudioTrack.attach(el);
    return () => {
      screenAudioTrack.detach(el);
    };
  }, [screenAudioTrack]);

  return (
    <>
      <audio ref={micRef} autoPlay />
      <audio ref={screenAudioRef} autoPlay />
    </>
  );
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

function getResponsiveGridClass(tileCount: number): string {
  if (tileCount <= 1) return 'grid-cols-1 grid-rows-1 max-w-6xl mx-auto';
  if (tileCount === 2) return 'grid-cols-1 grid-rows-2 md:grid-cols-2 md:grid-rows-1';
  if (tileCount <= 4) return 'grid-cols-2 grid-rows-2';
  if (tileCount <= 6) return 'grid-cols-2 grid-rows-3 lg:grid-cols-3 lg:grid-rows-2';
  if (tileCount <= 9) return 'grid-cols-2 sm:grid-cols-3 auto-rows-fr';
  return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 auto-rows-fr';
}

export function ConferenceRoomPage() {
  const { roomCode: rawCode } = useParams();
  const roomCode = (rawCode ?? '').trim().toUpperCase();
  const navigate = useNavigate();
  const { settings } = useMediaSettings();

  const {
    connectionState,
    error,
    notice,
    clearNotice,
    participants,
    remoteParticipants,
    canPlaybackAudio,
    isMicEnabled,
    isCamEnabled,
    isScreenSharing,
    toggleMic,
    toggleCam,
    toggleScreenShare,
    switchDevice,
    enableAudioPlayback,
    leaveRoom,
  } = useLiveKitRoom(roomCode, settings);

  const refreshGuard = usePullToRefreshGuard({
    enabled:
      connectionState === ConnectionState.Connected ||
      connectionState === ConnectionState.Reconnecting,
    onBeforeRefresh: leaveRoom,
  });

  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [oneOnOneLayout, setOneOnOneLayout] = useState<'pip' | 'grid'>('pip');
  const [pipSwapped, setPipSwapped] = useState(false);
  const [stripCollapsed, setStripCollapsed] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const lastAutoPinnedScreenRef = useRef<string | null>(null);

  // Live session timer once connected
  useEffect(() => {
    if (connectionState !== ConnectionState.Connected) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [connectionState]);

  const tiles = useMemo<TileDescriptor[]>(() => {
    const items: TileDescriptor[] = [];

    for (const participant of participants) {
      const screenPub = participant.getTrackPublication(Track.Source.ScreenShare);
      if (screenPub?.videoTrack && !screenPub.isMuted) {
        items.push({
          key: `${participant.identity}:screen`,
          participant,
          source: Track.Source.ScreenShare,
        });
      }

      items.push({
        key: `${participant.identity}:camera`,
        participant,
        source: Track.Source.Camera,
      });
    }

    return items;
  }, [participants]);

  // Auto-promote newly started screen shares to the main stage
  useEffect(() => {
    const activeScreen = tiles.find((t) => t.source === Track.Source.ScreenShare);
    if (!activeScreen) {
      lastAutoPinnedScreenRef.current = null;
      return;
    }

    if (lastAutoPinnedScreenRef.current !== activeScreen.key) {
      lastAutoPinnedScreenRef.current = activeScreen.key;
      setPinnedKey(activeScreen.key);
    }
  }, [tiles]);

  // Clear pin if that participant or screen share leaves
  useEffect(() => {
    if (pinnedKey && !tiles.some((t) => t.key === pinnedKey)) {
      setPinnedKey(null);
    }
  }, [pinnedKey, tiles]);

  // Close roster on Escape
  useEffect(() => {
    if (!rosterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRosterOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rosterOpen]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleLeave = async () => {
    await leaveRoom();
    navigate('/');
  };

  if (error) {
    return (
      <main className="h-[100dvh] bg-[#0B0B0A] text-alabaster flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl bg-[#181816] border border-white/10 p-8 text-center space-y-5 shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-vermilion/15 border border-vermilion/30 text-vermilion">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
              Connection Error
            </p>
            <h1 className="font-serif text-3xl text-alabaster">Unable to join studio</h1>
            <p className="text-sm text-zinc-400 leading-relaxed">{error}</p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-alabaster hover:bg-white text-ink px-5 py-2.5 text-sm font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Home
          </Link>
        </div>
      </main>
    );
  }

  if (connectionState === ConnectionState.Connecting) {
    return (
      <main className="h-[100dvh] bg-[#0B0B0A] text-alabaster flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.06] border border-white/10">
            <Loader2 className="w-5 h-5 animate-spin text-vermilion" />
          </div>
          <div className="text-center space-y-1">
            <p className="font-serif text-2xl text-alabaster">Entering studio</p>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-400">
              Room {roomCode}
            </p>
          </div>
        </div>
      </main>
    );
  }

  const pinnedTile = tiles.find((t) => t.key === pinnedKey) ?? null;
  const sideTiles = pinnedTile ? tiles.filter((t) => t.key !== pinnedTile.key) : [];

  const isOneOnOne =
    !pinnedTile &&
    tiles.length === 2 &&
    tiles.every((t) => t.source === Track.Source.Camera);

  const localCameraTile = tiles.find(
    (t) => t.participant.isLocal && t.source === Track.Source.Camera,
  );
  const remoteCameraTile = tiles.find(
    (t) => !t.participant.isLocal && t.source === Track.Source.Camera,
  );

  const usePiPStage =
    isOneOnOne && oneOnOneLayout === 'pip' && Boolean(localCameraTile && remoteCameraTile);

  const primaryPiPTile = pipSwapped ? localCameraTile : remoteCameraTile;
  const secondaryPiPTile = pipSwapped ? remoteCameraTile : localCameraTile;

  return (
    <div className="h-[100dvh] bg-[#0B0B0A] text-alabaster flex flex-col overflow-hidden">
      {/* Remote participant audio elements */}
      {remoteParticipants.map((remote) => (
        <RemoteAudioRenderer key={remote.identity} participant={remote} />
      ))}

      {/* Compact Top Studio HUD */}
      <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 pt-2.5 pb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#161614] border border-white/[0.08] hover:border-white/20 px-3 py-1.5 text-xs transition cursor-pointer"
            title="Copy room code"
          >
            <span className="font-mono tracking-[0.16em] text-alabaster">{roomCode}</span>
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
            )}
          </button>

          <span className="hidden sm:inline-flex items-center rounded-full bg-[#161614] border border-white/[0.08] px-3 py-1.5 font-mono text-[11px] text-zinc-400 tabular-nums">
            {formatDuration(elapsedSeconds)}
          </span>

          {connectionState === ConnectionState.Reconnecting && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 border border-amber-400/25 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span className="hidden sm:inline">Reconnecting</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* 1-on-1 View Mode Switcher (PiP Stage vs Equal Split Grid) */}
          {isOneOnOne && (
            <button
              type="button"
              onClick={() =>
                setOneOnOneLayout((prev) => (prev === 'pip' ? 'grid' : 'pip'))
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#161614] border border-white/[0.08] hover:border-white/20 px-3 py-1.5 text-xs text-zinc-300 hover:text-alabaster transition cursor-pointer"
              title={
                oneOnOneLayout === 'pip'
                  ? 'Switch to equal split grid'
                  : 'Switch to focus PiP view'
              }
            >
              {oneOnOneLayout === 'pip' ? (
                <>
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Grid</span>
                </>
              ) : (
                <>
                  <RectangleHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Focus</span>
                </>
              )}
            </button>
          )}

          {/* Clickable Participants Roster Trigger */}
          <button
            type="button"
            onClick={() => setRosterOpen((open) => !open)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs transition cursor-pointer ${
              rosterOpen
                ? 'bg-alabaster border-alabaster text-ink font-medium'
                : 'bg-[#161614] border-white/[0.08] hover:border-white/20 text-zinc-200'
            }`}
            aria-label="Toggle participants list"
          >
            <Users className="w-3.5 h-3.5" />
            <span>{participants.length}</span>
            <span className="hidden sm:inline text-zinc-500">/ 10</span>
          </button>
        </div>
      </header>

      {/* Browser Autoplay Unblock Banner */}
      {!canPlaybackAudio && (
        <div className="shrink-0 mx-3 sm:mx-5 mb-1.5 rounded-2xl bg-vermilion/15 border border-vermilion/30 px-4 py-2 flex items-center justify-between sm:justify-center gap-3 text-xs sm:text-sm text-alabaster">
          <span>Browser paused incoming audio.</span>
          <button
            type="button"
            onClick={() => void enableAudioPlayback()}
            className="inline-flex items-center gap-1.5 rounded-full bg-vermilion hover:bg-vermilion/90 px-3.5 py-1 text-xs font-semibold text-white cursor-pointer transition shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Enable Audio
          </button>
        </div>
      )}

      {/* Dismissible Notice Banner */}
      {notice && (
        <div className="shrink-0 mx-3 sm:mx-5 mb-1.5 rounded-2xl bg-amber-500/12 border border-amber-400/25 px-4 py-2 flex items-center justify-between sm:justify-center gap-3 text-xs text-amber-200">
          <span>{notice}</span>
          <button
            type="button"
            onClick={clearNotice}
            className="text-amber-100 hover:text-white cursor-pointer shrink-0"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Video Stage */}
      <main className="relative flex-1 min-h-0 px-2.5 sm:px-5 py-1.5">
        {pinnedTile ? (
          /* Pinned / Active Screen Share Layout */
          <div className="h-full flex flex-col lg:flex-row gap-2.5 sm:gap-3.5">
            <div className="relative flex-1 min-h-0">
              <ParticipantTile
                participant={pinnedTile.participant}
                source={pinnedTile.source}
                isPinned
                onTogglePin={() => setPinnedKey(null)}
              />

              {/* Toggle Strip Pill (great for reading shared screens on phones) */}
              {sideTiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStripCollapsed((c) => !c)}
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:top-3 lg:bottom-auto lg:right-24 inline-flex items-center gap-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-200 hover:bg-black/85 transition cursor-pointer z-10"
                >
                  {stripCollapsed ? (
                    <>
                      <ChevronUp className="w-3 h-3 lg:-rotate-90" />
                      Show {sideTiles.length}
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3 h-3 lg:-rotate-90" />
                      Hide strip
                    </>
                  )}
                </button>
              )}
            </div>

            {sideTiles.length > 0 && !stripCollapsed && (
              <div className="h-24 sm:h-28 lg:h-full lg:w-56 xl:w-64 shrink-0 flex lg:flex-col gap-2.5 overflow-auto no-scrollbar">
                {sideTiles.map((tile) => (
                  <div
                    key={tile.key}
                    className="h-full aspect-video lg:h-auto lg:w-full shrink-0"
                  >
                    <ParticipantTile
                      participant={tile.participant}
                      source={tile.source}
                      isPinned={false}
                      compact
                      onTogglePin={() => setPinnedKey(tile.key)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : usePiPStage && primaryPiPTile && secondaryPiPTile ? (
          /* 1-on-1 FaceTime-Style Hero + Corner PiP Stage */
          <div className="relative h-full w-full">
            <ParticipantTile
              participant={primaryPiPTile.participant}
              source={primaryPiPTile.source}
              isPinned={false}
              onTogglePin={() => setPinnedKey(primaryPiPTile.key)}
            />

            {/* Floating Self / Secondary PiP Tile (Tap to swap) */}
            {/* Floating Self / Secondary PiP Tile (Tap to swap) */}
            <div
              className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5 z-20"
              title="Tap to swap main view"
            >
              <ParticipantTile
                participant={secondaryPiPTile.participant}
                source={secondaryPiPTile.source}
                isPinned={false}
                compact
                isPiP
                onTogglePin={() => setPipSwapped((s) => !s)}
              />
            </div>
          </div>
        ) : (
          /* Adaptive Multi-Participant Grid (1 to 10 tiles) */
          <div
            className={`h-full w-full grid gap-2 sm:gap-3 ${
              tiles.length > 6 ? 'overflow-y-auto no-scrollbar' : ''
            } ${getResponsiveGridClass(tiles.length)}`}
          >
            {tiles.map((tile) => (
              <div
                key={tile.key}
                className={tiles.length > 6 ? 'min-h-[160px] sm:min-h-0' : 'min-h-0'}
              >
                <ParticipantTile
                  participant={tile.participant}
                  source={tile.source}
                  isPinned={false}
                  onTogglePin={() => setPinnedKey(tile.key)}
                />
              </div>
            ))}
          </div>
        )}

        {/* Participants Roster (Popover on Desktop, Bottom Sheet on Mobile) */}
        {rosterOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 sm:bg-transparent flex items-end sm:items-start sm:justify-end sm:p-5 sm:pt-16"
            onClick={() => setRosterOpen(false)}
          >
            <aside
              className="w-full sm:w-80 max-h-[70dvh] rounded-t-3xl sm:rounded-3xl bg-[#181816]/95 backdrop-blur-2xl border-t sm:border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sm:hidden mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20" />
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-400">
                    In This Studio
                  </p>
                  <p className="text-sm font-semibold text-alabaster mt-0.5">
                    {participants.length} of 10 Participants
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRosterOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.07] hover:bg-white/15 text-zinc-300 cursor-pointer"
                  aria-label="Close participants list"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1">
                {participants.map((p) => {
                  const name = p.name || 'Guest';
                  const camKey = `${p.identity}:camera`;
                  const isThisPinned = pinnedKey === camKey;

                  return (
                    <div
                      key={p.identity}
                      className="flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 hover:bg-white/[0.05] transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] font-serif text-sm text-alabaster">
                          {name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-alabaster truncate">
                            {name}
                            {p.isLocal ? ' (You)' : ''}
                          </p>
                          <p className="font-mono text-[10px] text-zinc-500">
                            {p.isSpeaking ? 'Speaking' : p.isLocal ? 'Local feed' : 'Connected'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.isMicrophoneEnabled ? (
                          <Mic className="w-3.5 h-3.5 text-zinc-400" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5 text-vermilion" />
                        )}
                        {p.isCameraEnabled ? (
                          <Video className="w-3.5 h-3.5 text-zinc-400" />
                        ) : (
                          <VideoOff className="w-3.5 h-3.5 text-zinc-600" />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPinnedKey(isThisPinned ? null : camKey);
                            setRosterOpen(false);
                          }}
                          className={`ml-1 flex h-7 w-7 items-center justify-center rounded-full border transition cursor-pointer ${
                            isThisPinned
                              ? 'bg-vermilion/20 border-vermilion/50 text-vermilion'
                              : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:bg-white/15'
                          }`}
                          title={isThisPinned ? 'Unpin' : 'Pin participant'}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] py-2.5 text-xs font-medium text-alabaster transition cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Room Code Copied ({roomCode})
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-zinc-300" />
                      Copy Room Code ({roomCode})
                    </>
                  )}
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Bottom Floating Studio Control Dock with Mobile Safe Area */}
      <footer className="shrink-0 pt-1.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4 px-3">
        <ControlBar
          isMicEnabled={isMicEnabled}
          isCamEnabled={isCamEnabled}
          isScreenSharing={isScreenSharing}
          onToggleMic={() => void toggleMic()}
          onToggleCam={() => void toggleCam()}
          onToggleScreenShare={() => void toggleScreenShare()}
          onSwitchDevice={(kind, id) => void switchDevice(kind, id)}
          onLeave={() => void handleLeave()}
        />
      </footer>
      <RefreshConfirmModal
        roomCode={roomCode}
        pullDistance={refreshGuard.pullDistance}
        pullProgress={refreshGuard.pullProgress}
        isThresholdReached={refreshGuard.isThresholdReached}
        open={refreshGuard.confirmOpen}
        isRefreshing={refreshGuard.isRefreshing}
        onCancel={refreshGuard.cancelRefresh}
        onConfirm={() => void refreshGuard.confirmRefresh()}
      />
    </div>
  );
}