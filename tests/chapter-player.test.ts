import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChapterPlayer, type Source } from "@/lib/chapter-player";
import { speechParts } from "@/lib/chapter-speech";
import { LiveError } from "@/lib/live";

/** Stands in for the browser's player. Every recording is 40 seconds long. */
class FakeAudio {
  static last: FakeAudio;
  playbackRate = 1;
  defaultPlaybackRate = 1;
  currentTime = 0;
  duration = 40;
  paused = true;
  ended = false;
  private file = "";
  ontimeupdate?: () => void;
  onended?: () => void;
  onpause?: () => void;
  onplay?: () => void;
  onloadedmetadata?: () => void;
  constructor(src: string) {
    this.file = src;
    FakeAudio.last = this;
  }
  get src() {
    return this.file;
  }
  set src(src: string) {
    this.file = src;
    this.currentTime = 0;
    this.playbackRate = this.defaultPlaybackRate;
    queueMicrotask(() => this.onloadedmetadata?.());
  }
  async play() {
    this.paused = this.ended = false;
    this.onplay?.();
  }
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.onpause?.();
  }
  /** Lets it run up to a moment. */
  runTo(time: number) {
    this.currentTime = time;
    this.ontimeupdate?.();
    if (time < this.duration) return;
    this.ended = this.paused = true;
    this.onended?.();
  }
}

// Each part holds two sentences of the same length.
const sentences = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, text: `Say ${id}.` }));
const parts = speechParts(sentences, 13);
const settle = () => new Promise((done) => setTimeout(done));

let asked: string[];
let source: Source;
let player: ChapterPlayer;
const now = () => [player.state.sentenceId, player.state.playing?.loading, player.state.playing?.paused];

beforeEach(() => {
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("URL", { createObjectURL: (text: unknown) => text, revokeObjectURL: () => {} });
  asked = [];
  source = {
    parts,
    more: false,
    load: async (text) => {
      asked.push(text);
      return { audio: text as unknown as Blob, starts: [] };
    },
  };
  player = new ChapterPlayer(source, 1);
});
afterEach(() => vi.unstubAllGlobals());

it("reads from a sentence to the end, one recording after another", async () => {
  player.start("b");
  expect(now()).toEqual(["b", true, false]);
  await settle();
  expect(now()).toEqual(["b", false, false]);
  expect(FakeAudio.last.currentTime).toBeCloseTo((40 * 7) / 13);
  for (const next of ["c", "e"]) {
    FakeAudio.last.runTo(40);
    await settle();
    expect(now()).toEqual([next, false, false]);
  }
  FakeAudio.last.runTo(30);
  expect(player.state.sentenceId).toBe("f");
  FakeAudio.last.runTo(40);
  expect(player.state).toEqual({});
  expect(asked).toEqual(["Say a. Say b.", "Say c. Say d.", "Say e. Say f."]);
});

it("asks for the next recording only when it is nearly needed, and once", async () => {
  player.start("a");
  await settle();
  FakeAudio.last.runTo(10);
  expect(asked).toHaveLength(1);
  FakeAudio.last.runTo(21);
  FakeAudio.last.runTo(22);
  expect(asked).toHaveLength(2);
});

it("keeps its speed from one recording to the next", async () => {
  player.start("a");
  await settle();
  player.setSpeed(1.5);
  FakeAudio.last.runTo(40);
  await settle();
  expect([player.state.sentenceId, FakeAudio.last.playbackRate]).toEqual(["c", 1.5]);
});

it("moves by a sentence, within a recording and across two", async () => {
  player.start("a");
  await settle();
  player.skip(1);
  expect(now()).toEqual(["b", false, false]);
  expect(asked).toHaveLength(1);
  player.skip(1);
  await settle();
  expect(now()).toEqual(["c", false, false]);
  player.skip(-1);
  await settle();
  expect(now()).toEqual(["b", false, false]);
  expect(asked).toHaveLength(2);
});

it("plays only the last of several sentences asked for quickly", async () => {
  player.start("a");
  player.skip(1);
  player.skip(1);
  player.skip(1);
  await settle();
  expect(player.state.sentenceId).toBe("d");
  expect(FakeAudio.last.src).toBe("Say c. Say d.");
});

it("pauses and goes on, but stops if there is nothing to pause yet", async () => {
  player.start("a");
  await settle();
  player.toggle();
  expect(now()).toEqual(["a", false, true]);
  player.toggle();
  expect(now()).toEqual(["a", false, false]);
  player.start("c");
  player.pause();
  await settle();
  expect(player.state).toEqual({});
});

it("waits while more of the chapter is being made, then goes on", async () => {
  player = new ChapterPlayer({ ...source, parts: parts.slice(0, 1), more: true }, 1);
  player.start("a");
  await settle();
  FakeAudio.last.runTo(40);
  expect(now()).toEqual(["b", true, false]);
  player.update({ ...source, parts: parts.slice(0, 2), more: true });
  await settle();
  expect(now()).toEqual(["c", false, false]);
  FakeAudio.last.runTo(40);
  player.update({ ...source, parts: parts.slice(0, 2), more: false });
  expect(player.state).toEqual({});
});

it("says why a recording couldn't be made, and can try it again", async () => {
  let works = false;
  const { load } = source;
  player = new ChapterPlayer({ ...source, load: (text) => (works ? load(text) : Promise.reject(new LiveError({ problem: "busy" }))) }, 1);
  player.start("c");
  await settle();
  expect(player.state).toEqual({ sentenceId: "c", failed: { problem: "busy" } });
  works = true;
  player.start(player.state.sentenceId!);
  await settle();
  expect(now()).toEqual(["c", false, false]);
  player.stop();
  expect(player.state).toEqual({});
});

it("puts away why a recording couldn't be made when the reader does something else", async () => {
  player = new ChapterPlayer({ ...source, load: () => Promise.reject(new LiveError({ problem: "signIn" })) }, 1);
  player.start("c");
  await settle();
  expect(player.state.failed).toEqual({ problem: "signIn" });
  player.pause();
  expect(player.state).toEqual({});
});

it("goes on after words that come twice in the chapter", async () => {
  const chorus = ["a", "b", "c", "d"].map((id, i) => ({ id, text: i % 2 ? "Row, row." : `Verse ${id}.` }));
  player = new ChapterPlayer({ ...source, parts: speechParts(chorus, 9) }, 1);
  player.start("a");
  for (const next of ["a", "b", "c", "d"]) {
    await settle();
    expect(now()).toEqual([next, false, false]);
    FakeAudio.last.runTo(40);
  }
  expect(player.state).toEqual({});
});

it("goes on after a part that has grown since, when the rest of the chapter comes after all", async () => {
  // Making the chapter stopped after e, so the last part is read although it is short.
  source = { ...source, parts: speechParts(sentences.slice(0, 5), 13) };
  player.update(source);
  player.start("e");
  await settle();
  // The connection is back. The last part waits again, until it can't grow any more.
  player.update({ ...source, parts: parts.slice(0, 2), more: true });
  FakeAudio.last.runTo(30);
  FakeAudio.last.runTo(40);
  await settle();
  expect(now()).toEqual(["e", true, false]);
  player.update({ ...source, parts });
  await settle();
  expect(now()).toEqual(["f", false, false]);
  expect(FakeAudio.last.currentTime).toBeCloseTo((40 * 7) / 13);
  // Nobody pays for the start of the chapter.
  expect(asked).toEqual(["Say e.", "Say e. Say f."]);
});
