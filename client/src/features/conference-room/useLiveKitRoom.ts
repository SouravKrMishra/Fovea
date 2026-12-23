import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ConnectionState,
  Room,
  RoomEvent,
  type LocalParticipant,
  type Participant,
  type RemoteParticipant,
} from 'livekit-client';
import { ApiError, fetchRoomToken } from '../../lib/api';
import {
  createLiveKitRoomOptions,
  SCREEN_SHARE_2K_RESOLUTION,
} from '../../lib/livekit';
import { isScreenShareSupported } from '../../lib/media';
import type { MediaSettings } from '../../types/room.types';
import { useCodecFallbackNotifier } from './useCodecFallbackNotifier';

export function useLiveKitRoom(roomCode: string, settings: MediaSettings) {
  const roomRef = useRef<Room | null>(null);
  const initialSettingsRef = useRef(settings);

  const [roomInstance, setRoomInstance] = useState<Room | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    ConnectionState.Connecting,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [canPlaybackAudio, setCanPlaybackAudio] = useState(true);
  const [isMicEnabled, setIsMicEnabled] = useState(settings.micEnabled);
  const [isCamEnabled, setIsCamEnabled] = useState(settings.camEnabled);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  // Version counter forces clean re-renders when tracks mute/subscribe/unpublish
  const [, setTick] = useState(0);

  const { activeCodec, codecNotification, clearCodecNotification } =
    useCodecFallbackNotifier(roomInstance, connectionState);

  useEffect(() => {
    let cancelled = false;
    const initial = initialSettingsRef.current;
    const room = new Room(createLiveKitRoomOptions(initial));
    roomRef.current = room;
    setRoomInstance(room);

    const syncRoomState = () => {
      if (cancelled) return;
      const list: Participant[] = [
        room.localParticipant,
        ...Array.from(room.remoteParticipants.values()),
      ];
      setParticipants(list);
      setIsMicEnabled(room.localParticipant.isMicrophoneEnabled);
      setIsCamEnabled(room.localParticipant.isCameraEnabled);
      setIsScreenSharing(room.localParticipant.isScreenShareEnabled);
      setCanPlaybackAudio(room.canPlaybackAudio);
      setTick((n) => n + 1);
    };

    const handleConnectionState = (state: ConnectionState) => {
      if (!cancelled) setConnectionState(state);
    };

    room
      .on(RoomEvent.ConnectionStateChanged, handleConnectionState)
      .on(RoomEvent.ParticipantConnected, syncRoomState)
      .on(RoomEvent.ParticipantDisconnected, syncRoomState)
      .on(RoomEvent.TrackSubscribed, syncRoomState)
      .on(RoomEvent.TrackUnsubscribed, syncRoomState)
      .on(RoomEvent.TrackMuted, syncRoomState)
      .on(RoomEvent.TrackUnmuted, syncRoomState)
      .on(RoomEvent.LocalTrackPublished, syncRoomState)
      .on(RoomEvent.LocalTrackUnpublished, syncRoomState)
      .on(RoomEvent.ActiveSpeakersChanged, syncRoomState)
      .on(RoomEvent.AudioPlaybackStatusChanged, syncRoomState);

    async function connectToRoom() {
      try {
        setError(null);
        setConnectionState(ConnectionState.Connecting);

        const { token, livekitUrl } = await fetchRoomToken(
          roomCode,
          initial.displayName || 'Guest',
        );

        if (cancelled) return;

        await room.connect(livekitUrl, token);

        if (cancelled) {
          await room.disconnect();
          return;
        }

        // Apply speaker selection from Prep Room (Chrome/Edge)
        if (initial.audioOutputDeviceId) {
          try {
            await room.switchActiveDevice('audiooutput', initial.audioOutputDeviceId);
          } catch {
            // Browser does not support setSinkId
          }
        }

        // Apply camera & mic choices from Prep Room
        if (initial.camEnabled) {
          await room.localParticipant.setCameraEnabled(true);
        }
        if (initial.micEnabled) {
          await room.localParticipant.setMicrophoneEnabled(true);
        }

        syncRoomState();
      } catch (err) {
        if (cancelled) return;
        setConnectionState(ConnectionState.Disconnected);
        setError(
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not connect to the conference room.',
        );
      }
    }

    void connectToRoom();

    return () => {
      cancelled = true;
      room.removeAllListeners();
      void room.disconnect();
      roomRef.current = null;
      setRoomInstance(null);
    };
  }, [roomCode]);

  const clearNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const toggleMic = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !room.localParticipant.isMicrophoneEnabled;
    await room.localParticipant.setMicrophoneEnabled(next);
    setIsMicEnabled(room.localParticipant.isMicrophoneEnabled);
  }, []);

  const toggleCam = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !room.localParticipant.isCameraEnabled;
    await room.localParticipant.setCameraEnabled(next);
    setIsCamEnabled(room.localParticipant.isCameraEnabled);
  }, []);

  const toggleScreenShare = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;

    if (!isScreenShareSupported()) {
      setNotice('Screen sharing is not supported on mobile browsers.');
      return;
    }

    try {
      const next = !room.localParticipant.isScreenShareEnabled;
      await room.localParticipant.setScreenShareEnabled(next, {
        audio: true,
        resolution: SCREEN_SHARE_2K_RESOLUTION,
      });
      setIsScreenSharing(room.localParticipant.isScreenShareEnabled);
    } catch {
      // User cancelled the browser screen picker
      setIsScreenSharing(room.localParticipant.isScreenShareEnabled);
    }
  }, []);

  const switchDevice = useCallback(
    async (kind: MediaDeviceKind, deviceId: string) => {
      const room = roomRef.current;
      if (!room || !deviceId) return;
      try {
        await room.switchActiveDevice(kind, deviceId);
      } catch (err) {
        console.error(`Failed to switch ${kind}:`, err);
      }
    },
    [],
  );

  const enableAudioPlayback = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    await room.startAudio();
    setCanPlaybackAudio(room.canPlaybackAudio);
  }, []);

  const leaveRoom = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    await room.disconnect();
  }, []);

  const localParticipant = participants.find(
    (p): p is LocalParticipant => p.isLocal,
  );
  const remoteParticipants = participants.filter(
    (p): p is RemoteParticipant => !p.isLocal,
  );

  return {
    connectionState,
    error,
    notice,
    clearNotice,
    activeCodec,
    codecNotification,
    clearCodecNotification,
    participants,
    localParticipant,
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
  };
}