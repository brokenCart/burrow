import { Redis } from "@upstash/redis";

/** How long a reader may wait for the usage count before the call is refused. */
const TIMEOUT_MS = 3000;

let client: Redis | undefined;

/**
 * The usage counts, on the server only. Any failure throws, and a caller must then
 * refuse the Sarvam call instead of letting it through.
 */
export function redis(): Redis {
  if (client) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are not set.");
  client = new Redis({
    url,
    token,
    // A retry could count the same use twice.
    retry: false,
    signal: () => AbortSignal.timeout(TIMEOUT_MS),
    enableTelemetry: false,
  });
  return client;
}
