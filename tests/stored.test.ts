// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";

/** The app in a tab of its own. Each tab remembers what it has read from storage. */
const openTab = async () => {
  vi.resetModules();
  return import("@/lib/stored");
};
/** What the browser tells the other tabs after one of them has changed something. */
const tellOthers = (key: string | null) => dispatchEvent(new StorageEvent("storage", { key }));

beforeEach(() => localStorage.clear());

it("keeps the chapters finished in two tabs", async () => {
  const [one, other] = [await openTab(), await openTab()];
  one.finishChapter("b1", "c1");
  tellOthers("burrow-finished-b1");
  other.finishChapter("b1", "c2");
  tellOthers("burrow-finished-b1");
  one.finishChapter("b1", "c3");
  expect(localStorage.getItem("burrow-finished-b1")).toBe('["c1","c2","c3"]');
});

it("goes on from where the reader got to in another tab", async () => {
  const [one, other] = [await openTab(), await openTab()];
  one.setPlace("b1", "/book/b1/c1#a");
  tellOthers(null);
  other.setPlace("b1", "/book/b1/c2#b");
  tellOthers("burrow-place-b1");
  expect(one.getStored(one.placeKey("b1"))).toBe("/book/b1/c2#b");
  // Back at the first place, which this tab was at before.
  one.setPlace("b1", "/book/b1/c1#a");
  expect(localStorage.getItem("burrow-place-b1")).toBe("/book/b1/c1#a");
});

it("keeps the look and the language of a tab as they are", async () => {
  const tab = await openTab();
  tab.setStored("burrow-view", "both");
  localStorage.setItem("burrow-view", "original");
  tellOthers("burrow-view");
  expect(tab.getStored("burrow-view")).toBe("both");
});
