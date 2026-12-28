import { sentenceAtShare, shareBefore, type SpeechPart } from "./chapter-speech";
import type { StoredClip } from "./db";
import { type Problem, problemOf } from "./live";
import { SILENCE } from "./use-player";

/** The next recording is asked for this many seconds before it is needed, so nobody pays for one they don't reach. */
const AHEAD = 20;

/** The parts are cut again whenever the page is drawn. The same words can come twice in a chapter. */
const isSame = (a: SpeechPart | undefined, b: SpeechPart) => a?.text === b.text && a.sentences[0]!.id === b.sentences[0]!.id;

export type Source = {
  parts: SpeechPart[];
  /** More of the chapter is still being made. */
  more: boolean;
  load: (text: string) => Promise<StoredClip>;
};
export type ChapterState = {
  /** The sentence being read, or the one that is about to be. */
  sentenceId?: string;
  playing?: { loading: boolean; paused: boolean };
  failed?: Problem | "playback";
};

/** Reads a chapter aloud from any sentence to its end, one recording after another. */
export class ChapterPlayer {
  state: ChapterState = {};
  private listeners = new Set<() => void>();
  private audio?: HTMLAudioElement;
  private url?: string;
  /** The recording in the player. Missing while one is on its way. */
  private part?: SpeechPart;
  /** What to go on with once that much of the chapter is made: a sentence, or whatever follows a part. */
  private waitingFor?: { sentenceId: string } | { after: SpeechPart };
  /** Goes up with everything that is asked for, so that a late answer to something older is ignored. */
  private turn = 0;
  private clips = new Map<string, Promise<StoredClip>>();

