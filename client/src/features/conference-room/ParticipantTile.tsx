import { useCallback, useEffect, useRef, useState } from 'react';
import { Track, type Participant } from 'livekit-client';
import { Maximize2, MicOff, Minimize2, Monitor, Pin, PinOff } from 'lucide-react';
import { isRearCameraTrack } from '../../lib/media';

type FullscreenDiv = HTMLDivElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
};

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

interface ParticipantTileProps {
  participant: Participant;
  source: Track.Source.Camera | Track.Source.ScreenShare;
  isPinned: boolean;
  onTogglePin: () => void;
}

export function ParticipantTile({
  participant,
  source,
  isPinned,
  onTogglePin,
}: ParticipantTileProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const publication = participant.getTrackPublication(source);
  const videoTrack = publication?.videoTrack;
  const hasActiveVideo = Boolean(videoTrack && !publication?.isMuted);

  const isScreenShare = source === Track.Source.ScreenShare;
  const isRearCamera = !isScreenShare && isRearCameraTrack(videoTrack?.mediaStreamTrack);
  const isMirrored = participant.isLocal && !isScreenShare && !isRearCamera;

  const displayName = participant.name || 'Guest';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !videoTrack || publication?.isMuted) return;

    videoTrack.attach(el);
    return () => {
      videoTrack.detach(el);
    };
  }, [videoTrack, publication?.isMuted]);

  useEffect(() => {
    const doc = document as FullscreenDoc;
    const handleFullscreenChange = () => {
      const activeEl = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      setIsFullscreen(activeEl === containerRef.current);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current as FullscreenDiv | null;
    const video = videoRef.current as FullscreenVideo | null;
    const doc = document as FullscreenDoc;

    try {
      const currentFs = doc.fullscreenElement ?? doc.webkitFullscreenElement;

      if (currentFs) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        return;
      }

      if (container?.requestFullscreen) {
        await container.requestFullscreen();
      } else if (container?.webkitRequestFullscreen) {
        await container.webkitRequestFullscreen();
      } else if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    } catch (err) {
      console.error('Fullscreen toggle failed:', err);
    }
  }, []);

  const isSpeaking = participant.isSpeaking && !isScreenShare;

  return (
    <div
      ref={containerRef}
      onDoubleClick={isScreenShare && hasActiveVideo ? () => void toggleFullscreen() : undefined}
      className={`group relative h-full w-full overflow-hidden bg-black transition-all duration-200 ${
        isFullscreen
          ? 'rounded-none border-0'
          : `rounded-2xl border ${
              isSpeaking
                ? 'border-emerald-400/90 ring-2 ring-emerald-500/25'
                : isPinned
                  ? 'border-zinc-700'
                  : 'border-zinc-800/90 hover:border-zinc-700'
            }`
      }`}
    >
      {hasActiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-contain bg-black ${
            isMirrored ? '-scale-x-100' : ''
          }`}
        />
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#1C1C1A] via-[#151513] to-obsidian">
          <div
            className={`flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border transition ${
              isSpeaking
                ? 'bg-emerald-500/10 border-emerald-400/50 text-alabaster'
                : 'bg-white/[0.04] border-white/10 text-alabaster'
            }`}
          >
            <span className="font-serif text-2xl sm:text-3xl tracking-tight">
              {initials || 'G'}
            </span>
          </div>
          <span className="text-xs font-medium text-zinc-400">{displayName}</span>
        </div>
      )}

      {/* Top-Left Optical Context Pill (shown when pinned or sharing screen) */}
      {(isPinned || isScreenShare) && !isFullscreen && (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-obsidian/75 backdrop-blur-md border border-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-200">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isScreenShare ? 'bg-vermilion' : 'bg-emerald-400'
            }`}
          />
          <span>{isScreenShare ? 'Screen Feed' : 'Pinned · 2K'}</span>
        </div>
      )}

      {/* Pin / Unpin Action */}
      {!isFullscreen && (
        <button
          type="button"
          onClick={onTogglePin}
          className={`absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-obsidian/75 backdrop-blur-md border border-white/10 text-zinc-200 hover:bg-zinc-800 hover:text-white transition cursor-pointer ${
            isPinned ? 'opacity-100 text-vermilion border-vermilion/40' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
          aria-label={isPinned ? 'Unpin tile' : 'Pin tile'}
          title={isPinned ? 'Unpin' : 'Pin to focus (2K)'}
        >
          {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
        </button>
      )}

      {/* YouTube-Style Fullscreen Button for Screen Share Tiles */}
      {isScreenShare && hasActiveVideo && (
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-obsidian/80 backdrop-blur-md border border-white/15 text-zinc-100 hover:bg-zinc-800 transition cursor-pointer opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen screen share'}
          title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen (double-click)'}
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>
      )}

      {/* Bottom-Left Name & Audio Status Pill */}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-obsidian/75 backdrop-blur-md border border-white/10 px-3 py-1 text-xs text-alabaster">
        {isScreenShare ? (
          <Monitor className="w-3.5 h-3.5 text-vermilion shrink-0" />
        ) : (
          <span
            className={`h-1.5 w-1.5 rounded-full shrink-0 ${
              isSpeaking
                ? 'bg-emerald-400'
                : participant.isMicrophoneEnabled
                  ? 'bg-zinc-500'
                  : 'bg-vermilion'
            }`}
          />
        )}

        <span className="max-w-44 truncate font-medium">
          {displayName}
          {participant.isLocal ? ' (You)' : ''}
          {isScreenShare ? ' · Screen' : ''}
        </span>

        {!isScreenShare && !participant.isMicrophoneEnabled && (
          <MicOff className="w-3.5 h-3.5 text-vermilion shrink-0" />
        )}
      </div>
    </div>
  );
}