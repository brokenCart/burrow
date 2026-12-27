// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Feed } from "@/components/feed";
import type { LanguageCode } from "@/lib/config/languages";
import type { Card } from "@/lib/types";
import { uiText } from "@/lib/ui-text";

/** Stands in for the browser's player, which jsdom doesn't have. */
class FakeAudio {
  static made: FakeAudio[] = [];
  src = "";
  currentTime = 0;
  paused = true;
  constructor() {
    FakeAudio.made.push(this);
  }
  async play() {
    this.paused = false;
  }
  pause() {
    this.paused = true;
  }
}

const card: Card = { id: "one", chapterId: "c1", headline: "Down the hole", body: "Alice falls.", sentenceIds: ["s1"] };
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
