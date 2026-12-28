# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Mobile-first PWA with standalone display. Screens are checked at 390px wide.

## Stack

Next.js 16 (App Router), strict TypeScript, Tailwind CSS, deployed on Vercel. Serwist for the service worker, `idb` for IndexedDB, `jszip` for EPUB files, `pdfjs-dist` for PDFs, `zod` for validation, Vitest for parsing and alignment tests. `sarvamai` is called only from server route handlers. Better Auth handles Google sign-in without a database, and Upstash Redis only counts usage. No other database, sign-in method or state library.

## Users

Burrow serves a deliberate mix of three readers, with no single one ranked first:

- **Regional-language adults** who read comfortably in Hindi, Tamil or another Indian language but not in English, and want books that aren't available in their language.
- **Students** who know some English and read the original alongside their own language.
- **Lapsed readers** who are used to swiping feeds on a phone and rarely finish books.

Their shared job: get into a book written in a language they can't read, or can't read comfortably, using their own language.

Hackathon judges are a secondary audience. They need to try the Alice demo without an account.

## Product Purpose

A reader uploads a book and picks their language. Burrow turns each chapter into a vertical feed of scene cards, and each card opens the chapter at its passage, with translation and original together.

Success means a reader goes from a card into the real passage and keeps reading. Swiping cards alone is not success.

Burrow is an entry in the Sarvam Year-End Hackathon, "Read More Books" track, due 29 December 2026.

## Positioning

The cards lead people into the book; they don't replace it. Every card links to the real passage, and translations, cards and highlights all refer to the same source sentence IDs, so a reader can always get from their language back to the author's own words.

## Operating Context

- **Guide:** three steps on one sheet: swipe the cards, open the passage, tap a word. It opens by itself once, in the library, after the language question and only for someone who hasn't read here yet. The "?" at the top of the library opens it again.
- **Library:** go on with the book read last, open another, upload an EPUB or a PDF, or choose a language. Alice is there as a demo, and comes first only for a reader with no books.
- **Free books:** a small shelf of twelve books that are out of copyright, at least one in each language, for a reader without a file of their own. Those in the reader's language come first. One tap copies the book to the device and opens it. From then on it is like any other book: the original is free to read, and new cards need sign-in and count towards the limits. The titles in every language are written in `lib/shelf.ts`, so showing the shelf never calls Sarvam.
- **Where you left off:** a reader who comes back to their last book after 12 hours or more sees the three cards before their place, above "Continue reading". Nothing is made for it and nothing after their place is told. If those cards aren't on the device in their language, only the button is shown.
- **Feed:** swipe through one scene per card, with a picture, a short headline and two simple lines. Read the passage or listen. A card can be shared as a picture, which is drawn on the reader's device. A short message and a link to Burrow go with it. Where the browser can't share pictures, the picture is downloaded and the message is copied.
- **Names:** the title, author and chapter names of a reader's own book are translated once for each language, and kept. The title and author are translated in the library, and the chapter names when the book is opened. Until then, or if that fails, they stay as the book has them. The name of a part is shown once, above its chapters.
- **Passage:** switch between the reader's language, both, and the original. A card opens only its own text, with the next passage after it. A link at the end opens the whole chapter as one page. Both remember the sentence the reader got to. Tap a word for its meaning, here or on a card. The text size, a dark page and the language can be changed there, and in the library, on the cards and in the chapter list too. The chapter can be read aloud from any sentence, within the daily limit on audio clips.
- **The end of a chapter:** the first time a reader gets there, letters of their language fall down the screen. The page says how many sentences they read, how many words they looked up and on how many days they have read, and offers a picture to share. Swiping through the cards doesn't count, and neither does a link that leads straight to the end. Opening every passage does.
- **Progress:** a line under the header of a whole chapter shows how far the reader is. The list of chapters marks the finished ones. Days are only counted, and there are no streaks to lose.
- **My words:** every word that is looked up, with its meaning and sentence. The meanings can be hidden for review.
- **Removing:** a word or a saved passage goes at once, and can be brought back for a few seconds. Removing a book asks first, in a box in the middle of the screen, because what was made for it goes too. So does signing out.
- **Selection:** select text in either language, then listen, save or copy.
- Chapters are processed one at a time, when opened. Cards appear as each batch arrives.
- While something loads, its shape stands in for it, but only if it takes longer than a moment. When the reader changes the language or the view, the old text stays until the new one is ready, and fades into it.
- The app shell, the Alice demo and previously opened books work offline. Anything that needs the network is disabled offline, with the reason given.
- When a chapter can't be prepared, because the reader isn't signed in, has reached the limit or something failed, the note says why and links to the chapter in the book's own language.

