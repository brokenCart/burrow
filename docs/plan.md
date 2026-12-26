# Burrow build plan

Handoff written 25 December 2026. Submission is due 29 December 2026.

Read `docs/claude-code-prompt.md` (the full brief), `PRODUCT.md` and `docs/design.png` first. The brief applies except where "Approved decisions" below changes it.

## Status

This plan is kept as a record. The code for all six milestones is written, and the README describes the app as it is now.

- The repo is public at https://github.com/brokenCart/burrow.
- Still to check before submitting: the live site, with Google sign-in, on a real phone.

## Approved decisions

1. **Split very long sentences at semicolons.** Each piece gets its own sentence ID, so highlights stay close to the mockup.
2. **Milestone 1 may use the Sarvam key in `.env.local`.** This covers sending Chapter 1 to Sarvam, plus a few reruns to tune the prompts. Stop at ₹10 of total usage, counted across runs.

These were part of the plan the user approved:

- Add optional emphasis ranges to `Sentence`, since the mockup shows italics and the brief's type holds only plain text.
- Use `client.chat.completionsV2` with `sarvam-105b`. The brief names `client.chat.completions`, which still works but uses the legacy v1 endpoint.
- Add a daily character cap per user alongside the chapter limit. Chapters arrive in batches and the server stores no books, so it can't trust the client's chapter count.

## Milestones

Stop after each one, say what works and what doesn't, and wait for the user.

| # | Build | Done when |
|---|---|---|
| 1 | EPUB parser, prompts and `scripts/try-chapter.ts` | The user approves the Hindi in the side-by-side file; tokens are printed |
| 2 | Next.js app, design tokens, fonts, types, IndexedDB, parser tests | Types, lint and tests pass |
| 3 | Library, feed and passage using saved Alice JSON | They match `design.png` at 390px and pass an Impeccable critique |
| 4 | Word meanings, two-way highlighting, listen, save and copy | Both work by touch, with Alice needing no live calls |
| 5 | Google sign-in and limits first, then upload, languages and voice | Expired session, used-up user limit, used-up site limit and Redis failure all refuse the call |
| 6 | Offline support, icon, error states, README, deploy | The installed app opens Alice offline |

Target: Hindi approved on 26 December, milestone 5 finished by the 28th, and the 29th kept for fixes and submission.

The library screen has no mockup. Plan it with `/impeccable shape library` before building it in milestone 3.

## Checked facts

**EPUB (`books/alice.epub`)**

- Public domain according to its metadata, sourced from Project Gutenberg.
- Chapters are `OEBPS/Chapter-01.xhtml` to `Chapter-12.xhtml`. The spine also has cover, title, contents, illustration list, prelude and Christmas pages; contents and illustrations are marked `linear="no"`.
- Chapter 1 has about 2,160 words, 24 paragraphs and 3 illustrations (02, 03, 04). A rough regex split gave 72 sentences, the longest 108 words. Splitting at semicolons will raise the count.
- Each chapter title is an `h1`; "Chapter 1" sits in a separate `div.name`.
- The opening drop cap splits a word across spans: `<span class="drop">A</span><span class="first">lice</span>`. It must parse as "Alice".
- Quotation marks are single curly quotes, and the closing quote is the same character as the apostrophe. Emphasis uses `em`. Images are JPGs inside `div.illustration`.

**Sarvam (docs read 25 December 2026)**

- `sarvam-105b`: ₹10 per 1M input tokens and ₹25 per 1M output, introductory pricing through the end of 2026. Reasoning is billed as output.
- 60 requests per minute on pay as you go. `max_tokens` is capped at 4,096 on Starter. On v2, always set it explicitly, or generation can run to the context limit.
- `response_format` with `json_schema` and `"strict": true` is documented. The JSON arrives as a string in `message.content`. Not yet tested here.
- Reasoning is on by default at `low`. The docs turn it off with `reasoning_effort=None` in Python; confirm the JavaScript equivalent against the SDK types.
- `bulbul:v4-flash`: ₹2 per 1,000 characters, 2,500 characters per REST request. Speaker IDs look like `aparna_hi_customer`; v3 short names return 400. Malayalam and Odia have no dedicated voices, but other v4 voices can speak them when `language_code` is set. The default speaker is an ads voice, so choose one explicitly.
- A `402` means credits have run out. Do not retry it.

**Tooling**

- Node 26.15.1, npm 11.21.3. ImageMagick is installed; `rsvg-convert` is not.
- Latest versions on npm: `next` 16.5.3, `sarvamai` 1.1.25, `@serwist/turbopack` 9.6.0 (needs `esbuild` as a peer), `better-auth` 1.7.32, `@upstash/redis` 1.41.1.

## Still needed from the user

- **Before milestone 3:** which languages Alice ships in, and whether that means all 12 chapters. Suggested: the full book in Hindi, then more languages if someone can check them.
- **Before milestone 5:** Google OAuth credentials, an Upstash database, and the most to spend per day, which sets the site-wide cap.

## Working rules to remember

- Make small commits at each working step. Ask before pushing; the repo is public.
- Never log, print or commit the Sarvam key.
- Never fake a result. If Sarvam fails, show the error.
