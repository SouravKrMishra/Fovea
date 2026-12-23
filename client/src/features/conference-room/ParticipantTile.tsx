import { useEffect, useRef, useState } from 'react';
import { Track, type Participant } from 'livekit-client';
import {
  Maximize2,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  Pin,
  PinOff,
  RotateCw,
  Scan,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isRearCameraTrack } from '../../lib/media';
import { useFullscreenPlayer } from './useFullscreenPlayer';

interface ParticipantTileProps {
  participant: Participant;
  source: Track.Source.Camera | Track.Source.ScreenShare;
  isPinned: boolean;
  onTogglePin: () => void;
  compact?: boolean;
  isPiP?: boolean;
  isLocallyAudioMuted?: boolean;
  isLocallyVideoStopped?: boolean;
  onToggleLocalAudio?: () => void;
  onToggleLocalVideo?: () => void;
}

export function ParticipantTile({
  participant,
  source,
  isPinned,
  onTogglePin,
  compact = false,
  isPiP = false,
  isLocallyAudioMuted = false,
  isLocallyVideoStopped = false,
  onToggleLocalAudio,
  onToggleLocalVideo,
}: ParticipantTileProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Default to uncropped full-frame view on every user's side
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const [videoAspect, setVideoAspect] = useState<number | null>(null);

  const isScreenShare = source === Track.Source.ScreenShare;
  const publication = participant.getTrackPublication(source);
  const videoTrack = publication?.videoTrack;

  // Screen share audio availability (stays true while locally unsubscribed so you can unmute)
  const screenAudioPub = isScreenShare
    ? participant.getTrackPublication(Track.Source.ScreenShareAudio)
    : undefined;
  const hasScreenAudio = Boolean(screenAudioPub && !screenAudioPub.isMuted);

  // Subscriber-only local mute / video stop flags
  const isVideoStoppedForViewer = !participant.isLocal && isLocallyVideoStopped;
  const isAudioMutedForViewer =
    !participant.isLocal && isLocallyAudioMuted && (!isScreenShare || hasScreenAudio);

  const hasActiveVideo = Boolean(
    videoTrack && !publication?.isMuted && !isVideoStoppedForViewer,
  );

  const isRearCamera = !isScreenShare && isRearCameraTrack(videoTrack?.mediaStreamTrack);
  const isMirrored = participant.isLocal && !isScreenShare && !isRearCamera;

  const {
    isFullscreen,
    isPseudoFullscreen,
    isCssRotated,
    effectiveOrientation,
    controlsVisible,
    toggleFullscreen,
    toggleOrientation,
    keepControlsAlive,
    handlePointerMove,
    handlePointerDown,
    handlePointerUp,
  } = useFullscreenPlayer({
    containerRef,
    enabled: isScreenShare && hasActiveVideo && !compact,
  });

  const hideFullscreenChrome = isFullscreen && !controlsVisible;

  const displayName = participant.name || 'Guest';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !videoTrack || !hasActiveVideo) {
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
  }, [videoTrack, hasActiveVideo]);

  const isSpeaking = participant.isSpeaking && !isScreenShare && !isAudioMutedForViewer;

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
      data-no-pull-refresh={isFullscreen ? 'true' : undefined}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onClick={compact ? onTogglePin : undefined}
      onDoubleClick={
        isScreenShare && hasActiveVideo && !compact
          ? () => void toggleFullscreen()
          : undefined
      }
      style={isFullscreen ? undefined : pipStyle}
      className={`group overflow-hidden bg-[#0E0E0D] transition-all duration-300 ease-out select-none ${
        compact ? 'cursor-pointer' : ''
      } ${hideFullscreenChrome ? 'cursor-none' : ''} ${
        isPseudoFullscreen
          ? 'fixed inset-0 z-[100] h-[100dvh] w-[100dvw] rounded-none border-0 bg-black'
          : isFullscreen
            ? 'relative h-full w-full rounded-none border-0 bg-black'
            : `relative ${sizeClass} ${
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
          className={
            isFullscreen && isCssRotated
              ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 w-[100dvh] h-[100dvw] max-w-none max-h-none object-contain bg-black'
              : `h-full w-full ${videoFitClass} ${isMirrored ? '-scale-x-100' : ''}`
          }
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
            {isScreenShare && isVideoStoppedForViewer ? (
              <MonitorOff
                className={compact ? 'w-4 h-4 text-zinc-400' : 'w-6 h-6 text-zinc-400'}
              />
            ) : (
              <span
                className={`font-serif tracking-tight ${
                  compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
                }`}
              >
                {initials || 'G'}
              </span>
            )}
          </div>

          {!compact && (
            <div className="flex flex-col items-center gap-2 max-w-[85%]">
              <span className="text-xs font-medium text-zinc-400 truncate max-w-full">
                {isVideoStoppedForViewer
                  ? isScreenShare
                    ? `${displayName} · Stream paused for you`
                    : `${displayName} · Video off for you`
                  : displayName}
              </span>

              {isVideoStoppedForViewer && onToggleLocalVideo && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLocalVideo();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 px-3 py-1 text-[11px] font-medium text-alabaster transition cursor-pointer"
                >
                  {isScreenShare ? (
                    <>
                      <Monitor className="w-3 h-3" />
                      Show stream
                    </>
                  ) : (
                    <>
                      <Video className="w-3 h-3" />
                      Show video
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Subtle bottom vignette so labels stay legible over bright video */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 via-black/20 to-transparent transition-opacity duration-300 ${
          hideFullscreenChrome ? 'opacity-0' : 'opacity-100'
        }`}
      />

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
          {/* Local Mute: Camera tile mutes user (mic + stream); Screen tile mutes stream audio only */}
          {!participant.isLocal &&
            onToggleLocalAudio &&
            (!isScreenShare || hasScreenAudio) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleLocalAudio();
                }}
                className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md border transition cursor-pointer ${
                  isAudioMutedForViewer
                    ? 'opacity-100 bg-vermilion/25 border-vermilion/65 text-vermilion hover:bg-vermilion/35'
                    : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100 bg-black/55 border-white/12 text-zinc-200 hover:bg-black/80 hover:text-white'
                }`}
                aria-label={
                  isScreenShare
                    ? isAudioMutedForViewer
                      ? 'Unmute stream audio for me'
                      : 'Mute stream audio for me'
                    : isAudioMutedForViewer
                      ? 'Unmute user audio for me'
                      : 'Mute user and stream audio for me'
                }
                title={
                  isScreenShare
                    ? isAudioMutedForViewer
                      ? 'Unmute stream audio for me'
                      : 'Mute stream audio only (keep hearing user)'
                    : isAudioMutedForViewer
                      ? 'Unmute user for me'
                      : 'Mute user & their stream audio (only you)'
                }
              >
                {isAudioMutedForViewer ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}

          {/* Local Video Stop: pauses this camera or screen stream only for you */}
          {!participant.isLocal && onToggleLocalVideo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLocalVideo();
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md border transition cursor-pointer ${
                isVideoStoppedForViewer
                  ? 'opacity-100 bg-vermilion/25 border-vermilion/65 text-vermilion hover:bg-vermilion/35'
                  : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100 bg-black/55 border-white/12 text-zinc-200 hover:bg-black/80 hover:text-white'
              }`}
              aria-label={
                isScreenShare
                  ? isVideoStoppedForViewer
                    ? 'Show stream video for me'
                    : 'Stop stream video for me'
                  : isVideoStoppedForViewer
                    ? 'Show camera video for me'
                    : 'Stop camera video for me'
              }
              title={
                isScreenShare
                  ? isVideoStoppedForViewer
                    ? 'Show stream video for me'
                    : 'Stop stream video (only you)'
                  : isVideoStoppedForViewer
                    ? 'Show camera video for me'
                    : 'Stop camera video (only you)'
              }
            >
              {isScreenShare ? (
                isVideoStoppedForViewer ? (
                  <MonitorOff className="w-3.5 h-3.5" />
                ) : (
                  <Monitor className="w-3.5 h-3.5" />
                )
              ) : isVideoStoppedForViewer ? (
                <VideoOff className="w-3.5 h-3.5" />
              ) : (
                <Video className="w-3.5 h-3.5" />
              )}
            </button>
          )}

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

      {/* Bottom-Right Fullscreen, Stream Mute & Portrait/Landscape Switcher for Screen Share */}
      {isScreenShare && hasActiveVideo && !compact && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className={`absolute right-3 z-10 flex items-center gap-2 transition-opacity duration-300 ${
            isFullscreen ? 'bottom-[calc(0.75rem+env(safe-area-inset-bottom))]' : 'bottom-3'
          } ${
            hideFullscreenChrome
              ? 'opacity-0 pointer-events-none'
              : isFullscreen
                ? 'opacity-100'
                : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          {isFullscreen && !participant.isLocal && hasScreenAudio && onToggleLocalAudio && (
            <button
              type="button"
              onClick={() => {
                keepControlsAlive();
                onToggleLocalAudio();
              }}
              className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md border transition active:scale-95 cursor-pointer ${
                isAudioMutedForViewer
                  ? 'bg-vermilion/30 border-vermilion/70 text-vermilion hover:bg-vermilion/40'
                  : 'bg-black/65 border-white/15 text-zinc-100 hover:bg-black/85'
              }`}
              aria-label={
                isAudioMutedForViewer
                  ? 'Unmute stream audio for me'
                  : 'Mute stream audio for me'
              }
              title={isAudioMutedForViewer ? 'Unmute stream audio' : 'Mute stream audio'}
            >
              {isAudioMutedForViewer ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          )}

          {isFullscreen && (
            <button
              type="button"
              onClick={() => {
                keepControlsAlive();
                void toggleOrientation();
              }}
              className="inline-flex items-center gap-1.5 h-9 rounded-full bg-black/65 backdrop-blur-md border border-white/15 px-3 text-xs font-medium text-zinc-100 hover:bg-black/85 transition active:scale-95 cursor-pointer"
              aria-label={
                effectiveOrientation === 'landscape'
                  ? 'Switch to portrait mode'
                  : 'Switch to landscape mode'
              }
              title={
                effectiveOrientation === 'landscape'
                  ? 'Switch to portrait mode'
                  : 'Switch to landscape mode'
              }
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="font-mono text-[10px] uppercase tracking-wider">
                {effectiveOrientation === 'landscape' ? 'Portrait' : 'Landscape'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              keepControlsAlive();
              void toggleFullscreen();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-zinc-100 hover:bg-black/85 transition active:scale-95 cursor-pointer"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen screen share'}
            title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen (double-click)'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      )}

      {/* Bottom-Left Name & Speaking Status Pill */}
      <div
        className={`absolute flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-alabaster max-w-[calc(100%-0.75rem)] transition-opacity duration-300 ${
          hideFullscreenChrome ? 'opacity-0 pointer-events-none' : 'opacity-100'
        } ${
          compact
            ? 'bottom-1.5 left-1.5 px-2 py-0.5 text-[10px]'
            : isFullscreen
              ? 'bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-3 px-2.5 py-1 text-xs'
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

        {isAudioMutedForViewer && (
          <VolumeX
            className="w-3 h-3 text-vermilion shrink-0"
            aria-label={isScreenShare ? 'Stream audio muted for you' : 'Muted for you'}
          />
        )}
      </div>
    </div>
  );
}