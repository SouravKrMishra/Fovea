import { useEffect, useRef, useState } from 'react';

interface UsePreviewStreamOptions {
  camEnabled: boolean;
  micEnabled: boolean;
  videoDeviceId: string;
  audioInputDeviceId: string;
  onDevicesUnlocked?: () => void;
}

export interface ResolutionInfo {
  width: number;
  height: number;
  frameRate?: number;
}

export function usePreviewStream({
  camEnabled,
  micEnabled,
  videoDeviceId,
  audioInputDeviceId,
  onDevicesUnlocked,
}: UsePreviewStreamOptions) {
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [resolution, setResolution] = useState<ResolutionInfo | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const unlockedCallbackRef = useRef(onDevicesUnlocked);
  unlockedCallbackRef.current = onDevicesUnlocked;

  // 1. Camera preview track (isolated from mic so toggling mic never flickers video)
  useEffect(() => {
    if (!camEnabled) {
      setVideoStream(null);
      setResolution(null);
      return;
    }

    let cancelled = false;
    let activeStream: MediaStream | null = null;

    async function startCamera() {
      try {
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: 2560 },
          height: { ideal: 1440 },
          frameRate: { ideal: 30, max: 30 },
          ...(videoDeviceId ? { deviceId: { exact: videoDeviceId } } : {}),
        };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        activeStream = stream;
        setVideoStream(stream);
        setMediaError(null);

        const track = stream.getVideoTracks()[0];
        if (track) {
          const trackSettings = track.getSettings();
          if (trackSettings.width && trackSettings.height) {
            setResolution({
              width: trackSettings.width,
              height: trackSettings.height,
              frameRate: trackSettings.frameRate
                ? Math.round(trackSettings.frameRate)
                : undefined,
            });
          }
        }

        unlockedCallbackRef.current?.();
      } catch (err) {
        if (cancelled) return;
        setVideoStream(null);
        setResolution(null);
        setMediaError(formatMediaError(err, 'camera'));
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      activeStream?.getTracks().forEach((t) => t.stop());
    };
  }, [camEnabled, videoDeviceId]);

  // 2. Microphone preview track + live level meter
  useEffect(() => {
    if (!micEnabled) {
      setMicLevel(0);
      return;
    }

    let cancelled = false;
    let activeStream: MediaStream | null = null;
    let audioContext: AudioContext | null = null;
    let rafId = 0;

    async function startMicrophone() {
      try {
        const audioConstraints: MediaTrackConstraints = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(audioInputDeviceId ? { deviceId: { exact: audioInputDeviceId } } : {}),
        };

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        activeStream = stream;
        unlockedCallbackRef.current?.();

        audioContext = new AudioContext();
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const normalized = (dataArray[i] - 128) / 128;
            sum += normalized * normalized;
          }
          const rms = Math.sqrt(sum / dataArray.length);
          setMicLevel(Math.min(100, Math.round(rms * 280)));
          rafId = requestAnimationFrame(tick);
        };

        tick();
      } catch (err) {
        if (cancelled) return;
        setMicLevel(0);
        setMediaError(formatMediaError(err, 'microphone'));
      }
    }

    void startMicrophone();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      activeStream?.getTracks().forEach((t) => t.stop());
      if (audioContext && audioContext.state !== 'closed') {
        void audioContext.close();
      }
    };
  }, [micEnabled, audioInputDeviceId]);

  return { videoStream, resolution, micLevel, mediaError };
}

function formatMediaError(err: unknown, kind: 'camera' | 'microphone'): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError') {
      return `Permission denied for ${kind}. Allow access in your browser address bar.`;
    }
    if (err.name === 'NotFoundError') {
      return `No ${kind} was detected on this device.`;
    }
    if (err.name === 'NotReadableError') {
      return `Your ${kind} is already in use by another app or tab.`;
    }
    if (err.name === 'OverconstrainedError') {
      return `Selected ${kind} is unavailable. Try choosing another device.`;
    }
  }
  return `Could not access ${kind}.`;
}