// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HOLD_PAGE, LANGUAGE_KEY } from "@/lib/config/site";

const isHeld = () => {
  new Function(HOLD_PAGE)();
  return "waiting" in document.documentElement.dataset;
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  delete document.documentElement.dataset.waiting;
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
