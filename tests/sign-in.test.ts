import { expect, it } from "vitest";
import { isInAppBrowser } from "@/lib/sign-in";

const iPhone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const android = "Mozilla/5.0 (Linux; Android 15; Pixel 8";

it("recognises browsers inside other apps, where Google refuses to sign in", () => {
  expect(isInAppBrowser(`${iPhone} Mobile/15E148 Instagram 390.0`)).toBe(true);
  expect(isInAppBrowser(`${iPhone} Mobile/15E148`)).toBe(true);
  expect(isInAppBrowser(`${android}; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0 Mobile Safari/537.36`)).toBe(true);
});

it("leaves real browsers alone", () => {
  expect(isInAppBrowser(`${iPhone} Version/18.5 Mobile/15E148 Safari/604.1`)).toBe(false);
  expect(isInAppBrowser(`${iPhone} CriOS/143.0 Mobile/15E148 Safari/604.1`)).toBe(false);
  expect(isInAppBrowser(`${android}) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36`)).toBe(false);
  expect(isInAppBrowser("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36")).toBe(false);
});
