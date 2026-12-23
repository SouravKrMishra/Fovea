import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ConnectionState,
  RoomEvent,
  Track,
  type DataPacket_Kind,
  type RemoteParticipant,
  type Room,
} from 'livekit-client';
import { detectH265Support, type ActiveVideoCodec } from '../../lib/livekit';

const CODEC_DATA_TOPIC = 'fovea-codec';
const RECENT_JOIN_WINDOW_MS = 15_000;
const AUTO_DISMISS_MS = 8_000;

type CodecSignalMessage =
  | {
      type: 'codec:fallback';
      codec: 'h264';
      triggeredByName: string;
      triggeredByIdentity: string;
    }
  | {
      type: 'codec:active-h264';
      codec: 'h264';
      triggeredByName: string;
      triggeredByIdentity: string;
    };

export interface CodecNotification {
  id: number;
  message: string;
}

interface GenericStat {
  type?: string;
  id?: string;
  kind?: string;
  mediaType?: string;
  codecId?: string;
  mimeType?: string;
  bytesSent?: number;
  bytesReceived?: number;
}

function extractCodecFromStats(
  report: RTCStatsReport,
  rtpType: 'outbound-rtp' | 'inbound-rtp',
): ActiveVideoCodec | null {
  const codecById = new Map<string, string>();
  const rtpStats: GenericStat[] = [];

  report.forEach((raw) => {
    const stat = raw as GenericStat;
    if (stat.type === 'codec' && stat.id && stat.mimeType) {
      codecById.set(stat.id, stat.mimeType);
    } else if (
      stat.type === rtpType &&
      (stat.kind === 'video' || stat.mediaType === 'video') &&
      stat.codecId
    ) {
      rtpStats.push(stat);
    }
  });

  // Prefer the stream actively transferring bytes
  const activeRtp =
    rtpStats.find((s) => (rtpType === 'outbound-rtp' ? (s.bytesSent ?? 0) > 0 : (s.bytesReceived ?? 0) > 0)) ??
    rtpStats[0];

  if (!activeRtp?.codecId) return null;

  const mime = codecById.get(activeRtp.codecId);
  if (!mime) return null;

  if (/^video\/(h265|hevc)$/i.test(mime)) return 'h265';
  if (/^video\/h264$/i.test(mime)) return 'h264';
  return null;
}

async function readRoomActiveVideoCodec(room: Room): Promise<ActiveVideoCodec | null> {
  // 1. Check local published video tracks first (most reliable regression signal)
  const localVideoSources = [Track.Source.Camera, Track.Source.ScreenShare];
  for (const source of localVideoSources) {
    const pub = room.localParticipant.getTrackPublication(source);
    const track = pub?.videoTrack;
    if (!track || pub?.isMuted) continue;
    try {
      const report = await track.getRTCStatsReport();
      if (!report) continue;
      const detected = extractCodecFromStats(report, 'outbound-rtp');
      if (detected) return detected;
    } catch {
      // Ignore transient stats errors while track renegotiates
    }
  }

  // 2. Fallback: check subscribed remote video tracks (for viewers with camera off)
  for (const remote of room.remoteParticipants.values()) {
    for (const source of localVideoSources) {
      const pub = remote.getTrackPublication(source);
      const track = pub?.videoTrack;
      if (!track || pub?.isMuted) continue;
      try {
        const report = await track.getRTCStatsReport();
        if (!report) continue;
        const detected = extractCodecFromStats(report, 'inbound-rtp');
        if (detected) return detected;
      } catch {
        // Ignore transient stats errors
      }
    }
  }

  return null;
}

