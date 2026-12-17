import { useCallback, useEffect, useRef, useState } from 'react';
import { Track, type Participant } from 'livekit-client';
import {
  Maximize2,
  MicOff,
  Minimize2,
  Monitor,
  Pin,
  PinOff,
  Scan,
} from 'lucide-react';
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
  compact?: boolean;
  isPiP?: boolean;
}

export function ParticipantTile({
  participant,
  source,
  isPinned,
  onTogglePin,
  compact = false,
  isPiP = false,
}: ParticipantTileProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Default to uncropped full-frame view on every user's side
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const [videoAspect, setVideoAspect] = useState<number | null>(null);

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
    if (!el || !videoTrack || publication?.isMuted) {
      setVideoAspect(null);
      return;
    }

    const syncAspect = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        setVideoAspect(el.videoWidth / el.videoHeight);
      }
    };

    videoTrack.attach(el);
    el.addEventListener('loadedmetadata', syncAspect);
    el.addEventListener('resize', syncAspect);
    syncAspect();

    return () => {
      el.removeEventListener('loadedmetadata', syncAspect);
      el.removeEventListener('resize', syncAspect);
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

  // Never crop local video, screen shares, or PiP tiles; remote tiles default to uncropped too
  const effectiveFit =
    isScreenShare || participant.isLocal || isPiP || compact ? 'contain' : fitMode;

  const videoFitClass =
    effectiveFit === 'cover' ? 'object-cover' : 'object-contain bg-transparent';

  // Adaptive PiP sizing: hugs the exact camera frame (portrait or landscape) with zero black bars
  const clampedPiPAspect =
    videoAspect !== null ? Math.min(Math.max(videoAspect, 0.5), 2) : null;
  const isLandscapePiP = clampedPiPAspect !== null && clampedPiPAspect >= 1;

  const sizeClass = isPiP
    ? hasActiveVideo && clampedPiPAspect !== null
      ? isLandscapePiP
        ? 'w-[148px] sm:w-48 md:w-56'
        : 'w-[96px] sm:w-32 md:w-36'
      : 'w-[100px] aspect-[3/4] sm:w-44 sm:aspect-video'
    : 'h-full w-full';

  const pipStyle =
    isPiP && hasActiveVideo && clampedPiPAspect !== null
      ? { aspectRatio: `${clampedPiPAspect}` }
      : undefined;

  return (
    <div
      ref={containerRef}
      style={pipStyle}
      onClick={compact ? onTogglePin : undefined}
      onDoubleClick={
        isScreenShare && hasActiveVideo && !compact
          ? () => void toggleFullscreen()
          : undefined
      }
      className={`group relative ${sizeClass} overflow-hidden bg-[#0E0E0D] transition-all duration-300 ease-out select-none ${
        compact ? 'cursor-pointer' : ''
      } ${
        isFullscreen
          ? 'rounded-none border-0'
          : `${
              isPiP
                ? 'rounded-2xl shadow-[0_18px_45px_rgba(0,0,0,0.75)]'
                : 'rounded-2xl sm:rounded-[22px]'
            } border ${
              isSpeaking
                ? 'border-emerald-400/80 ring-2 ring-emerald-400/20'
                : isPiP
                  ? 'border-white/20 hover:border-white/35'
                  : 'border-white/[0.08] hover:border-white/[0.16]'
            }`
      }`}
    >
      {hasActiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full ${videoFitClass} ${isMirrored ? '-scale-x-100' : ''}`}
        />
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center gap-2.5 bg-[radial-gradient(circle_at_50%_35%,#22211E_0%,#121210_68%,#0B0B0A_100%)]">
          <div
            className={`flex items-center justify-center rounded-full border transition ${
              compact ? 'h-11 w-11 sm:h-12 sm:w-12' : 'h-16 w-16 sm:h-20 sm:w-20'
            } ${
              isSpeaking
                ? 'bg-emerald-500/15 border-emerald-400/50 text-alabaster scale-105'
                : 'bg-white/[0.05] border-white/10 text-alabaster'
            }`}
          >
            <span
              className={`font-serif tracking-tight ${
                compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              {initials || 'G'}
            </span>
          </div>
          {!compact && (
            <span className="text-xs font-medium text-zinc-400 max-w-[80%] truncate">
              {displayName}
            </span>
          )}
        </div>
      )}

      {/* Subtle bottom vignette so labels stay legible over bright video */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

      {/* Top-Left Optical Badge */}
      {!compact && !isFullscreen && (isPinned || isScreenShare) && (
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-100">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isScreenShare ? 'bg-vermilion' : 'bg-emerald-400'
            }`}
          />
          <span>{isScreenShare ? 'Screen' : 'Pinned'}</span>
        </div>
      )}

      {/* Top-Right Action Cluster */}
      {!compact && !isFullscreen && (
        <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 flex items-center gap-1.5">
          {/* Optional Zoom-to-Fill only on remote camera tiles (always starts uncropped) */}
          {!isScreenShare && !participant.isLocal && hasActiveVideo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'));
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-full bg-black/55 backdrop-blur-md border border-white/12 text-zinc-200 hover:bg-black/80 hover:text-white transition cursor-pointer ${
                fitMode === 'cover'
                  ? 'opacity-100 border-white/35 text-white'
                  : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
              }`}
              aria-label={fitMode === 'contain' ? 'Zoom to fill tile' : 'Show full uncropped frame'}
              title={fitMode === 'contain' ? 'Zoom to fill tile' : 'Show full frame'}
            >
              <Scan className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin();
            }}
            className={`flex h-8 w-8 items-center justify-center rounded-full bg-black/55 backdrop-blur-md border transition cursor-pointer ${
              isPinned
                ? 'opacity-100 border-vermilion/60 text-vermilion hover:bg-black/80'
                : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100 border-white/12 text-zinc-200 hover:bg-black/80 hover:text-white'
            }`}
            aria-label={isPinned ? 'Unpin tile' : 'Pin tile'}
            title={isPinned ? 'Unpin' : 'Pin to stage'}
          >
            {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      {/* Fullscreen Button for Screen Share */}
      {isScreenShare && hasActiveVideo && !compact && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleFullscreen();
          }}
          className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-zinc-100 hover:bg-black/85 transition cursor-pointer"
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

      {/* Bottom-Left Name & Speaking Status Pill */}
      <div
        className={`absolute flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-alabaster max-w-[calc(100%-0.75rem)] ${
          compact
            ? 'bottom-1.5 left-1.5 px-2 py-0.5 text-[10px]'
            : 'bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 px-2.5 py-1 text-xs'
        }`}
      >
        {isScreenShare ? (
          <Monitor className="w-3 h-3 text-vermilion shrink-0" />
        ) : isSpeaking ? (
          <span className="flex items-end gap-[2px] h-3 shrink-0" aria-label="Speaking">
            <span className="w-[2px] h-full rounded-full bg-emerald-400 origin-bottom animate-fovea-bar-1" />
            <span className="w-[2px] h-full rounded-full bg-emerald-400 origin-bottom animate-fovea-bar-2" />
            <span className="w-[2px] h-full rounded-full bg-emerald-400 origin-bottom animate-fovea-bar-3" />
          </span>
        ) : !participant.isMicrophoneEnabled ? (
          <MicOff className="w-3 h-3 text-vermilion shrink-0" />
        ) : null}

        <span className="truncate font-medium">
          {participant.isLocal && compact ? 'You' : displayName}
          {participant.isLocal && !compact ? ' (You)' : ''}
          {isScreenShare && !compact ? ' · Screen' : ''}
        </span>
      </div>
    </div>
  );
}