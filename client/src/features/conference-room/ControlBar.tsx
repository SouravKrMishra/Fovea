import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  SlidersHorizontal,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { useMediaSettings } from '../../context/MediaSettingsContext';
import { useMediaDevices } from '../../hooks/useMediaDevices';
import { isScreenShareSupported } from '../../lib/media';

interface ControlBarProps {
  isMicEnabled: boolean;
  isCamEnabled: boolean;
  isScreenSharing: boolean;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onToggleScreenShare: () => void;
  onSwitchDevice: (kind: MediaDeviceKind, deviceId: string) => void;
  onLeave: () => void;
}

export function ControlBar({
  isMicEnabled,
  isCamEnabled,
  isScreenSharing,
  onToggleMic,
  onToggleCam,
  onToggleScreenShare,
  onSwitchDevice,
  onLeave,
}: ControlBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const { settings, updateSettings } = useMediaSettings();
  const { cameras, microphones, speakers } = useMediaDevices();
  const screenShareAvailable = isScreenShareSupported();

  // Close device popover on outside click or Escape
  useEffect(() => {
    if (!settingsOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsOpen]);

  return (
    <div ref={wrapperRef} className="relative flex items-center justify-center">
      {/* Hardware Switcher Popover */}
      {settingsOpen && (
        <div className="absolute bottom-16 w-[min(21rem,calc(100vw-2rem))] rounded-3xl bg-[#1A1A18]/95 backdrop-blur-xl border border-white/10 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.8)] p-5 space-y-4 z-30">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
              Studio Devices
            </p>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Close device settings"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
              <Camera className="w-3.5 h-3.5" />
              Camera
            </label>
            <select
              value={settings.videoDeviceId}
              onChange={(e) => {
                const id = e.target.value;
                updateSettings({ videoDeviceId: id });
                onSwitchDevice('videoinput', id);
              }}
              className="w-full rounded-xl bg-obsidian border border-zinc-800 px-3 py-2 text-xs text-alabaster focus:border-zinc-500 focus:outline-none"
            >
              {cameras.map((cam, idx) => (
                <option key={cam.deviceId || idx} value={cam.deviceId}>
                  {cam.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
              <Mic className="w-3.5 h-3.5" />
              Microphone
            </label>
            <select
              value={settings.audioInputDeviceId}
              onChange={(e) => {
                const id = e.target.value;
                updateSettings({ audioInputDeviceId: id });
                onSwitchDevice('audioinput', id);
              }}
              className="w-full rounded-xl bg-obsidian border border-zinc-800 px-3 py-2 text-xs text-alabaster focus:border-zinc-500 focus:outline-none"
            >
              {microphones.map((mic, idx) => (
                <option key={mic.deviceId || idx} value={mic.deviceId}>
                  {mic.label || `Microphone ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>

          {speakers.length > 0 && (
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                <Volume2 className="w-3.5 h-3.5" />
                Speaker Output
              </label>
              <select
                value={settings.audioOutputDeviceId}
                onChange={(e) => {
                  const id = e.target.value;
                  updateSettings({ audioOutputDeviceId: id });
                  onSwitchDevice('audiooutput', id);
                }}
                className="w-full rounded-xl bg-obsidian border border-zinc-800 px-3 py-2 text-xs text-alabaster focus:border-zinc-500 focus:outline-none"
              >
                {speakers.map((spk, idx) => (
                  <option key={spk.deviceId || idx} value={spk.deviceId}>
                    {spk.label || `Speaker ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Floating Obsidian Control Deck */}
      <div className="flex items-center gap-2 sm:gap-2.5 rounded-full bg-[#1A1A18]/95 backdrop-blur-xl border border-white/10 px-3 py-2 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.8)]">
        <button
          type="button"
          onClick={onToggleMic}
          className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer ${
            isMicEnabled
              ? 'bg-zinc-900 border-zinc-700/80 hover:bg-zinc-800 text-alabaster'
              : 'bg-vermilion border-vermilion hover:bg-vermilion/90 text-white'
          }`}
          aria-label={isMicEnabled ? 'Mute microphone' : 'Unmute microphone'}
          title={isMicEnabled ? 'Mute microphone' : 'Unmute microphone'}
        >
          {isMicEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleCam}
          className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer ${
            isCamEnabled
              ? 'bg-zinc-900 border-zinc-700/80 hover:bg-zinc-800 text-alabaster'
              : 'bg-vermilion border-vermilion hover:bg-vermilion/90 text-white'
          }`}
          aria-label={isCamEnabled ? 'Turn off camera' : 'Turn on camera'}
          title={isCamEnabled ? 'Turn off camera' : 'Turn on camera'}
        >
          {isCamEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
        </button>

        {screenShareAvailable && (
          <button
            type="button"
            onClick={onToggleScreenShare}
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer ${
              isScreenSharing
                ? 'bg-alabaster border-alabaster text-ink hover:bg-white'
                : 'bg-zinc-900 border-zinc-700/80 hover:bg-zinc-800 text-alabaster'
            }`}
            aria-label={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
            title={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
          >
            {isScreenSharing ? (
              <MonitorOff className="w-4 h-4" />
            ) : (
              <Monitor className="w-4 h-4" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setSettingsOpen((open) => !open)}
          className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer ${
            settingsOpen
              ? 'bg-alabaster border-alabaster text-ink'
              : 'bg-zinc-900 border-zinc-700/80 hover:bg-zinc-800 text-alabaster'
          }`}
          aria-label="Audio and video settings"
          title="Audio & video devices"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>

        <div className="h-6 w-px bg-white/10 mx-1" />

        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-2 rounded-full bg-vermilion hover:bg-vermilion/90 px-4 sm:px-5 h-11 text-xs sm:text-sm font-semibold text-white transition cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </div>
  );
}