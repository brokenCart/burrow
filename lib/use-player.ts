"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type Problem, problemOf } from "./live";
import { wordAtTime } from "./spoken";

export type Clip = { audio: string | Blob; starts: number[] };

/** A moment of silence. See toggle. */
export const SILENCE =
  "data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";

/** Plays one recording at a time. */
export function usePlayer() {
  const player = useRef<{ audio: HTMLAudioElement; url?: string }>(null);
  const [current, setCurrent] = useState<{ id: string; loading: boolean; paused: boolean }>();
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

  /** Starts or goes on playing, and says so if that doesn't work. */
  const play = useCallback(
    (id: string, audio: HTMLAudioElement) =>
      audio.play().catch((error: unknown) => {
        // Pausing before the sound has started also ends up here, and is not a failure.
        if (player.current?.audio !== audio || (error as Error | undefined)?.name === "AbortError") return;
        stop();
        setFailed({ id, problem: "playback" });
      }),
    [stop],
  );

  /** Pauses the recording, or goes on from where it was paused. */
  const togglePause = useCallback(() => {
    const audio = player.current?.audio;
    if (!audio || !current) return;
    // There is nothing to go back to yet.
    if (current.loading) return stop();
    if (audio.paused) void play(current.id, audio);
    else audio.pause();
  }, [current, play, stop]);

  const toggle = useCallback(
    async (id: string, load: () => Clip | Promise<Clip>) => {
      if (current?.id === id) return togglePause();
      stop();
      setFailed(undefined);

      const audio = new Audio();
      const mine: { audio: HTMLAudioElement; url?: string } = { audio };
      const isCurrent = () => player.current === mine;
      player.current = mine;

      let clip: Clip;
      try {
        const loaded = load();
        if (loaded instanceof Promise) {
          setCurrent({ id, loading: true, paused: false });
          // iPhones only play sound that starts during a tap, so start now and swap the recording in.
          audio.src = SILENCE;
          audio.play().catch(() => {});
        }
        clip = await loaded;
      } catch (error) {
        // Stopping early also ends up here, and is not a failure.
        if (!isCurrent()) return;
        stop();
        return setFailed({ id, problem: problemOf(error) });
      }
      if (!isCurrent()) return;

      audio.src = typeof clip.audio === "string" ? clip.audio : (mine.url = URL.createObjectURL(clip.audio));
      const follow = () => {
        if (!isCurrent() || audio.paused) return;
        setWord(wordAtTime(clip.starts, audio.currentTime));
        requestAnimationFrame(follow);
      };
      // The phone can pause it too, for a call or from the lock screen.
      audio.onpause = () => isCurrent() && setCurrent({ id, loading: false, paused: true });
      audio.onplay = () => {
        if (!isCurrent()) return;
        setCurrent({ id, loading: false, paused: false });
        if (clip.starts.length > 0) follow();
      };
      audio.onended = () => isCurrent() && stop();
      setCurrent({ id, loading: false, paused: false });
      await play(id, audio);
    },
    [current, play, stop, togglePause],
  );

  /** Stops, and forgets what went wrong. */
  const dismiss = useCallback(() => {
    stop();
    setFailed(undefined);
  }, [stop]);

  return {
    /** What is playing, paused or being prepared. */
    current,
    /** Which word is being spoken, or -1. */
    word,
    failed,
    toggle,
    togglePause,
    stop,
    dismiss,
  };
}
