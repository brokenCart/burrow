// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePlayer } from "@/lib/use-player";

/** Stands in for the browser's player, which jsdom doesn't have. */
class FakeAudio {
  static made: FakeAudio[] = [];
  src = "";
  currentTime = 0;
  paused = true;
  onplay?: () => void;
  onpause?: () => void;
  onended?: () => void;
  constructor() {
    FakeAudio.made.push(this);
  }
  async play() {
    this.paused = false;
    this.onplay?.();
  }
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.onpause?.();
  }
}

let player: ReturnType<typeof usePlayer>;
let root: Root;
const press = (id: string, load = () => ({ audio: `${id}.mp3`, starts: [] })) => act(() => player.toggle(id, load));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("Audio", FakeAudio);
  FakeAudio.made = [];
  root = createRoot(document.createElement("div"));
  act(() => root.render(createElement(() => void (player = usePlayer()))));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("goes on from where it was paused", async () => {
  await press("a");
  const [audio] = FakeAudio.made;
  audio!.currentTime = 3.4;
  await press("a");
  expect(audio!.paused).toBe(true);
  expect(player.current).toEqual({ id: "a", loading: false, paused: true });

  await press("a");
  expect(FakeAudio.made).toHaveLength(1);
  expect(audio!.currentTime).toBe(3.4);
  expect(player.current).toEqual({ id: "a", loading: false, paused: false });
});

it("starts another recording from its beginning, and stops the first", async () => {
  await press("a");
  await press("a");
  await press("b");
  expect(FakeAudio.made.map(({ src, paused }) => [src, paused])).toEqual([["a.mp3", true], ["b.mp3", false]]);
  expect(player.current?.id).toBe("b");
});

it("forgets a recording that has ended", async () => {
  await press("a");
  act(() => FakeAudio.made[0]!.onended?.());
  expect(player.current).toBeUndefined();
});

it("doesn't call it a failure when a pause interrupts the start", async () => {
  vi.spyOn(FakeAudio.prototype, "play").mockRejectedValueOnce(new DOMException("", "AbortError"));
  await press("a");
  expect(player.failed).toBeUndefined();
});

it("says so when a recording won't play", async () => {
  vi.spyOn(FakeAudio.prototype, "play").mockRejectedValueOnce(new DOMException("", "NotSupportedError"));
  await press("a");
  expect(player.failed).toEqual({ id: "a", problem: "playback" });
  expect(player.current).toBeUndefined();
});
