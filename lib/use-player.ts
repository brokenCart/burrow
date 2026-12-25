"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type Problem, problemOf } from "./live";
import { wordAtTime } from "./spoken";

export type Clip = { audio: string | Blob; starts: number[] };

/** A moment of silence. See toggle. */
const SILENCE =
  "data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";

/** Plays one recording at a time. */
export function usePlayer() {
  const player = useRef<{ audio: HTMLAudioElement; url?: string }>(null);
  const [current, setCurrent] = useState<{ id: string; loading: boolean }>();
  const [word, setWord] = useState(-1);
  const [failed, setFailed] = useState<{ id: string; problem: Problem | "playback" }>();

  const stop = useCallback(() => {
    player.current?.audio.pause();
    if (player.current?.url) URL.revokeObjectURL(player.current.url);
    player.current = null;
    setCurrent(undefined);
    setWord(-1);
  }, []);

  useEffect(() => stop, [stop]);

  const toggle = useCallback(
    async (id: string, load: () => Clip | Promise<Clip>) => {
      const same = current?.id === id;
      stop();
      setFailed(undefined);
      if (same) return;

      const audio = new Audio();
      const mine: { audio: HTMLAudioElement; url?: string } = { audio };
      const isCurrent = () => player.current === mine;
      player.current = mine;
      const fail = (problem: Problem | "playback") => {
        // Stopping early also ends up here, and is not a failure.
        if (!isCurrent()) return;
        stop();
        setFailed({ id, problem });
      };

      let clip: Clip;
      try {
        const loaded = load();
        if (loaded instanceof Promise) {
          setCurrent({ id, loading: true });
          // iPhones only play sound that starts during a tap, so start now and swap the recording in.
          audio.src = SILENCE;
          audio.play().catch(() => {});
        }
        clip = await loaded;
      } catch (error) {
        return fail(problemOf(error));
      }
      if (!isCurrent()) return;

      audio.src = typeof clip.audio === "string" ? clip.audio : (mine.url = URL.createObjectURL(clip.audio));
      audio.onended = () => isCurrent() && stop();
      setCurrent({ id, loading: false });
      const follow = () => {
        if (!isCurrent()) return;
        setWord(wordAtTime(clip.starts, audio.currentTime));
        requestAnimationFrame(follow);
      };
      if (clip.starts.length > 0) follow();
      audio.play().catch(() => fail("playback"));
    },
    [current, stop],
  );

  /** Stops, and forgets what went wrong. */
  const dismiss = useCallback(() => {
    stop();
    setFailed(undefined);
  }, [stop]);

  return {
    /** What is playing or being prepared. */
    current,
    /** Which word is being spoken, or -1. */
    word,
    failed,
    toggle,
    stop,
    dismiss,
  };
}
