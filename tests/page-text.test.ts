import { describe, expect, it } from "vitest";
import { barTop } from "@/lib/page-text";

const screen = { top: 110, bottom: 800 };

describe("barTop", () => {
  it("goes above the selection for a mouse, and below it for a finger", () => {
    expect(barTop({ top: 400, bottom: 430 }, screen, false)).toBe(344);
    expect(barTop({ top: 400, bottom: 430 }, screen, true)).toBe(462);
  });

  it("goes below the first lines, where the header would cover it", () => {
    expect(barTop({ top: 130, bottom: 160 }, screen, false)).toBe(172);
    expect(barTop({ top: 60, bottom: 160 }, screen, false)).toBe(172);
  });

  it("stays on the screen when the selection reaches the bottom", () => {
    expect(barTop({ top: 700, bottom: 780 }, screen, true)).toBe(740);
    expect(barTop({ top: 50, bottom: 900 }, screen, false)).toBe(740);
  });
});
