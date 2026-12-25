"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Plays one card's audio at a time. */
export function useCardAudio() {
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string>();
  const [failed, setFailed] = useState<string>();

  const stop = useCallback(() => {
    player.current?.pause();
    player.current = null;
    setPlaying(undefined);
  }, []);

  useEffect(() => stop, [stop]);

  const toggle = useCallback(
    (cardId: string, src: string) => {
      const same = playing === cardId;
      stop();
      setFailed(undefined);
      if (same) return;

      const audio = new Audio(src);
      const isCurrent = () => player.current === audio;
      player.current = audio;
      setPlaying(cardId);
      audio.onended = () => isCurrent() && stop();
      audio.play().catch(() => {
        // Stopping early also ends up here, and is not a failure.
        if (!isCurrent()) return;
        stop();
        setFailed(cardId);
      });
    },
    [playing, stop],
  );

  return { playing, failed, toggle, stop };
}
