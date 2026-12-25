import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => vi.resetModules());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("redis", () => {
  it("throws when it is not set up", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const { redis } = await import("@/lib/redis");
    expect(() => redis()).toThrow("not set");
  });

  it("throws when Redis cannot be reached, without trying again", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    const fetch = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", fetch);
    const { redis } = await import("@/lib/redis");
    await expect(redis().incr("uses")).rejects.toThrow("fetch failed");
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("throws when Redis does not answer in time", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort(new Error("too slow")));
    vi.stubGlobal("fetch", (_: string, init: RequestInit) =>
      init.signal?.aborted ? Promise.reject(init.signal.reason) : Promise.resolve(Response.json({ result: 1 })),
    );
    const { redis } = await import("@/lib/redis");
    await expect(redis().incr("uses")).rejects.toThrow();
  });
});
