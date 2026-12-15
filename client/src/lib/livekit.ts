import { VideoPresets, type RoomOptions } from 'livekit-client';
import type { MediaSettings } from '../types/room.types';

export const SCREEN_SHARE_2K_RESOLUTION = VideoPresets.h1440.resolution;

export function createLiveKitRoomOptions(settings: MediaSettings): RoomOptions {
  return {
    adaptiveStream: false,
    dynacast: false,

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
      simulcast: false,
      // Hardware-accelerated GPU encoding on phones & laptops (avoids VP9 CPU blur/color artifacts)
      videoCodec: 'h264',
      // Prevents publishing two encoders at the same time
      backupCodec: false,
      // Keep camera resolution crisp instead of downscaling to protect 30fps
      degradationPreference: 'maintain-resolution',
      videoEncoding: {
        maxBitrate: 8_000_000, // 8 Mbps ceiling for clean 1080p/1440p camera detail
        maxFramerate: 30,
      },
      // Only one fallback layer (720p) + full native layer — no blurry 360p/540p floor
      videoSimulcastLayers: [VideoPresets.h720],
      screenShareEncoding: {
        maxBitrate: 6_500_000,
        maxFramerate: 30,
      },
      screenShareSimulcastLayers: [VideoPresets.h720, VideoPresets.h1080],
    },
  };
}