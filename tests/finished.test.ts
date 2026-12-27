// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { LETTERS } from "@/lib/letters";
import { finishChapter, forget, forgetPlace, getStored, openedAll, openedPassage, setPlace } from "@/lib/stored";
import { uiText } from "@/lib/ui-text";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  forgetPlace("b1");
  forget("burrow-days");
  vi.useRealTimers();
});

it("finishes a chapter once, and forgets it with its book", () => {
  expect(finishChapter("b1", "c1")).toBe(true);
  expect(finishChapter("b1", "c1")).toBe(false);
  expect(finishChapter("b1", "c2")).toBe(true);
  expect(getStored("burrow-finished-b1")).toBe('["c1","c2"]');
  forgetPlace("b1");
  expect(finishChapter("b1", "c1")).toBe(true);
});

it("knows when every passage has been opened", () => {
  openedPassage("b1", "k1");
  expect(openedAll("b1", ["k1", "k2"])).toBe(false);
  openedPassage("b1", "k2");
  expect(openedAll("b1", ["k1", "k2"])).toBe(true);
  // A chapter with one card has none before it.
  expect(openedAll("b1", [])).toBe(true);
});

it("counts each day once, by the reader's own clock", () => {
  const read = (time: Date) => {
    vi.setSystemTime(time);
    setPlace("b1", `/book/b1/c1#${+time}`);
    return getStored("burrow-days");
  };
  expect(read(new Date(2026, 11, 27, 0, 5))).toBe("1 2026-12-27");
  expect(read(new Date(2026, 11, 27, 23, 55))).toBe("1 2026-12-27");
  expect(read(new Date(2026, 11, 28, 0, 5))).toBe("2 2026-12-28");
  // A missed day takes nothing away.
  expect(read(new Date(2027, 0, 9))).toBe("3 2027-01-09");
});

it("starts again from something it can't read", () => {
  forgetPlace("b2");
  localStorage.setItem("burrow-finished-b3", "{oops");
  expect(finishChapter("b3", "c1")).toBe(true);
});

it.each(Object.keys(LANGUAGES) as LanguageCode[])("has letters and a summary in %s", (lang) => {
  const { t } = uiText(lang);
  expect(LETTERS[lang]).toMatch(/^\p{L}+$/u);
  // One code point each, because they are picked one at a time.
  expect([...LETTERS[lang]]).toHaveLength(LETTERS[lang].length);
  expect(t.chapterSummary(85, 0)).toContain("85");
  expect(t.chapterSummary(85, 0)).not.toContain("0");
  expect(t.chapterSummary(85, 6)).toContain("6");
  expect(t.chapterSummary(85, 1)).toContain("1");
});
