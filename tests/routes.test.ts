import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const evaluate = vi.hoisted(() => vi.fn());
const decrby = vi.hoisted(() => vi.fn<(key: string, amount: number) => Promise<number>>(async () => 0));
vi.mock("@/lib/redis", () => ({ redis: () => ({ eval: evaluate, decrby }) }));

vi.stubEnv("GOOGLE_CLIENT_ID", "client");
vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
vi.stubEnv("BETTER_AUTH_SECRET", "a-secret-that-is-only-used-in-tests-0123456789");
vi.stubEnv("SARVAM_API_KEY", "key");

const { auth, signedInReader } = await import("@/lib/auth");
const routes = {
  translate: (await import("@/app/api/translate/route")).POST,
  cards: (await import("@/app/api/cards/route")).POST,
  names: (await import("@/app/api/names/route")).POST,
  define: (await import("@/app/api/define/route")).POST,
  speak: (await import("@/app/api/speak/route")).POST,
  pages: (await import("@/app/api/pages/route")).POST,
};

const s = (n: number, text: string) => ({ id: `c1-p1-s${n}`, text });
const inputs = {
  translate: { bookId: "b", chapterId: "c1", bookTitle: "Test", lang: "hi", sentences: [s(1, "She fell.")], before: [], after: [] },
  cards: {
    bookId: "b", chapterId: "c1", bookTitle: "Test", chapterTitle: "One", lang: "hi",
    sentences: [s(1, "She fell.")], translations: [{ sentenceId: "c1-p1-s1", text: "वह गिर गई।" }],
  },
  define: { bookTitle: "Test", sourceLang: "en", lang: "hi", wordLang: "en", word: "fell", original: "She fell.", translation: "वह गिर गई।" },
  names: { bookTitle: "Test", sourceLang: "en", lang: "hi", names: ["The Storm", "The Road"] },
  speak: { text: "वह गिर गई।", lang: "hi", timed: false },
  pages: { lang: "hi", pages: 3, pdf: Buffer.from("%PDF-1.7").toString("base64") },
};
type Route = keyof typeof routes;
const names = Object.keys(routes) as Route[];

const post = (route: Route, cookie: string, body: unknown = inputs[route]) =>
  routes[route](
    new Request(`http://localhost:3000/api/${route}`, { method: "POST", headers: { cookie }, body: JSON.stringify(body) }),
  );

/** Whether Google has checked the address. */
let verified = true;
/** Every address the code tried to reach. */
const reached: string[] = [];
/** Answers Sarvam's requests instead, given what was sent. */
let sarvam: ((body: string) => Response) | undefined;
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Stands in for Google and Sarvam. */
function answer(url: string, googleId: string) {
  if (url.startsWith("https://oauth2.googleapis.com/token")) {
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: "https://accounts.google.com", aud: "client", sub: googleId, iat: now, exp: now + 3600,
      email: `${googleId}@example.com`, email_verified: verified, name: "Reader", picture: "https://example.com/me.jpg",
    };
    return Response.json({
      access_token: "token", token_type: "Bearer", expires_in: 3600, scope: "openid email profile",
      id_token: `${encode({ alg: "RS256", typ: "JWT" })}.${encode(claims)}.c2ln`,
    });
  }
  return Response.json({ choices: [{ finish_reason: "stop", message: { content: "[c1-p1-s1] वह गिर गई।" } }] });
}

const cookiesOf = (response: Response) =>
  response.headers.getSetCookie().map((c) => c.split(";")[0]!).filter((c) => !c.endsWith("=")).join("; ");

/** Goes through the real sign-in, with only Google replaced. */
async function signIn(googleId: string) {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    reached.push(url);
    if (sarvam && url.includes("sarvam")) return sarvam(String(init?.body));
    return answer(url, googleId);
  }));
  const start = await auth.handler(
    new Request("http://localhost:3000/api/auth/sign-in/social", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ provider: "google", callbackURL: "/" }),
    }),
  );
  const { url } = (await start.json()) as { url: string };
  const google = new URL(url);
  const back = await auth.handler(
    new Request(`http://localhost:3000/api/auth/callback/google?code=code&state=${google.searchParams.get("state")}`, {
      headers: { cookie: cookiesOf(start) },
    }),
  );
  return { google, cookie: cookiesOf(back), back };
}

const sarvamCalls = () => reached.filter((url) => url.includes("sarvam"));

