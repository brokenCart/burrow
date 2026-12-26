/**
 * Runs the counting scripts on the real Redis database, under a date long past,
 * so that today's counts are never touched: npm run test:limits
 */
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { LIMITS } from "@/lib/config/limits";
import { redis } from "@/lib/redis";
import { countUse, resetsAt, reserve, today } from "@/lib/usage";

const reader = `test-${crypto.randomUUID()}`;
const clear = async () => {
  await redis().del(`burrow:reader:${reader}:2001-01-01`, "burrow:site:2001-01-01");
};
const settled = async (calls: Promise<unknown>[]) =>
  (await Promise.allSettled(calls)).filter((result) => result.status === "fulfilled").length;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2001-01-01T12:00:00+05:30") });
  await clear();
});
afterAll(clear);

it("changes day at midnight in India", () => {
  expect(today(Date.parse("2026-12-26T18:29:59Z"))).toBe("2026-12-26");
  expect(today(Date.parse("2026-12-26T18:30:00Z"))).toBe("2026-12-27");
  expect(resetsAt(Date.parse("2026-12-26T18:29:59Z")).toISOString()).toBe("2026-12-26T18:30:00.000Z");
  expect(resetsAt(Date.parse("2026-12-26T18:30:00Z")).toISOString()).toBe("2026-12-27T18:30:00.000Z");
});

it("allows exactly the day's meanings and clips, even when asked for all at once", async () => {
  const { meanings, clips } = LIMITS.perDay;
  expect(await settled(Array.from({ length: meanings + 10 }, () => countUse(reader, { kind: "meaning" })))).toBe(meanings);
  expect(await settled(Array.from({ length: clips + 10 }, () => countUse(reader, { kind: "clip" })))).toBe(clips);
  await expect(countUse(reader, { kind: "clip" })).rejects.toMatchObject({ limit: "reader" });
});

it("counts a chapter once, stops at the limit, and lets a started chapter finish", async () => {
  const work = (chapter: string, characters = 100) => countUse(reader, { kind: "chapter", chapter, characters });
  for (let n = 1; n <= LIMITS.perDay.chapters; n++) await Promise.all([work(`c${n}`), work(`c${n}`)]);
  await expect(work("one too many")).rejects.toMatchObject({ limit: "reader" });
  await work("c1");
  await expect(work("c1", LIMITS.charactersPerChapter)).rejects.toMatchObject({ limit: "reader" });
});

it("does not count what failed, until there are too many failures in a day", async () => {
  const other = `${reader}-failed`;
  const chapter = { kind: "chapter", chapter: "c1", characters: LIMITS.charactersPerChapter + 1 } as const;
  const count = (field: string) => redis().hget(`burrow:reader:${other}:2001-01-01`, field);
  try {
    // Counted as two chapters, and both come back. The part that worked stays.
    await countUse(other, { ...chapter, characters: 100 });
    await (await countUse(other, chapter))();
    expect(await count("chapters")).toBe(1);
    for (let n = 1; n < LIMITS.freeFailuresPerDay; n++) await (await countUse(other, { kind: "clip" }))();
    expect(await count("clips")).toBe(0);
    await (await countUse(other, { kind: "clip" }))();
    expect(await count("clips")).toBe(1);
  } finally {
    await redis().del(`burrow:reader:${other}:2001-01-01`);
  }
});

it("counts a very long chapter as several, so a whole book can't pass as one", async () => {
  const other = `${reader}-long`;
  const part = LIMITS.charactersPerChapter / 4;
  const work = (chapter: string) => countUse(other, { kind: "chapter", chapter, characters: part });
  try {
    const results = await settled(Array.from({ length: 4 * LIMITS.perDay.chapters + 5 }, () => work("whole book")));
    expect(results).toBe(4 * LIMITS.perDay.chapters);
    await expect(work("another")).rejects.toMatchObject({ limit: "reader" });
  } finally {
    await redis().del(`burrow:reader:${other}:2001-01-01`);
  }
});

it("never lets the site pass its cap, and gives back what wasn't spent", async () => {
  const third = LIMITS.siteRupeesPerDay / 3;
  const results = await Promise.allSettled(Array.from({ length: 8 }, () => reserve(third - 0.01)));
  const settle = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  expect(settle).toHaveLength(3);
  await expect(reserve(1)).rejects.toMatchObject({ limit: "site" });
  await settle[0]!(0.5);
  await (await reserve(1))(1);

  await reserve(third - 2);
  await redis().incrby("burrow:site:2001-01-01", 10_000_000);
  await expect(countUse(`${reader}-other`, { kind: "meaning" })).rejects.toMatchObject({ limit: "site" });
});

it("forgets old counts", async () => {
  expect(await redis().ttl(`burrow:reader:${reader}:2001-01-01`)).toBeGreaterThan(0);
  expect(await redis().ttl("burrow:site:2001-01-01")).toBeGreaterThan(0);
});
