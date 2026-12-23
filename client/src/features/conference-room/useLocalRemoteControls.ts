import { useCallback, useEffect, useRef, useState } from 'react';
import { Track, type RemoteParticipant } from 'livekit-client';

export function useLocalRemoteControls(remoteParticipants: RemoteParticipant[]) {
  const [mutedUserMicIds, setMutedUserMicIds] = useState<Set<string>>(() => new Set());
  const [mutedScreenAudioIds, setMutedScreenAudioIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [stoppedCameraIds, setStoppedCameraIds] = useState<Set<string>>(() => new Set());
  const [stoppedScreenVideoIds, setStoppedScreenVideoIds] = useState<Set<string>>(
    () => new Set(),
  );

  // Sync ref so toggling user mute updates both mic + screen audio cleanly
  const mutedUserMicIdsRef = useRef(mutedUserMicIds);
  mutedUserMicIdsRef.current = mutedUserMicIds;

  // Track exact trackSids unsubscribed by this hook so we only resubscribe what we paused
  type TrackSidMap = Map<string, Set<string>>;
  const unsubMicSidsRef = useRef<TrackSidMap>(new Map());
  const unsubScreenAudioSidsRef = useRef<TrackSidMap>(new Map());
  const unsubCameraSidsRef = useRef<TrackSidMap>(new Map());
  const unsubScreenVideoSidsRef = useRef<TrackSidMap>(new Map());

  // Muting a user mutes BOTH their microphone and their screen share audio for you
  const toggleMuteUserForMe = useCallback((identity: string) => {
    const willMute = !mutedUserMicIdsRef.current.has(identity);

    setMutedUserMicIds((prev) => {
      const next = new Set(prev);
      if (willMute) {
        next.add(identity);
      } else {
        next.delete(identity);
      }
      return next;
    });

    setMutedScreenAudioIds((prev) => {
      const next = new Set(prev);
      if (willMute) {
        next.add(identity);
      } else {
        next.delete(identity);
      }
      return next;
    });
  }, []);

  // Independent toggle for ONLY that user's screen share audio
  const toggleMuteScreenAudioForMe = useCallback((identity: string) => {
    setMutedScreenAudioIds((prev) => {
      const next = new Set(prev);
      if (next.has(identity)) {
        next.delete(identity);
      } else {
        next.add(identity);
      }
      return next;
    });
  }, []);

  // Independent toggle for ONLY that user's camera video
  const toggleStopCameraForMe = useCallback((identity: string) => {
    setStoppedCameraIds((prev) => {
      const next = new Set(prev);
      if (next.has(identity)) {
        next.delete(identity);
      } else {
        next.add(identity);
      }
      return next;
    });
  }, []);

  // Independent toggle for ONLY that user's screen share video
  const toggleStopScreenVideoForMe = useCallback((identity: string) => {
    setStoppedScreenVideoIds((prev) => {
      const next = new Set(prev);
      if (next.has(identity)) {
        next.delete(identity);
      } else {
        next.add(identity);
      }
      return next;
    });
  }, []);

  // Sync subscriber-side LiveKit subscriptions whenever remote tracks or toggles change
  useEffect(() => {
    const activeIdentities = new Set(remoteParticipants.map((p) => p.identity));

    for (const participant of remoteParticipants) {
      const { identity } = participant;

      // 1. Microphone audio
      const muteMic = mutedUserMicIds.has(identity);
      const trackedMicSids = unsubMicSidsRef.current.get(identity);
      if (muteMic) {
        const sids = trackedMicSids ?? new Set<string>();
        for (const pub of participant.audioTrackPublications.values()) {
          if (pub.source !== Track.Source.Microphone) continue;
          if (pub.isSubscribed) pub.setSubscribed(false);
          sids.add(pub.trackSid);
        }
        unsubMicSidsRef.current.set(identity, sids);
      } else if (trackedMicSids) {
        for (const pub of participant.audioTrackPublications.values()) {
          if (pub.source !== Track.Source.Microphone) continue;
          if (trackedMicSids.has(pub.trackSid) && !pub.isSubscribed) {
            pub.setSubscribed(true);
          }
        }
        unsubMicSidsRef.current.delete(identity);
      }

      // 2. Screen share audio
      const muteScreenAudio = mutedScreenAudioIds.has(identity);
      const trackedScreenAudioSids = unsubScreenAudioSidsRef.current.get(identity);
      if (muteScreenAudio) {
        const sids = trackedScreenAudioSids ?? new Set<string>();
        for (const pub of participant.audioTrackPublications.values()) {
          if (pub.source !== Track.Source.ScreenShareAudio) continue;
          if (pub.isSubscribed) pub.setSubscribed(false);
          sids.add(pub.trackSid);
        }
        unsubScreenAudioSidsRef.current.set(identity, sids);
      } else if (trackedScreenAudioSids) {
        for (const pub of participant.audioTrackPublications.values()) {
          if (pub.source !== Track.Source.ScreenShareAudio) continue;
          if (trackedScreenAudioSids.has(pub.trackSid) && !pub.isSubscribed) {
            pub.setSubscribed(true);
          }
        }
        unsubScreenAudioSidsRef.current.delete(identity);
      }

      // 3. Camera video
      const stopCamera = stoppedCameraIds.has(identity);
      const trackedCamSids = unsubCameraSidsRef.current.get(identity);
      if (stopCamera) {
        const sids = trackedCamSids ?? new Set<string>();
        for (const pub of participant.videoTrackPublications.values()) {
          if (pub.source !== Track.Source.Camera) continue;
          if (pub.isSubscribed) pub.setSubscribed(false);
          sids.add(pub.trackSid);
        }
        unsubCameraSidsRef.current.set(identity, sids);
      } else if (trackedCamSids) {
        for (const pub of participant.videoTrackPublications.values()) {
          if (pub.source !== Track.Source.Camera) continue;
          if (trackedCamSids.has(pub.trackSid) && !pub.isSubscribed) {
            pub.setSubscribed(true);
          }
        }
        unsubCameraSidsRef.current.delete(identity);
      }

      // 4. Screen share video
      const stopScreenVideo = stoppedScreenVideoIds.has(identity);
      const trackedScreenVideoSids = unsubScreenVideoSidsRef.current.get(identity);
      if (stopScreenVideo) {
        const sids = trackedScreenVideoSids ?? new Set<string>();
        for (const pub of participant.videoTrackPublications.values()) {
          if (pub.source !== Track.Source.ScreenShare) continue;
          if (pub.isSubscribed) pub.setSubscribed(false);
          sids.add(pub.trackSid);
        }
        unsubScreenVideoSidsRef.current.set(identity, sids);
      } else if (trackedScreenVideoSids) {
        for (const pub of participant.videoTrackPublications.values()) {
          if (pub.source !== Track.Source.ScreenShare) continue;
          if (trackedScreenVideoSids.has(pub.trackSid) && !pub.isSubscribed) {
            pub.setSubscribed(true);
          }
        }
        unsubScreenVideoSidsRef.current.delete(identity);
      }
    }

    // Clean up state for participants who left the room
    for (const refMap of [
      unsubMicSidsRef.current,
      unsubScreenAudioSidsRef.current,
      unsubCameraSidsRef.current,
      unsubScreenVideoSidsRef.current,
    ]) {
      for (const id of refMap.keys()) {
        if (!activeIdentities.has(id)) refMap.delete(id);
      }
    }

    const pruneSet = (prev: Set<string>) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (activeIdentities.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    };

    setMutedUserMicIds(pruneSet);
    setMutedScreenAudioIds(pruneSet);
    setStoppedCameraIds(pruneSet);
    setStoppedScreenVideoIds(pruneSet);
  }, [
    remoteParticipants,
    mutedUserMicIds,
    mutedScreenAudioIds,
    stoppedCameraIds,
    stoppedScreenVideoIds,
  ]);

  const isUserMicMutedForMe = useCallback(
    (identity: string) => mutedUserMicIds.has(identity),
    [mutedUserMicIds],
  );

  const isScreenAudioMutedForMe = useCallback(
    (identity: string) => mutedScreenAudioIds.has(identity),
    [mutedScreenAudioIds],
  );

  const isCameraStoppedForMe = useCallback(
    (identity: string) => stoppedCameraIds.has(identity),
    [stoppedCameraIds],
  );

  const isScreenVideoStoppedForMe = useCallback(
    (identity: string) => stoppedScreenVideoIds.has(identity),
    [stoppedScreenVideoIds],
  );

  return {
    isUserMicMutedForMe,
    isScreenAudioMutedForMe,
    isCameraStoppedForMe,
    isScreenVideoStoppedForMe,
    toggleMuteUserForMe,
    toggleMuteScreenAudioForMe,
    toggleStopCameraForMe,
    toggleStopScreenVideoForMe,
  };
}