beforeEach(() => {
  reached.length = 0;
  sarvam = undefined;
  evaluate.mockReset().mockResolvedValue("ok");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

describe("sign-in", () => {
  it("asks Google only for the basics", async () => {
    const { google } = await signIn("111");
    expect(google.searchParams.get("scope")!.split(" ").sort()).toEqual(["email", "openid", "profile"]);
    expect(google.searchParams.get("redirect_uri")).toBe("http://localhost:3000/api/auth/callback/google");
  });

  it("knows a reader by their Google ID, however often they sign in", async () => {
    const first = await signIn("222");
    const again = await signIn("222");
    expect(await signedInReader(new Headers({ cookie: first.cookie }))).toMatchObject({ id: "222" });
    expect(await signedInReader(new Headers({ cookie: again.cookie }))).toMatchObject({ id: "222" });
  });

  it("shows a reader their account, and signs them out", async () => {
    const { cookie } = await signIn("555");
    const session = (headers: HeadersInit) =>
      auth.handler(new Request("http://localhost:3000/api/auth/get-session", { headers })).then((r) => r.json());
    expect(await session({ cookie })).toMatchObject({ user: { email: "555@example.com" } });
    expect(await session({})).toBeNull();

    const out = await auth.handler(
      new Request("http://localhost:3000/api/auth/sign-out", {
        method: "POST",
        headers: { cookie, "content-type": "application/json", origin: "http://localhost:3000" },
        body: "{}",
      }),
    );
    expect(out.status).toBe(200);
    // Every cookie that held the session is emptied.
    const emptied = out.headers.getSetCookie().filter((c) => /^[^=]+=;/.test(c)).map((c) => c.split("=")[0]);
    const held = cookie.split("; ").map((c) => c.split("=")[0]!).filter((name) => name.includes("session"));
    expect(held.length).toBeGreaterThan(0);
    expect(emptied).toEqual(expect.arrayContaining(held));
  });

  it("knows the accounts without limits, by a verified address", async () => {
    vi.stubEnv("UNLIMITED_EMAILS", "unchecked@example.com, Owner@Example.com");
    const reader = async (googleId: string) => signedInReader(new Headers({ cookie: (await signIn(googleId)).cookie }));
    expect(await reader("owner")).toEqual({ id: "owner", unlimited: true });
    expect(await reader("wner")).toEqual({ id: "wner", unlimited: false });
    verified = false;
    expect(await reader("unchecked")).toEqual({ id: "unchecked", unlimited: false });
    verified = true;
    vi.stubEnv("UNLIMITED_EMAILS", "");
    expect(await reader("owner")).toEqual({ id: "owner", unlimited: false });
  });

  it("tells the app who has no limits, and nothing else about them", async () => {
    vi.stubEnv("UNLIMITED_EMAILS", "owner@example.com");
    const { GET } = await import("@/app/api/limits/route");
    const ask = async (cookie: string) => (await GET(new Request("http://localhost:3000/api/limits", { headers: { cookie } }))).json();
    expect(await ask((await signIn("owner")).cookie)).toEqual({ unlimited: true });
    expect(await ask((await signIn("1")).cookie)).toEqual({ unlimited: false });
    expect(await ask("")).toEqual({ unlimited: false });
    vi.stubEnv("UNLIMITED_EMAILS", "");
  });

  it("does not let a reader change their ID", async () => {
    const { cookie } = await signIn("333");
    const response = await auth.handler(
      new Request("http://localhost:3000/api/auth/update-user", {
        method: "POST",
        headers: { cookie, "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ googleId: "444" }),
      }),
    );
    expect(response.status).toBe(404);
  });
});

describe.each(names)("/api/%s", (route) => {
  const refused = async (response: Response, status: number, problem: string) => {
    expect(response.status).toBe(status);
    const body = (await response.json()) as { problem: string; resetsAt?: string };
    expect(body.problem).toBe(problem);
    expect(sarvamCalls()).toEqual([]);
    return body;
  };

  it("refuses a reader who isn't signed in, or whose cookie is forged", async () => {
    await refused(await post(route, ""), 401, "signIn");
    const { cookie } = await signIn("1");
    const forged = cookie.replace(/=[^;]{20}/g, "=AAAAAAAAAAAAAAAAAAAA");
    expect(forged).not.toBe(cookie);
    await refused(await post(route, forged), 401, "signIn");
    expect(evaluate).not.toHaveBeenCalled();
  });

  it("refuses an expired session", async () => {
    const { cookie } = await signIn("1");
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 8 * 24 * 60 * 60 * 1000 });
    await refused(await post(route, cookie), 401, "signIn");
  });

  it("refuses when the reader's or the site's limit is used up, and says when it resets", async () => {
    const { cookie } = await signIn("1");
    evaluate.mockResolvedValue("reader");
    expect(Date.parse((await refused(await post(route, cookie), 429, "readerLimit")).resetsAt!)).toBeGreaterThan(Date.now());
    evaluate.mockResolvedValue("site");
    await refused(await post(route, cookie), 429, "siteLimit");
  });

  it("refuses when the day's money runs out between the count and the call", async () => {
    const { cookie } = await signIn("1");
    evaluate.mockResolvedValueOnce("ok").mockResolvedValue("site");
    await refused(await post(route, cookie), 429, "siteLimit");
  });

  it("refuses when Redis fails or answers nonsense", async () => {
    const { cookie } = await signIn("1");
    evaluate.mockRejectedValue(new TypeError("fetch failed"));
    await refused(await post(route, cookie), 503, "unavailable");
    evaluate.mockResolvedValue(null);
    await refused(await post(route, cookie), 503, "unavailable");
  });

  it("refuses bad input without counting it", async () => {
    const { cookie } = await signIn("1");
    await refused(await post(route, cookie, { ...inputs[route], lang: "xx" }), 400, "invalid");
    await refused(await post(route, cookie, "x".repeat(5_000_000)), 413, "invalid");
    expect(evaluate).not.toHaveBeenCalled();
  });
});

it("counts nothing for an account without limits, and asks nobody whether it may go on", async () => {
  vi.stubEnv("UNLIMITED_EMAILS", "owner@example.com");
  evaluate.mockResolvedValue("site");
  const { cookie } = await signIn("owner");
  expect((await post("translate", cookie)).status).toBe(200);
  sarvam = () => Response.json({ audios: [Buffer.from("sound").toString("base64")] });
  expect((await post("speak", cookie)).status).toBe(200);
  sarvam = () => Response.json({ error: { message: "down" } }, { status: 500 });
  for (const route of names) expect((await post(route, cookie)).status).toBe(502);
  expect(evaluate).not.toHaveBeenCalled();
  // Everyone else still has them.
  expect((await post("translate", (await signIn("1")).cookie)).status).toBe(429);
  vi.stubEnv("UNLIMITED_EMAILS", "");
});

describe("/api/pages", () => {
  const job = (status: string, pagesTotal: number) => (url: string) =>
    url.endsWith("/parse")
      ? { job_id: "j1", status: "pending" }
      : url.endsWith("/status")
        ? { job_id: "j1", status, usage: { pages_total: pagesTotal } }
        : {
            job_id: "j1", type: "digitise", status, usage: {},
            documents: [{ pages: [
              { page_num: 2, blocks: [{ layout_tag: "paragraph", text: "तीन।", reading_order: 1 }] },
              { page_num: 1, blocks: [{ layout_tag: "paragraph", text: "दो।", reading_order: 2 }, { layout_tag: "headline", text: "एक", reading_order: 1 }] },
            ] }],
          };
  const read = async (answers: (url: string) => object) => {
    const { cookie } = await signIn("1");
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => Response.json(answers(input instanceof Request ? input.url : String(input)))));
    return post("pages", cookie);
  };

  it("sends the text of each page in reading order", async () => {
    const response = await read(job("completed", 3));
    expect(await response.json()).toEqual({
      pages: [[{ tag: "headline", text: "एक" }, { tag: "paragraph", text: "दो।" }], [{ tag: "paragraph", text: "तीन।" }]],
    });
  });

  it.each([["some pages couldn't be read", "partially_completed", 3], ["there were more pages than it was told", "completed", 20]])(
    "refuses when %s", async (_, status, total) => expect((await read(job(status, total))).status).toBe(502),
  );

  it("takes only PDFs, and no more pages than Sarvam reads at once", async () => {
    const { cookie } = await signIn("1");
    expect((await post("pages", cookie, { ...inputs.pages, pages: 21 })).status).toBe(400);
    expect((await post("pages", cookie, { ...inputs.pages, pdf: Buffer.from("PK").toString("base64") })).status).toBe(400);
    expect(sarvamCalls()).toEqual([]);
  });
});