  constructor(
    private source: Source,
    private speed: number,
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private show(state: ChapterState) {
    this.state = state;
    this.listeners.forEach((notify) => notify());
  }

  /** Call when the chapter has grown, or its text is loaded in another way. */
  update(source: Source) {
    const changed = source.parts.length !== this.source.parts.length || source.more !== this.source.more;
    this.source = source;
    if (!changed || !this.waitingFor) return;
    if ("after" in this.waitingFor) this.goOnAfter(this.waitingFor.after);
    else this.goTo(this.waitingFor.sentenceId);
  }

  setSpeed(speed: number) {
    this.speed = speed;
    if (this.audio) this.audio.playbackRate = speed;
  }

  start(sentenceId: string) {
    this.stop();
    // One player for the whole chapter: phones let it go on by itself because it was started with a tap.
    const audio = (this.audio = new Audio(SILENCE));
    audio.ontimeupdate = () => this.follow();
    audio.onended = () => this.part && this.goOnAfter(this.part);
    // The phone can pause it too, for a call or from the lock screen.
    audio.onpause = () => this.part && !audio.ended && this.showPaused(true);
    audio.onplay = () => this.part && this.showPaused(false);
    audio.play().catch(() => {});
    this.goTo(sentenceId);
  }

  /** Stops, and forgets what went wrong. */
  stop() {
    this.turn++;
    this.audio?.pause();
    if (this.url) URL.revokeObjectURL(this.url);
    this.audio = this.url = this.part = this.waitingFor = undefined;
    if (this.state.sentenceId) this.show({});
  }

  /** Pauses, or puts away what went wrong. */
  pause() {
    // There is nothing to go back to: not yet, or not any more.
    if (this.state.playing?.loading || this.state.failed) this.stop();
    else this.audio?.pause();
  }

  toggle() {
    if (this.state.playing?.paused) void this.play();
    else this.pause();
  }

  /** Goes to the sentence before or after this one. */
  skip(by: 1 | -1) {
    if (!this.state.playing) return;
    const next = this.sentenceBeside(this.state.sentenceId!, by);
    if (next) this.goTo(next);
  }

  /** Undefined at either end, and for a sentence that isn't there. */
  private sentenceBeside(id: string, by: 1 | -1): string | undefined {
    const ids = [...new Set(this.source.parts.flatMap(({ sentences }) => sentences.map((one) => one.id)))];
    const at = ids.indexOf(id);
    return at < 0 ? undefined : ids[at + by];
  }

  private goTo(sentenceId: string) {
    const part = this.source.parts.find(({ sentences }) => sentences.some(({ id }) => id === sentenceId));
    if (!part) this.wait({ sentenceId });
    else if (!isSame(this.part, part)) void this.playPart(part, sentenceId);
    else {
      this.seek(part, sentenceId);
      this.show({ sentenceId, playing: { loading: false, paused: this.audio!.paused } });
    }
  }

  /**
   * What to read after a part, and from which sentence. The last part of an unfinished chapter
   * can have grown since it was read, and then it goes on in the middle of the longer one.
   */
  private after(part: SpeechPart): { part: SpeechPart; sentenceId: string } | undefined {
    const { parts } = this.source;
    const at = parts.findIndex((other) => isSame(other, part));
    const sentenceId = at < 0 ? this.sentenceBeside(part.sentences.at(-1)!.id, 1) : parts[at + 1]?.sentences[0]!.id;
    const next = at < 0 ? parts.find(({ sentences }) => sentences.some(({ id }) => id === sentenceId)) : parts[at + 1];
    return next && sentenceId ? { part: next, sentenceId } : undefined;
  }

  private goOnAfter(part: SpeechPart) {
    const next = this.after(part);
    if (next) void this.playPart(next.part, next.sentenceId);
    else this.wait({ after: part });
  }

  private wait(waitingFor: NonNullable<ChapterPlayer["waitingFor"]>) {
    // The end of the chapter.
    if (!this.source.more) return this.stop();
    this.turn++;
    this.part = undefined;
    this.waitingFor = waitingFor;
    const sentenceId = "after" in waitingFor ? waitingFor.after.sentences.at(-1)!.id : waitingFor.sentenceId;
    this.show({ sentenceId, playing: { loading: true, paused: false } });
  }

  private async playPart(part: SpeechPart, sentenceId: string) {
    const turn = ++this.turn;
    const audio = this.audio!;
    this.part = this.waitingFor = undefined;
    audio.pause();
    this.show({ sentenceId, playing: { loading: true, paused: false } });
    try {
      const clip = await this.clipOf(part);
      if (turn !== this.turn) return;
      if (this.url) URL.revokeObjectURL(this.url);
      audio.src = this.url = URL.createObjectURL(clip.audio);
      // The speed goes back to the default with each recording.
      audio.defaultPlaybackRate = audio.playbackRate = this.speed;
      if (shareBefore(part, sentenceId) > 0) {
        await new Promise((ready) => (audio.onloadedmetadata = audio.onerror = ready));
        if (turn !== this.turn) return;
        this.seek(part, sentenceId);
      }
    } catch (error) {
      if (turn === this.turn) this.fail(problemOf(error));
      return;
    }
    this.part = part;
    this.showPaused(false);
    await this.play();
  }

  /** Each recording is asked for once, unless that fails. */
  private clipOf({ text }: SpeechPart) {
    const known = this.clips.get(text);
    if (known) return known;
    const clip = this.source.load(text);
    this.clips.set(text, clip);
    clip.catch(() => this.clips.delete(text));
    return clip;
  }

  private seek(part: SpeechPart, sentenceId: string) {
    const { duration } = this.audio!;
    if (Number.isFinite(duration)) this.audio!.currentTime = shareBefore(part, sentenceId) * duration;
  }

  private play() {
    const { audio, turn } = this;
    return audio?.play().catch((error: unknown) => {
      // Pausing before the sound has started also ends up here, and is not a failure.
      if (turn === this.turn && (error as Error | undefined)?.name !== "AbortError") this.fail("playback");
    });
  }

  private fail(failed: Problem | "playback") {
    const { sentenceId } = this.state;
    this.stop();
    this.show({ sentenceId, failed });
  }

  private showPaused(paused: boolean) {
    this.show({ sentenceId: this.state.sentenceId, playing: { loading: false, paused } });
  }

  /** Keeps up with the sentence being read, and gets the next recording in time. */
  private follow() {
    const { audio, part } = this;
    if (!audio || !part || !Number.isFinite(audio.duration)) return;
    const sentenceId = sentenceAtShare(part, audio.currentTime / audio.duration);
    if (sentenceId !== this.state.sentenceId) this.show({ ...this.state, sentenceId });
    if ((audio.duration - audio.currentTime) / audio.playbackRate > AHEAD) return;
    const next = this.after(part);
    // If this fails, it is tried again when its turn comes, and that says why.
    if (next) this.clipOf(next.part).catch(() => {});
  }
}