export function useCodecFallbackNotifier(
  room: Room | null,
  connectionState: ConnectionState,
) {
  const localSupportRef = useRef(detectH265Support());
  const [activeCodec, setActiveCodec] = useState<ActiveVideoCodec>(() =>
    localSupportRef.current.canDecode ? 'h265' : 'h264',
  );
  const [codecNotification, setCodecNotification] = useState<CodecNotification | null>(
    null,
  );

  const activeCodecRef = useRef<ActiveVideoCodec>(activeCodec);
  activeCodecRef.current = activeCodec;

  const notifiedFallbackRef = useRef(false);
  const lastJoinedRef = useRef<{ name: string; identity: string; joinedAt: number } | null>(
    null,
  );
  const dismissTimerRef = useRef<number | null>(null);
  const notifCounterRef = useRef(0);

  const clearCodecNotification = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    setCodecNotification(null);
  }, []);

  const showNotification = useCallback((message: string) => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }

    notifCounterRef.current += 1;
    setCodecNotification({
      id: notifCounterRef.current,
      message,
    });

    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      setCodecNotification(null);
    }, AUTO_DISMISS_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!room || connectionState !== ConnectionState.Connected) return;

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const localCanDecodeH265 = localSupportRef.current.canDecode;
    const localIdentity = room.localParticipant.identity;
    const localName = room.localParticipant.name || 'Guest';

    const sendSignal = (
      msg: CodecSignalMessage,
      destinationIdentities?: string[],
    ) => {
      try {
        const bytes = encoder.encode(JSON.stringify(msg));
        void room.localParticipant.publishData(bytes, {
          reliable: true,
          topic: CODEC_DATA_TOPIC,
          ...(destinationIdentities ? { destinationIdentities } : {}),
        });
      } catch {
        // Ignore publishData errors if disconnecting
      }
    };

    // If THIS joining device cannot decode H.265, switch & notify everyone in the room
    if (!localCanDecodeH265) {
      setActiveCodec('h264');
      activeCodecRef.current = 'h264';

      if (room.remoteParticipants.size > 0 && !notifiedFallbackRef.current) {
        notifiedFallbackRef.current = true;
        sendSignal({
          type: 'codec:fallback',
          codec: 'h264',
          triggeredByName: localName,
          triggeredByIdentity: localIdentity,
        });
        showNotification('Switched video codec to H.264 to support your device.');
      }
    }

    const handleDataReceived = (
      payload: Uint8Array,
      _participant?: RemoteParticipant,
      _kind?: DataPacket_Kind,
      topic?: string,
    ) => {
      if (topic !== CODEC_DATA_TOPIC) return;

      try {
        const parsed = JSON.parse(decoder.decode(payload)) as Partial<CodecSignalMessage>;
        if (parsed.codec !== 'h264' || !parsed.triggeredByName) return;

        setActiveCodec('h264');
        activeCodecRef.current = 'h264';

        if (parsed.type === 'codec:fallback') {
          if (notifiedFallbackRef.current) return;
          notifiedFallbackRef.current = true;

          const isSelf = parsed.triggeredByIdentity === localIdentity;
          showNotification(
            isSelf
              ? 'Switched video codec to H.264 to support your device.'
              : `Switched video codec to H.264 to support ${parsed.triggeredByName}'s device.`,
          );
        } else if (parsed.type === 'codec:active-h264') {
          if (notifiedFallbackRef.current) return;
          notifiedFallbackRef.current = true;

          showNotification(
            `Using H.264 video codec to support ${parsed.triggeredByName}'s device.`,
          );
        }
      } catch {
        // Ignore malformed data packets
      }
    };

    const inspectLiveCodec = async () => {
      const detected = await readRoomActiveVideoCodec(room);
      if (!detected) return;

      const previous = activeCodecRef.current;
      if (detected !== previous) {
        setActiveCodec(detected);
        activeCodecRef.current = detected;
      }

      // Safety net: catch actual SFU H.265 -> H.264 regression even if getCapabilities reported H.265
      if (previous === 'h265' && detected === 'h264' && !notifiedFallbackRef.current) {
        notifiedFallbackRef.current = true;

        const recentJoiner =
          lastJoinedRef.current &&
          Date.now() - lastJoinedRef.current.joinedAt <= RECENT_JOIN_WINDOW_MS
            ? lastJoinedRef.current
            : null;

        if (recentJoiner) {
          sendSignal({
            type: 'codec:fallback',
            codec: 'h264',
            triggeredByName: recentJoiner.name,
            triggeredByIdentity: recentJoiner.identity,
          });
          showNotification(
            `Switched video codec to H.264 to support ${recentJoiner.name}'s device.`,
          );
        } else {
          showNotification('Switched video codec to H.264 for device compatibility.');
        }
      }
    };

    const probeTimers: number[] = [];
    const scheduleStatsProbes = () => {
      for (const delay of [1500, 3500, 6500]) {
        const id = window.setTimeout(() => {
          void inspectLiveCodec();
        }, delay);
        probeTimers.push(id);
      }
    };

    const handleParticipantConnected = (participant: RemoteParticipant) => {
      lastJoinedRef.current = {
        name: participant.name || 'Guest',
        identity: participant.identity,
        joinedAt: Date.now(),
      };

      // If this client is H.264-only and was already here first, inform the new joiner
      if (!localCanDecodeH265) {
        sendSignal(
          {
            type: 'codec:active-h264',
            codec: 'h264',
            triggeredByName: localName,
            triggeredByIdentity: localIdentity,
          },
          [participant.identity],
        );
      } else {
        scheduleStatsProbes();
      }
    };

    const handleTrackChanged = () => {
      scheduleStatsProbes();
    };

    room
      .on(RoomEvent.DataReceived, handleDataReceived)
      .on(RoomEvent.ParticipantConnected, handleParticipantConnected)
      .on(RoomEvent.LocalTrackPublished, handleTrackChanged)
      .on(RoomEvent.TrackSubscribed, handleTrackChanged);

    // Initial check after tracks establish + lightweight 4s heartbeat
    scheduleStatsProbes();
    const intervalId = window.setInterval(() => {
      void inspectLiveCodec();
    }, 4000);

    return () => {
      room
        .off(RoomEvent.DataReceived, handleDataReceived)
        .off(RoomEvent.ParticipantConnected, handleParticipantConnected)
        .off(RoomEvent.LocalTrackPublished, handleTrackChanged)
        .off(RoomEvent.TrackSubscribed, handleTrackChanged);

      window.clearInterval(intervalId);
      for (const id of probeTimers) {
        window.clearTimeout(id);
      }
    };
  }, [room, connectionState, showNotification]);

  return {
    activeCodec,
    codecNotification,
    clearCodecNotification,
  };
}