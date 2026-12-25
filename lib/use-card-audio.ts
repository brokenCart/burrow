"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { wordAtTime } from "./spoken";

/** Plays one card's audio at a time. */
export function useCardAudio() {
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string>();
  const [word, setWord] = useState(-1);
  const [failed, setFailed] = useState<string>();

  const stop = useCallback(() => {
    player.current?.pause();
    player.current = null;
    setPlaying(undefined);
    setWord(-1);
  }, []);

  useEffect(() => stop, [stop]);

  const toggle = useCallback(
    (cardId: string, src: string, starts: number[]) => {
      const same = playing === cardId;
      stop();
      setFailed(undefined);
      if (same) return;

      const audio = new Audio(src);
      const isCurrent = () => player.current === audio;
      player.current = audio;
      setPlaying(cardId);
      audio.onended = () => isCurrent() && stop();
      const follow = () => {
        if (!isCurrent()) return;
        setWord(wordAtTime(starts, audio.currentTime));
        requestAnimationFrame(follow);
      };
      follow();
      audio.play().catch(() => {
        // Stopping early also ends up here, and is not a failure.
        if (!isCurrent()) return;
        stop();
        setFailed(cardId);
      });
    },
    [playing, stop],
  );

  return {
    playing,
    /** Which word of the card is being spoken, or -1. */
    word,
    failed,
    toggle,
    stop,
  };
}
