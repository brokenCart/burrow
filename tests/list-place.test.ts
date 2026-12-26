import { describe, expect, it } from "vitest";
import { listPlace } from "@/lib/list-place";

const phone = { width: 390, height: 844 };
const button = (top: number, left = 250) => ({ top, bottom: top + 44, left, right: left + 90 });

describe("listPlace", () => {
  it("opens below at full height when every row fits", () => {
    expect(listPlace(button(12), phone, 11, 44)).toEqual({ above: false, alignRight: true, maxHeight: 484 });
  });

  it("opens above when there is only room there", () => {
    expect(listPlace(button(780, 16), phone, 5, 44)).toEqual({ above: true, alignRight: false, maxHeight: 220 });
  });

  it("stays below when neither side has room and below has more", () => {
    const { above, maxHeight } = listPlace(button(200), { width: 320, height: 640 }, 11, 44);
    expect(above).toBe(false);
    expect(maxHeight).toBeLessThanOrEqual(640 - 244);
  });

  it("ends in the middle of a row when it has to scroll", () => {
    for (let height = 300; height < 560; height += 7) {
      const { maxHeight } = listPlace(button(12), { width: 390, height }, 11, 44);
      if (maxHeight < 484) expect((maxHeight / 44) % 1).toBe(0.5);
    }
  });
});
