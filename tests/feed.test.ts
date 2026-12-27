// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Feed } from "@/components/feed";
import type { LanguageCode } from "@/lib/config/languages";
import { saveWord } from "@/lib/db";
import { type TappedWord, wordAt } from "@/lib/page-text";
import type { Card } from "@/lib/types";
import { uiText } from "@/lib/ui-text";

// jsdom doesn't lay anything out, so it can't say which word is at a point.
vi.mock("@/lib/page-text", async (original) => ({ ...(await original<object>()), wordAt: vi.fn() }));
vi.mock("@/lib/db", () => ({ saveWord: vi.fn(async () => {}) }));

/** Stands in for the browser's player, which jsdom doesn't have. */
class FakeAudio {
  static made: FakeAudio[] = [];
  src = "";
  currentTime = 0;
  paused = true;
  onpause?: () => void;
  constructor() {
    FakeAudio.made.push(this);
  }
  async play() {
    this.paused = false;
  }
  pause() {
    this.paused = true;
    this.onpause?.();
  }
}

const card: Card = { id: "one", chapterId: "c1", headline: "Down the hole", body: "Alice sits very still. Then Alice falls down.", sentenceIds: ["s1"] };
const falls: TappedWord = { text: "falls", start: 34, end: 39, sentenceId: "one body", side: "translation" };
const onTapWord = vi.fn();
let root: Root;
let page: HTMLElement;

const show = (lang: LanguageCode) =>
  act(() =>
    root.render(
      createElement(Feed, {
        bookId: "book",
        feed: "/book/one",
        back: "/",
        title: "Alice",
        titleLang: lang,
        lang,
        sourceLang: "en",
        chapter: { id: "c1", title: "One", blocks: [] },
        cards: [card],
        pictures: {},
        clipOf: () => ({ audio: `${lang}.mp3`, starts: [] }),
        find: ({ text }) => ({ text: `what ${text} means` }),
        onTapWord,
        end: null,
      }),
    ),
  );

const button = (name: string) =>
  [...page.querySelectorAll("article button")].find(({ textContent }) => textContent === name) as HTMLElement | undefined;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("IntersectionObserver", class {
    observe() {}
    disconnect() {}
  });
  FakeAudio.made = [];
  vi.clearAllMocks();
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
});
afterEach(() => {
  act(() => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

it("stops reading a card aloud when the language changes, and then reads it in the new one", async () => {
  show("en");
  await act(async () => button(uiText("en").t.listen)!.click());
  expect(FakeAudio.made.map(({ src, paused }) => [src, paused])).toEqual([["en.mp3", false]]);

  show("hi");
  expect(FakeAudio.made[0]!.paused).toBe(true);

  await act(async () => button(uiText("hi").t.listen)!.click());
  expect(FakeAudio.made.map(({ src, paused }) => [src, paused])).toEqual([["en.mp3", true], ["hi.mp3", false]]);
});

it("goes on reading when the page is drawn again in the same language", async () => {
  show("en");
  await act(async () => button(uiText("en").t.listen)!.click());
  show("en");
  expect(FakeAudio.made[0]!.paused).toBe(false);
});

/** Taps the card where a word is, or beside every word. */
const tap = (word?: TappedWord) => {
  vi.mocked(wordAt).mockReturnValue(word);
  act(() => page.querySelector<HTMLElement>("article p")!.click());
};
const marked = () => [...page.querySelectorAll("mark")].map(({ textContent }) => textContent);

it("shows the meaning of a tapped word, and keeps the word with its sentence", () => {
  show("en");
  tap(falls);
  expect(marked()).toEqual(["falls"]);
  expect(page.textContent).toContain("what falls means");
  expect(onTapWord).toHaveBeenCalledExactlyOnceWith(falls);
  expect(saveWord).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ bookId: "book", word: "falls", sentence: "Then Alice falls down.", href: "/book/one#one" }),
  );
});

it("puts the meaning away on a second tap, a tap beside the words, Escape, or in another language", () => {
  show("en");
  const ways = [
    () => tap(falls),
    () => tap(undefined),
    () => act(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))),
    () => show("hi"),
  ];
  for (const putAway of ways) {
    tap(falls);
    expect(marked()).toEqual(["falls"]);
    putAway();
    expect(marked()).toEqual([]);
    expect(page.textContent).not.toContain("what falls means");
  }
});

it("pauses the reading for a meaning, and puts the meaning away to go on", async () => {
  show("en");
  await act(async () => button(uiText("en").t.listen)!.click());
  tap(falls);
  expect(FakeAudio.made[0]!.paused).toBe(true);
  await act(async () => button(uiText("en").t.listen)!.click());
  expect(FakeAudio.made.map(({ paused }) => paused)).toEqual([false]);
  expect(marked()).toEqual([]);
});
