import { BackupCodecPolicy, VideoPresets, type RoomOptions } from 'livekit-client';
import type { MediaSettings } from '../types/room.types';

export type ActiveVideoCodec = 'h265' | 'h264';

export interface H265SupportInfo {
  canEncode: boolean;
  canDecode: boolean;
  supported: boolean;
}

export const SCREEN_SHARE_2K_RESOLUTION = VideoPresets.h1440.resolution;

function hasHevcMime(codecs?: ReadonlyArray<{ mimeType: string }>): boolean {
  if (!codecs) return false;
  return codecs.some((c) => /^video\/(h265|hevc)$/i.test(c.mimeType));
}

export function detectH265Support(): H265SupportInfo {
  if (typeof window === 'undefined') {
    return { canEncode: true, canDecode: true, supported: true };
  }

  const receiverCaps =
    typeof RTCRtpReceiver !== 'undefined' &&
    typeof RTCRtpReceiver.getCapabilities === 'function'
      ? RTCRtpReceiver.getCapabilities('video')
      : null;

  const senderCaps =
    typeof RTCRtpSender !== 'undefined' &&
    typeof RTCRtpSender.getCapabilities === 'function'
      ? RTCRtpSender.getCapabilities('video')
      : null;

  const canDecode = hasHevcMime(receiverCaps?.codecs);
  const canEncode = hasHevcMime(senderCaps?.codecs);

  return {
    canEncode,
    canDecode,
    supported: canDecode && canEncode,
  };
}

export function createLiveKitRoomOptions(settings: MediaSettings): RoomOptions {
  return {
    adaptiveStream: {
      pixelDensity: 'screen',
      pauseVideoInBackground: true,
    },
    // Keeps backup H.264 paused until an incompatible viewer actually subscribes
    dynacast: true,

    videoCaptureDefaults: {
      resolution: VideoPresets.h1440.resolution, // 2560x1440 @ 30fps
      deviceId: settings.videoDeviceId || undefined,
    },

    audioCaptureDefaults: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      deviceId: settings.audioInputDeviceId || undefined,
    },

    publishDefaults: {
      simulcast: true,
      videoCodec: 'h265',
      backupCodec: {
        codec: 'h264',
        encoding: {
          maxBitrate: 8_000_000, // Higher cap for H.264 to match H.265 sharpness
          maxFramerate: 30,
        },
      },
      // Regresses the room to H.264 on incompatible join (avoids 2x sender upload)
      backupCodecPolicy: BackupCodecPolicy.PREFER_REGRESSION,
      degradationPreference: 'maintain-resolution',
      videoEncoding: {
        maxBitrate: 5_000_000, // H.265 achieves ~8 Mbps H.264 clarity at ~5 Mbps
        maxFramerate: 30,
      },
      videoSimulcastLayers: [VideoPresets.h720],
      screenShareEncoding: {
        maxBitrate: 5_500_000,
        maxFramerate: 30,
      },
      screenShareSimulcastLayers: [VideoPresets.h720, VideoPresets.h1080],
    },
  };
}