## Capabilities and Constraints

- **Languages:** Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and English. The interface is in all of them. A first visit asks which one to use.
- **Input:** EPUB and PDF, scanned or not. A PDF is cut into chapters of at most 20 whole pages on the device, and Document AI reads a chapter's pages when it is first opened. Pictures, tables and footnotes in a PDF are left out.
- **Privacy:** books are parsed in the browser and stored in IndexedDB. Only the text being processed, or the pages of a PDF, is sent to the server. Sarvam keeps those pages for up to 45 days, and the privacy policy says so. The server saves usage counts only, never names, emails or book text.
- **Sign-in:** none for opening the app or using the Alice demo. Google sign-in is required for anything that calls Sarvam live, and is requested at that moment with a one-line reason.
- **Limits per user per day:** 6 chapters, 100 word meanings, 40 audio clips, 60 pages of PDFs, 300 names of books and chapters. A site-wide cap of ₹150 a day also applies. Requests that fail don't count, up to 20 a day. Limits reset at midnight IST; anything already generated stays readable.
- **Card truth:** cards say only what their source sentences say. Sarvam Prism checks each new card against them before it is shown. A headline in quotation marks must translate a real line.
- **Pictures:** the book's own illustrations only; no generated images. A scene without one gets a typographic card.
- **Failures:** show the real error, never placeholder results.
- **Selection:** highlights only the text the reader selected. The matching text in the other language, shown in `docs/design.png`, was dropped because it could not be made accurate enough in every language. If time runs short, saved items go first, then a second book.

## Brand Commitments

- **Name:** Burrow, in Latin script in every interface language.
- **Tagline:** "Fall into any book, in your language." In Hindi: "किसी भी किताब में खो जाइए, अपनी भाषा में।" Translate it with the rest of the interface.
- The name comes from the rabbit hole in *Alice*. It is not a theme: no rabbit mascot, puns or burrow jokes in the interface. The specified app icon, with rabbit ears, is the one exception.
- **Translation voice:** natural, like a good storyteller, keeping the author's tone. Avoid stiff or over-formal wording.
- **Interface voice:** plain. No marketing headlines or emoji.
- **Binding design reference:** `docs/design.png` is the approved design; follow it closely. The Design section of `docs/claude-code-prompt.md` holds the matching visual specification.

## Evidence on Hand

- `books/alice.epub`: *Alice's Adventures in Wonderland* by Lewis Carroll, illustrated by John Tenniel. The brief describes it as an illustrated, public-domain edition. Credit both in the README.
- `public/books/shelf`: twelve books from Project Gutenberg and Wikisource. README.md lists the authors, their dates and the sources.
- `docs/design.png`: approved feed, passage and selection screens. The library screen has no mockup.
- `docs/claude-code-prompt.md`: the full build brief.
- The app is built, and chapter 1 of Alice ships in all 11 languages with audio and word meanings. Only the Hindi and English have been checked by a reader of the language.
- There are no user research findings, testimonials, usage figures or press; do not invent any.

## Product Principles

1. **Lead into the book.** Judge every feature by whether it helps a reader reach the real passage and keep reading.
2. **Stay faithful to the source.** Every card, translation and highlight must trace back to real sentences.
3. **Let people read before asking anything of them.** Sign-in and limits appear only when a live action needs them.
4. **Keep what the reader has.** Generate once and reuse it; limits, lost connections and errors never take away finished work.
5. **Be plain about failure.** Say what happened, why, and what the reader can do next.

## Accessibility & Inclusion

Target WCAG 2.2 AA. Also required by the brief:

- 44px touch targets and visible focus.
- Everything works from a keyboard, including word meanings.
- Correct `lang` on every piece of text, including mixed-language passages.
- Respect for reduced motion.
- Enough line height for Indic scripts, whose marks sit above and below the line.