it("translates for a signed-in reader within the limits", async () => {
  const { cookie } = await signIn("1");
  const response = await post("translate", cookie);
  expect(await response.json()).toEqual({ translations: [{ sentenceId: "c1-p1-s1", lang: "hi", text: "वह गिर गई।" }] });
  expect(sarvamCalls()).toHaveLength(1);
});

describe("/api/define", () => {
  const book = { bookTitle: "Test", sourceLang: "en", wordLang: "en", word: "fell" };
  const answerWith = (content: string) => () => Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });

  it("explains a word of the original that isn't translated yet", async () => {
    const { cookie } = await signIn("1");
    sarvam = answerWith("[1] fell = गिरना | ऊपर से नीचे आ जाना");
    const response = await post("define", cookie, { ...book, lang: "hi", original: "She fell." });
    expect(await response.json()).toEqual({ meaning: { match: "गिरना", text: "ऊपर से नीचे आ जाना" } });
  });

  it("explains a word of a book in the reader's own language", async () => {
    const { cookie } = await signIn("1");
    sarvam = answerWith("[1] fell = dropped | came down quickly");
    const response = await post("define", cookie, { ...book, lang: "en", translation: "She fell." });
    expect(await response.json()).toEqual({ meaning: { match: "dropped", text: "came down quickly" } });
  });

  it("refuses a word that isn't in the sentence", async () => {
    const { cookie } = await signIn("1");
    expect((await post("define", cookie, { ...book, lang: "hi", original: "She sat." })).status).toBe(400);
    expect((await post("define", cookie, { ...book, lang: "hi", translation: "वह गिर गई।" })).status).toBe(400);
  });
});

