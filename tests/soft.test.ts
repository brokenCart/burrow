// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Soft } from "@/components/soft";
import { smoothly } from "@/lib/smoothly";

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "startViewTransition");
  document.body.replaceChildren();
});

it("lets the old name leave before the new one comes, in its own language", () => {
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  const show = (text: string, lang: string) => act(() => root.render(createElement(Soft, { text, lang })));
  const seen = () => {
    const { textContent, lang, dataset } = box.firstElementChild as HTMLElement;
    return [textContent, lang, "leaving" in dataset];
  };
  show("गोदान", "hi");
  expect(seen()).toEqual(["गोदान", "hi", false]);
  show("Godaan", "en");
  expect(seen()).toEqual(["गोदान", "hi", true]);
  act(() => vi.advanceTimersByTime(150));
  expect(seen()).toEqual(["Godaan", "en", false]);
  // Changing back in time leaves it as it is.
  show("गोदान", "hi");
  show("Godaan", "en");
  act(() => vi.advanceTimersByTime(500));
  expect(seen()).toEqual(["Godaan", "en", false]);
  act(() => root.unmount());
});

it("makes the change at once where there is no fading, or none is wanted", () => {
  const change = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  smoothly(change);
  expect(change).toHaveBeenCalledTimes(1);
  document.startViewTransition = vi.fn();
  smoothly(change);
  expect(change).toHaveBeenCalledTimes(2);
  expect(document.startViewTransition).not.toHaveBeenCalled();
});

it("keeps the old page until the new text is there, but not for long", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Object.defineProperty(document, "fonts", { value: { status: "loaded" }, configurable: true });
  let ready = false;
  document.startViewTransition = ((update: () => Promise<void>) => {
    ready = false;
    void update().then(() => (ready = true));
    return { ready: Promise.resolve() };
  }) as unknown as typeof document.startViewTransition;
  const opening = document.createElement("main");
  opening.dataset.loading = "";

  smoothly(() => document.body.append(opening));
  await vi.advanceTimersByTimeAsync(100);
  expect(ready).toBe(false);
  opening.remove();
  await vi.advanceTimersByTimeAsync(20);
  expect(ready).toBe(true);

  smoothly(() => document.body.append(opening));
  await vi.advanceTimersByTimeAsync(400);
  expect(ready).toBe(false);
  await vi.advanceTimersByTimeAsync(200);
  expect(ready).toBe(true);
});
