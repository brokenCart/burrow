// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { CATCH_INSTALL } from "@/lib/config/site";
import { askToInstall, installWay } from "@/lib/install";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

let installed: boolean;
function use(userAgent: string, maxTouchPoints = 5) {
  vi.stubGlobal("navigator", { userAgent, maxTouchPoints });
}
new Function(CATCH_INSTALL)();
function offer() {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: vi.fn(async () => {}) });
  dispatchEvent(event);
  return event;
}

beforeEach(() => {
  installed = false;
  window.installOffer = undefined;
  vi.stubGlobal("matchMedia", () => ({ matches: installed }));
  use("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36");
});

it("lets the browser ask, once, when it has offered to", () => {
  expect(installWay()).toBeUndefined();
  const event = offer();
  expect(event.defaultPrevented).toBe(true);
  expect(installWay()).toBe("ask");
  askToInstall();
  expect(event.prompt).toHaveBeenCalledOnce();
  expect(installWay()).toBeUndefined();
});

it("shows the steps on iPhones and iPads, but not on a Mac or inside another app", () => {
  use(IPHONE);
  expect(installWay()).toBe("steps");
  use(MAC);
  expect(installWay()).toBe("steps");
  use(MAC, 0);
  expect(installWay()).toBeUndefined();
  use(`${IPHONE} Instagram 400.0`);
  expect(installWay()).toBeUndefined();
});

it("offers nothing in the installed app", () => {
  installed = true;
  use(IPHONE);
  offer();
  expect(installWay()).toBeUndefined();
});
