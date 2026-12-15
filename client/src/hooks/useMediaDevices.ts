import { useCallback, useEffect, useState } from 'react';

export interface MediaDeviceLists {
  cameras: MediaDeviceInfo[];
  microphones: MediaDeviceInfo[];
  speakers: MediaDeviceInfo[];
}

export function useMediaDevices() {
  const [devices, setDevices] = useState<MediaDeviceLists>({
    cameras: [],
    microphones: [],
    speakers: [],
  });

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;

    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices({
        cameras: all.filter((d) => d.kind === 'videoinput'),
        microphones: all.filter((d) => d.kind === 'audioinput'),
        speakers: all.filter((d) => d.kind === 'audiooutput'),
      });
    } catch (err) {
      console.error('Failed to enumerate media devices:', err);
    }
  }, []);

  useEffect(() => {
    void refreshDevices();

    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;

    const handleChange = () => {
      void refreshDevices();
    };

    mediaDevices.addEventListener('devicechange', handleChange);
    return () => {
      mediaDevices.removeEventListener('devicechange', handleChange);
    };
  }, [refreshDevices]);

  return { ...devices, refreshDevices };
}