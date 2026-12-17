import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  RefreshCw,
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
  const [flipRotated, setFlipRotated] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const { settings, updateSettings } = useMediaSettings();
  const { cameras, microphones, speakers } = useMediaDevices();
  const screenShareAvailable = isScreenShareSupported();
  const canFlipCamera = cameras.length > 1;

  // Close settings on outside click (desktop) or Escape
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

  // Desktop keyboard shortcuts: M (mute), V (camera)
  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        onToggleMic();
      } else if (key === 'v') {
        e.preventDefault();
        onToggleCam();
      }
    };

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [onToggleMic, onToggleCam]);

  const handleFlipCamera = () => {
    if (!isCamEnabled || cameras.length < 2) return;
    const currentIndex = cameras.findIndex(
      (c) => c.deviceId === settings.videoDeviceId,
    );
    const nextCamera = cameras[(currentIndex + 1) % cameras.length];
    if (!nextCamera?.deviceId) return;

    setFlipRotated((r) => !r);
    updateSettings({ videoDeviceId: nextCamera.deviceId });
    onSwitchDevice('videoinput', nextCamera.deviceId);
  };

  const deviceForm = (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400">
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
          className="w-full rounded-xl bg-[#0E0E0D] border border-white/10 px-3 py-2.5 text-xs sm:text-sm text-alabaster focus:border-white/30 focus:outline-none"
        >
          {cameras.map((cam, idx) => (
            <option key={cam.deviceId || idx} value={cam.deviceId}>
              {cam.label || `Camera ${idx + 1}`}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400">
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
          className="w-full rounded-xl bg-[#0E0E0D] border border-white/10 px-3 py-2.5 text-xs sm:text-sm text-alabaster focus:border-white/30 focus:outline-none"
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
          <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400">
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
            className="w-full rounded-xl bg-[#0E0E0D] border border-white/10 px-3 py-2.5 text-xs sm:text-sm text-alabaster focus:border-white/30 focus:outline-none"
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
  );

  return (
    <div ref={wrapperRef} className="relative flex items-center justify-center">
      {/* Desktop Popover */}
      {settingsOpen && (
        <div className="hidden sm:block absolute bottom-16 w-80 rounded-3xl bg-[#191917]/95 backdrop-blur-2xl border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-5 space-y-4 z-40">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
              Studio Devices
            </p>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Close device settings"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {deviceForm}
          <p className="pt-1 border-t border-white/[0.08] font-mono text-[10px] text-zinc-500">
            Shortcuts: M mute · V camera
          </p>
        </div>
      )}

      {/* Mobile Native Bottom Sheet */}
      {settingsOpen && (
        <div
          className="sm:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-[#191917] border-t border-white/12 px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-white/20" />
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-300">
                Studio Devices
              </p>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-zinc-200"
                aria-label="Close device settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {deviceForm}
          </div>
        </div>
      )}

      {/* Floating Glass Control Dock */}
      <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#181816]/90 backdrop-blur-2xl border border-white/12 px-2.5 sm:px-3 py-2 shadow-[0_18px_45px_rgba(0,0,0,0.75)]">
        <button
          type="button"
          onClick={onToggleMic}
          className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border transition active:scale-95 cursor-pointer ${
            isMicEnabled
              ? 'bg-white/[0.07] border-white/10 hover:bg-white/[0.14] text-alabaster'
              : 'bg-vermilion border-vermilion hover:bg-vermilion/90 text-white'
          }`}
          aria-label={isMicEnabled ? 'Mute microphone' : 'Unmute microphone'}
          title={isMicEnabled ? 'Mute (M)' : 'Unmute (M)'}
        >
          {isMicEnabled ? (
            <Mic className="w-[18px] h-[18px]" />
          ) : (
            <MicOff className="w-[18px] h-[18px]" />
          )}
        </button>

        {/* Camera Toggle + Smoothly Collapsible Flip Button */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={onToggleCam}
            className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border transition active:scale-95 cursor-pointer ${
              isCamEnabled
                ? 'bg-white/[0.07] border-white/10 hover:bg-white/[0.14] text-alabaster'
                : 'bg-vermilion border-vermilion hover:bg-vermilion/90 text-white'
            }`}
            aria-label={isCamEnabled ? 'Turn off camera' : 'Turn on camera'}
            title={isCamEnabled ? 'Turn off camera (V)' : 'Turn on camera (V)'}
          >
            {isCamEnabled ? (
              <Video className="w-[18px] h-[18px]" />
            ) : (
              <VideoOff className="w-[18px] h-[18px]" />
            )}
          </button>

          {canFlipCamera && (
            <div
              className={`md:hidden overflow-hidden transition-[width,margin,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCamEnabled
                  ? 'w-11 ml-1.5 opacity-100 scale-100'
                  : 'w-0 ml-0 opacity-0 scale-75 pointer-events-none'
              }`}
              aria-hidden={!isCamEnabled}
            >
              <button
                type="button"
                onClick={handleFlipCamera}
                tabIndex={isCamEnabled ? 0 : -1}
                className="flex h-11 w-11 items-center justify-center rounded-full border bg-white/[0.07] border-white/10 hover:bg-white/[0.14] text-alabaster transition active:scale-95 cursor-pointer"
                aria-label="Switch front or rear camera"
                title="Flip camera"
              >
                <RefreshCw
                  className={`w-[18px] h-[18px] transition-transform duration-300 ${
                    flipRotated ? 'rotate-180' : 'rotate-0'
                  }`}
                />
              </button>
            </div>
          )}
        </div>

        {screenShareAvailable && (
          <button
            type="button"
            onClick={onToggleScreenShare}
            className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border transition active:scale-95 cursor-pointer ${
              isScreenSharing
                ? 'bg-alabaster border-alabaster text-ink hover:bg-white'
                : 'bg-white/[0.07] border-white/10 hover:bg-white/[0.14] text-alabaster'
            }`}
            aria-label={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
            title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
          >
            {isScreenSharing ? (
              <MonitorOff className="w-[18px] h-[18px]" />
            ) : (
              <Monitor className="w-[18px] h-[18px]" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setSettingsOpen((open) => !open)}
          className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border transition active:scale-95 cursor-pointer ${
            settingsOpen
              ? 'bg-alabaster border-alabaster text-ink'
              : 'bg-white/[0.07] border-white/10 hover:bg-white/[0.14] text-alabaster'
          }`}
          aria-label="Audio and video settings"
          title="Audio & video devices"
        >
          <SlidersHorizontal className="w-[18px] h-[18px]" />
        </button>

        <div className="h-6 w-px bg-white/12 mx-0.5 sm:mx-1" />

        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-vermilion hover:bg-vermilion/90 px-4 sm:px-5 h-11 sm:h-12 text-xs sm:text-sm font-semibold text-white transition active:scale-95 cursor-pointer"
          aria-label="Leave conference room"
        >
          <PhoneOff className="w-[18px] h-[18px]" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </div>
  );
}