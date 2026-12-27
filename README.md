# Burrow

**Fall into any book, in your language.**

**Try it: [burrow-five.vercel.app](https://burrow-five.vercel.app)**. The Alice demo needs no account.

Burrow turns the chapters of a book into cards you can swipe through, written in the Indian language you read best. When a card pulls you in, open the passage behind it, with the author's own words next to the translation. From there you can go on to the next passage, or read the whole chapter on one page.

Made for the Sarvam Year-End Hackathon, in the "Read More Books" track.

![The library, a card, and the passage behind it](docs/screens.webp)

## What it does

- **Reads your own books.** Add an EPUB or a PDF without copy protection, even a scanned one. The file stays on your device, and only the part being prepared is sent: text from an EPUB, pages from a PDF.
- **Works in 11 languages:** Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and English, for both the book and the interface.
- **Shows the original beside the translation.** Select text in either one to listen to it, save it or copy it.
- **Explains words.** Tap one, on a card or in either language of a passage, for its meaning in that sentence. With a keyboard, use the arrow keys and Enter. Every word you look up is kept in a list with its sentence, and you can hide the meanings to test yourself.
- **Reads aloud.** On a card each word is highlighted as it is spoken. A whole chapter can be listened to from any sentence, at five speeds, with the buttons on the lock screen.
- **Suits your eyes.** Change the text size or switch to a dark page, from any screen where you pick or read a book.
- **Works offline.** Install it with the button on the home page, or from the browser menu. Alice in the languages you have picked, and everything already prepared from your own books, opens without a connection.

The first chapter of *Alice's Adventures in Wonderland* comes ready in all 11 languages, with audio and word meanings and no sign-in.

## Where Sarvam is used

| What | Model | Code |
| --- | --- | --- |
| Translating the book | `sarvam-105b-conversations` | `lib/sarvam/translate.ts` |
| Writing the cards | `sarvam-105b` | `lib/sarvam/cards.ts` |
| Checking each card against its passage | Prism (`sarvam-prism`) | `lib/sarvam/prism.ts` |
| Translating the names of books and chapters | Sarvam Translate (`sarvam-translate:v1`), checked by Prism | `lib/sarvam/names.ts` |
| Reading the pages of a PDF | Document AI | `lib/sarvam/pages.ts` |
| Explaining a word | `sarvam-105b-conversations` | `lib/sarvam/define.ts` |
| Reading aloud | `bulbul:v4-flash` | `lib/sarvam/speak.ts` |
| Finding when each word is spoken | `saaras:v4` | `lib/sarvam/listen.ts` |

Sarvam is called only from the server, so the key never reaches the browser. A quotation on a card must be a line that is really in the translation.

Prism compares every new card with the author's own words before it is shown. A card that says something the passage doesn't is written again, and if that one fails too, the card uses only sentences from the passage. A translated name that Prism doubts is translated again by `sarvam-105b-conversations`.

If Sarvam fails, Burrow says so and never fills the gap with made-up text.

## How it is built

Next.js, React, TypeScript and Tailwind CSS. EPUBs are read in the browser. A PDF is cut into chapters there, and the pages of a chapter are sent to Document AI when it is first opened. Books, translations and recordings are kept in the browser, in IndexedDB. Serwist makes the service worker. Better Auth handles Google sign-in without a database.

Upstash Redis only counts usage, under each reader's Google account number. It holds no names, emails or book text, and the counts are deleted after two days.

## Run it

You need Node 24.15 or newer, a [Sarvam API key](https://dashboard.sarvam.ai), an [Upstash Redis](https://console.upstash.com) database and a [Google sign-in client](https://console.cloud.google.com/auth/clients).

```sh
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

In Google's settings, add `http://localhost:3000/api/auth/callback/google` as a redirect address. Without any keys, the Alice chapter still works.

Offline reading only works in a production build: `npm run build && npm start`.

| Check | Command |
| --- | --- |
| Tests | `npm test` |
| Types and lint | `npm run typecheck` and `npm run lint` |
| Limits, against the real database | `npm run test:limits` |

GitHub runs the tests, types, lint and a build on every push.

### Put it online

Import the repository into Vercel and add every name from `.env.example`, with `BETTER_AUTH_URL` set to the live address. Add `<live address>/api/auth/callback/google` to the redirect addresses in Google's settings. `UNLIMITED_EMAILS` is optional: Google accounts listed there have no limits, and what they use isn't counted.

## Known limits

- Each reader gets 3 new chapters, 50 word meanings and 20 recordings a day, 40 pages of PDFs, and up to 300 translated names of books and chapters. A chapter of more than about 20,000 characters counts as two or more. All readers together share ₹50 of Sarvam use a day. Both start again at midnight in India. A request that fails doesn't count against the reader, up to 20 a day.
- Listening to a whole chapter takes one recording for about every 600 characters, so a long chapter can take more than one day's 20. Those already made are kept, and it goes on from there the next day.
- While a chapter is read aloud, the highlighted sentence is worked out from the length of the text. It can be a second or two off.
- Only chapter 1 of Alice is included. Its cards come with audio, but listening to the chapter itself needs sign-in.
- The translations, cards and meanings are made by a language model. They can contain mistakes, and a name may be written in more than one way.
- The interface text, privacy policy and terms in languages other than English, and Alice in languages other than Hindi and English, have not been checked by native speakers.
- The lines of a poem are kept in the original, but not in its translation.
- Copy-protected books can't be opened.
- A PDF is cut into chapters at whole pages, 20 at most, by its own list of contents or its chapter headings. Without either, it is cut into parts of about 10 pages. Its pictures, tables and footnotes are left out, and a scan can be misread.
- Sarvam keeps the pages of a PDF that are sent to it, and their text, for up to 45 days.
- Books, saved passages and your words stay on one device. Clearing the browser's data removes them.

## Credits

*Alice's Adventures in Wonderland* is by Lewis Carroll, with illustrations by John Tenniel. Both are in the public domain.