describe("when Sarvam fails", () => {
  /** What was given back to the reader: the name of the count, and how much. */
  const givenBack = () =>
    evaluate.mock.calls.filter(([script]) => String(script).includes("failures")).map(([, , args]) => (args as unknown[]).slice(1, 3));

  it.each([
    ["translate", ["chapters", 9]], ["cards", ["chapters", 9]], ["names", ["names", 2]], ["define", ["meanings", 1]], ["speak", ["clips", 1]], ["pages", ["pages", 3]],
  ] as const)("does not count /api/%s against the reader", async (route, use) => {
    const { cookie } = await signIn("1");
    sarvam = () => Response.json({ error: { message: "down" } }, { status: 500 });
    expect((await post(route, cookie)).status).toBe(502);
    expect(givenBack()).toEqual([use]);
  });

  it("counts what worked", async () => {
    const { cookie } = await signIn("1");
    expect((await post("translate", cookie)).status).toBe(200);
    expect(givenBack()).toEqual([]);
  });

  it("still sends the cards that were made, and says why one is missing", async () => {
    const { cookie } = await signIn("1");
    const ids = Array.from({ length: 20 }, (_, i) => i + 1);
    const body = {
      ...inputs.cards,
      sentences: ids.map((n) => s(n, `Sentence ${n}.`)),
      translations: ids.map((n) => ({ sentenceId: `c1-p1-s${n}`, text: `वाक्य ${n}।` })),
    };
    const content = JSON.stringify({ line: "none", headline: "शीर्षक", body1: "एक।", body2: "दो।" });
    sarvam = (sent) =>
      sent.includes("sarvam-prism") ? Response.json({ answers: { faithful: { type: "noul", noul: 0.9 } } }) :
      sent.includes("Sentence 1.") ? Response.json({ choices: [{ finish_reason: "stop", message: { content } }] }) : Response.json({}, { status: 429 });
    const response = await post("cards", cookie, body);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ cards: [{ id: "c1-p1-s1-card" }], why: { problem: "busy" } });
    expect(givenBack()).toEqual([]);
  });

  describe("to read something aloud", () => {
    /** What goes back to the day's money, in millionths of a rupee. */
    const returned = async (answers: () => Response, timed = false) => {
      const { cookie } = await signIn("1");
      decrby.mockClear();
      sarvam = answers;
      await post("speak", cookie, { ...inputs.speak, timed });
      return decrby.mock.calls.map(([, amount]) => amount);
    };
    const [speech, timing] = [20_000, 245_000];
    const down = (status: number) => Response.json({ error: { message: "down" } }, { status });

    it("gives the money back if Sarvam says that it failed", async () => {
      expect(await returned(() => down(500))).toEqual([speech]);
      expect(await returned(() => down(429))).toEqual([speech]);
    });

    it("keeps it counted if nobody can tell whether Sarvam did the work", async () => {
      expect(await returned(() => down(504))).toEqual([]);
      expect(await returned(() => { throw new Error("The connection was lost."); })).toEqual([]);
    });

    it("gives back only the money for finding the words if that fails", async () => {
      let asked = 0;
      expect(await returned(() => (asked++ ? down(500) : Response.json({ audios: ["c291bmQ="] })), true)).toEqual([timing]);
      expect(asked).toBe(2);
    });
  });

  it("still sends the recording when its words can't be found", async () => {
    const { cookie } = await signIn("1");
    sarvam = () => Response.json({ request_id: "1", audios: ["c291bmQ="] });
    const response = await post("speak", cookie, { ...inputs.speak, timed: true });
    expect(await response.json()).toEqual({ audio: "c291bmQ=", starts: [] });
  });
});
