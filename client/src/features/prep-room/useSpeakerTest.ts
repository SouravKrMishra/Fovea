import { useCallback, useEffect, useRef, useState } from 'react';

type AudioElementWithSinkId = HTMLAudioElement & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

export function useSpeakerTest() {
  const [isTesting, setIsTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioElRef = useRef<AudioElementWithSinkId | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const stopTestSound = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.srcObject = null;
      audioElRef.current = null;
    }

    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }

    setIsTesting(false);
  }, []);

  const playTestSound = useCallback(
    async (deviceId: string) => {
      stopTestSound();
      setTestError(null);
      setIsTesting(true);

      try {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;

        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const masterGain = ctx.createGain();
        masterGain.gain.value = 0.2;

        // Route to the specific selected speaker when supported (Chrome / Edge)
        const audioEl = new Audio() as AudioElementWithSinkId;
        if (deviceId && typeof audioEl.setSinkId === 'function') {
          const dest = ctx.createMediaStreamDestination();
          masterGain.connect(dest);
          audioEl.srcObject = dest.stream;
          await audioEl.setSinkId(deviceId);
          await audioEl.play();
          audioElRef.current = audioEl;
        } else {
          // Fallback to default output on browsers without setSinkId
          masterGain.connect(ctx.destination);
        }

        // Play a soft ascending 3-note chime (C5 -> E5 -> G5)
        const notes = [523.25, 659.25, 783.99];
        const startTime = ctx.currentTime + 0.02;

        notes.forEach((freq, index) => {
          const osc = ctx.createOscillator();
          const noteGain = ctx.createGain();

          const noteStart = startTime + index * 0.16;
          const noteDuration = 0.28;

          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, noteStart);

          noteGain.gain.setValueAtTime(0.0001, noteStart);
          noteGain.gain.linearRampToValueAtTime(1, noteStart + 0.02);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + noteDuration);

          osc.connect(noteGain);
          noteGain.connect(masterGain);

          osc.start(noteStart);
          osc.stop(noteStart + noteDuration + 0.02);
        });

        timeoutRef.current = window.setTimeout(() => {
          stopTestSound();
        }, 850);
      } catch (err) {
        console.error('Speaker test failed:', err);
        stopTestSound();
        setTestError('Could not play test audio on this speaker.');
      }
    },
    [stopTestSound],
  );

  useEffect(() => {
    return () => {
      stopTestSound();
    };
  }, [stopTestSound]);

  return { isTesting, testError, playTestSound, stopTestSound };
}