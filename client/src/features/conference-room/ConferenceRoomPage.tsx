import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  Copy,
  Loader2,
  Users,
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

function getGridClass(tileCount: number): string {
  if (tileCount <= 1) return 'grid-cols-1 max-w-5xl mx-auto';
  if (tileCount === 2) return 'grid-cols-1 md:grid-cols-2';
  if (tileCount <= 4) return 'grid-cols-1 sm:grid-cols-2';
  if (tileCount <= 6) return 'grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4';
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

  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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

  useEffect(() => {
    if (pinnedKey && !tiles.some((t) => t.key === pinnedKey)) {
      setPinnedKey(null);
    }
  }, [pinnedKey, tiles]);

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
      <main className="min-h-screen bg-obsidian text-alabaster flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl bg-[#1A1A18] border border-white/10 p-8 text-center space-y-5 shadow-2xl">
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
      <main className="min-h-screen bg-obsidian text-alabaster flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/5 border border-white/10">
            <Loader2 className="w-5 h-5 animate-spin text-vermilion" />
          </div>
          <div className="text-center space-y-1">
            <p className="font-serif text-2xl text-alabaster">Entering studio</p>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-400">
              Room {roomCode} · Connecting SFU
            </p>
          </div>
        </div>
      </main>
    );
  }

  const pinnedTile = tiles.find((t) => t.key === pinnedKey) ?? null;
  const sideTiles = pinnedTile ? tiles.filter((t) => t.key !== pinnedTile.key) : [];

  return (
    <div className="h-screen bg-obsidian text-alabaster flex flex-col overflow-hidden">
      {/* Remote participant audio streams */}
      {remoteParticipants.map((remote) => (
        <RemoteAudioRenderer key={remote.identity} participant={remote} />
      ))}

      {/* Minimal Obsidian Studio Header */}
      <header className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3 border-b border-white/[0.07] bg-obsidian/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-vermilion" />
            <span className="font-serif text-xl tracking-tight text-alabaster">Fovea</span>
          </div>

          <span className="h-4 w-px bg-white/10" />

          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-2 rounded-full bg-[#1A1A18] border border-white/10 hover:border-white/20 px-3 py-1 text-xs transition cursor-pointer"
            title="Copy room code"
          >
            <span className="font-mono tracking-[0.18em] text-alabaster">{roomCode}</span>
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
            )}
          </button>

          {connectionState === ConnectionState.Reconnecting && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-400/25 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-amber-300">
              <Loader2 className="w-3 h-3 animate-spin" />
              Reconnecting
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden md:inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            VP9 · 2K
          </span>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#1A1A18] border border-white/10 px-3 py-1 font-mono text-xs text-zinc-300">
            <Users className="w-3.5 h-3.5 text-zinc-400" />
            <span>{participants.length} / 10</span>
          </div>
        </div>
      </header>

      {/* Browser Autoplay Unblock Banner */}
      {!canPlaybackAudio && (
        <div className="shrink-0 bg-vermilion/15 border-b border-vermilion/30 px-4 py-2 flex items-center justify-center gap-3 text-xs sm:text-sm text-alabaster">
          <span>Your browser paused incoming call audio.</span>
          <button
            type="button"
            onClick={() => void enableAudioPlayback()}
            className="inline-flex items-center gap-1.5 rounded-full bg-vermilion hover:bg-vermilion/90 px-3.5 py-1 text-xs font-semibold text-white cursor-pointer transition"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Enable Audio
          </button>
        </div>
      )}

      {/* Dismissible Notice Banner (e.g., screen-share browser limit) */}
      {notice && (
        <div className="shrink-0 bg-amber-500/12 border-b border-amber-400/25 px-4 py-2 flex items-center justify-center gap-3 text-xs text-amber-200">
          <span>{notice}</span>
          <button
            type="button"
            onClick={clearNotice}
            className="inline-flex items-center gap-1 text-amber-100 hover:text-white cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Video Stage */}
      <main className="flex-1 min-h-0 p-3 sm:p-4">
        {pinnedTile ? (
          <div className="h-full flex flex-col lg:flex-row gap-3 sm:gap-4">
            <div className="flex-1 min-h-0">
              <ParticipantTile
                participant={pinnedTile.participant}
                source={pinnedTile.source}
                isPinned
                onTogglePin={() => setPinnedKey(null)}
              />
            </div>

            {sideTiles.length > 0 && (
              <div className="lg:w-64 shrink-0 flex lg:flex-col gap-3 overflow-auto">
                {sideTiles.map((tile) => (
                  <div key={tile.key} className="w-48 lg:w-full aspect-video shrink-0">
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
          </div>
        ) : (
          <div
            className={`h-full w-full grid gap-3 sm:gap-4 auto-rows-fr ${getGridClass(tiles.length)}`}
          >
            {tiles.map((tile) => (
              <div key={tile.key} className="min-h-0">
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
      </main>

      {/* Bottom Floating Controls */}
      <footer className="shrink-0 pb-4 sm:pb-5 pt-1 px-4">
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
    </div>
  );
}