// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HOLD_PAGE, LANGUAGE_KEY, SIZE_KEY, THEME_KEY } from "@/lib/config/site";

const isHeld = () => {
  new Function(HOLD_PAGE)();
  return "waiting" in document.documentElement.dataset;
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  const { dataset, style } = document.documentElement;
  delete dataset.waiting;
  delete dataset.theme;
  style.removeProperty("--text-scale");
});

it("draws the page at once for a reader of Hindi, which it is built in", () => {
  localStorage.setItem(LANGUAGE_KEY, "hi");
  expect(isHeld()).toBe(false);
});

it("holds it for another language, and for someone who has not picked one", () => {
  expect(isHeld()).toBe(true);
  delete document.documentElement.dataset.waiting;
  localStorage.setItem(LANGUAGE_KEY, "ta");
  expect(isHeld()).toBe(true);
});

it("holds it when storage is blocked", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(isHeld()).toBe(true);
});

it("sets the reader's text size and dark page before anything is drawn", () => {
  const { dataset, style } = document.documentElement;
  isHeld();
  expect([dataset.theme, style.getPropertyValue("--text-scale")]).toEqual([undefined, ""]);
  localStorage.setItem(THEME_KEY, "dark");
  localStorage.setItem(SIZE_KEY, "130");
  isHeld();
  expect([dataset.theme, style.getPropertyValue("--text-scale")]).toEqual(["dark", "1.3"]);
});

it("ignores a text size that isn't one of ours", () => {
  localStorage.setItem(SIZE_KEY, "9000");
  isHeld();
  expect(document.documentElement.style.getPropertyValue("--text-scale")).toBe("");
});
