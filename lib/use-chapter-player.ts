"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChapterPlayer, type ChapterState, type Source } from "./chapter-player";
import { setStored, useStored } from "./stored";

export const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SPEED_KEY = "burrow-speed";

const NOTHING: ChapterState = {};

/** A chapter that can be listened to, also with the buttons on the lock screen and on headphones. */
export function useChapterPlayer(source: Source, /** For the lock screen. */ title: string, book: string) {
  const saved = Number(useStored(SPEED_KEY));
  const speed = SPEEDS.includes(saved) ? saved : 1;
  const [player] = useState(() => new ChapterPlayer(source, speed));
  const { sentenceId, playing, failed } = useSyncExternalStore(player.subscribe, () => player.state, () => NOTHING);

  useEffect(() => player.update(source));
  useEffect(() => player.setSpeed(speed), [player, speed]);
  useEffect(() => () => player.stop(), [player]);

  const isOn = playing !== undefined;
  useEffect(() => {
    const session = navigator.mediaSession;
    if (!isOn || !session) return;
    session.metadata = new MediaMetadata({
      title,
      artist: book,
      artwork: [{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }],
    });
    const actions: [MediaSessionAction, () => void][] = [
      ["play", () => player.toggle()],
      ["pause", () => player.toggle()],
      ["previoustrack", () => player.skip(-1)],
      ["nexttrack", () => player.skip(1)],
    ];
    for (const [name, act] of actions) session.setActionHandler(name, act);
    return () => {
      session.metadata = null;
      for (const [name] of actions) session.setActionHandler(name, null);
    };
  }, [player, isOn, title, book]);

  return { player, sentenceId, playing, failed, speed, setSpeed: (next: number) => setStored(SPEED_KEY, String(next)) };
}
