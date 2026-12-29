# Burrow

**Fall into any book, in your language.**

**Try it: [burrow-five.vercel.app](https://burrow-five.vercel.app)**. The Alice demo needs no account.

**Watch the demo: [2-minute video](https://github.com/brokenCart/burrow/blob/main/docs/demo.mp4)**

Burrow turns the chapters of a book into cards you can swipe through, written in the Indian language you read best. When a card pulls you in, open the passage behind it, with the author's own words next to the translation. From there you can go on to the next passage, or read the whole chapter on one page.

Made for the Sarvam Year-End Hackathon, in the "Read More Books" track.

![The library, a card, and the passage behind it](docs/screens.webp)

## What it does

- **Reads your own books.** Add an EPUB or a PDF without copy protection, even a scanned one. The file stays on your device, and only the part being prepared is sent: text from an EPUB, pages from a PDF.
- **Has a small shelf of free books.** Twelve that are out of copyright, at least one in each of the 11 languages, from *The Tale of Peter Rabbit* to Premchand's stories. One tap adds a book, and its original text can be read without signing in.
- **Works in 11 languages:** Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and English, for both the book and the interface.
- **Shows the original beside the translation.** Select text in either one to listen to it, save it or copy it.
- **Explains words.** Tap one, on a card or in either language of a passage, for its meaning in that sentence. With a keyboard, use the arrow keys and Enter. Every word you look up is kept in a list with its sentence, and you can hide the meanings to test yourself.
- **Reads aloud.** On a card each word is highlighted as it is spoken. A whole chapter can be listened to from any sentence, at five speeds, with the buttons on the lock screen.
- **Reminds you where you left off.** After half a day away, the library shows the last three cards before your place. They are the ones already made, so it costs nothing and works offline.
- **Suits your eyes.** Change the text size or switch to a dark page, from any screen where you pick or read a book.
- **Works offline.** Install it with the button on the home page, or from the browser menu. Alice in the languages you have picked, and everything already prepared from your own books, opens without a connection.

The first chapter of *Alice's Adventures in Wonderland* comes ready in all 11 languages, with audio and word meanings and no sign-in.

## Where Sarvam is used

| What | Model | Code |
| --- | --- | --- |
| Translating the book | `sarvam-105b-conversations` | `lib/sarvam/translate.ts` |
| Writing the cards | `sarvam-105b-conversations` | `lib/sarvam/cards.ts` |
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

## Install and run it

### 1. Start the app

You need [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org) 24.15 or newer. Check your version with `node -v`.

```sh
git clone https://github.com/brokenCart/burrow.git
cd burrow
npm install
npm run dev
```

Open http://localhost:3000. Without any keys you can already use the first chapter of Alice, and read the free books in their original language: open a chapter and press **Read the whole chapter**.

### 2. Add your keys

You need these to translate books, make cards, look up words and listen to your own books. Copy the example file:

```sh
cp .env.example .env.local
```

Then fill in `.env.local`:

| Name | Where to get it |
| --- | --- |
| `SARVAM_API_KEY` | Make a key in the [Sarvam dashboard](https://dashboard.sarvam.ai) |
| `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` | Create a Redis database in the [Upstash console](https://console.upstash.com) and copy its REST URL and token |
| `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` | Create a client in the [Google console](https://console.cloud.google.com/auth/clients), as in step 3 |
| `BETTER_AUTH_URL` | `http://localhost:3000` |
| `BETTER_AUTH_SECRET` | Any long random text. This prints one: `node -e "console.log(crypto.randomBytes(33).toString('base64'))"` |
| `UNLIMITED_EMAILS` | Optional. Google accounts without daily limits, separated by commas. What they use isn't counted |

Never commit `.env.local`. Git already ignores it.

### 3. Set up Google sign-in

1. In the [Google console](https://console.cloud.google.com/auth/clients), create a client of the type **Web application**.
2. Under its redirect addresses, add `http://localhost:3000/api/auth/callback/google`.
3. Copy the client ID and secret into `.env.local`.
4. If Google still lists the app as in testing, add your own account as a test user.

Stop the app with Ctrl+C, run `npm run dev` again and sign in. Now you can open a chapter of any book in your language.

### Try it offline

Offline reading only works in a production build:

```sh
npm run build
npm start
```

### Run the checks

| Check | Command |
| --- | --- |
| Tests | `npm test` |
| Types and lint | `npm run typecheck` and `npm run lint` |
| Limits, against the real database | `npm run test:limits` |

GitHub runs the tests, types, lint and a build on every push.

### Put it online

1. Import the repository into [Vercel](https://vercel.com/new).
2. Add every name from `.env.example`, with `BETTER_AUTH_URL` set to the live address. `UNLIMITED_EMAILS` is optional.
3. In the Google console, add `<live address>/api/auth/callback/google` to the redirect addresses.

## Known limits

- Each reader gets 6 new chapters, 100 word meanings and 40 recordings a day, 60 pages of PDFs, and up to 300 translated names of books and chapters. A chapter of more than about 20,000 characters counts as two or more. All readers together share ₹150 of Sarvam use a day. Both start again at midnight in India. A request that fails doesn't count against the reader, up to 20 a day.
- Listening to a whole chapter takes one recording for about every 600 characters, so a long chapter can take more than one day's 20. Those already made are kept, and it goes on from there the next day.
- While a chapter is read aloud, the highlighted sentence is worked out from the length of the text. It can be a second or two off.
- Only chapter 1 of Alice is included. Its cards come with audio, but listening to the chapter itself needs sign-in.
- The translations, cards and meanings are made by a language model. They can contain mistakes, and a name may be written in more than one way.
- The interface text, privacy policy and terms in languages other than English, and Alice in languages other than Hindi and English, have not been checked by native speakers.
- Most books on the shelf are a choice of whole stories or chapters, not everything in the printed book. Volunteers typed them in, and some mistakes from the scans remain. Their spelling is that of their time. The titles and authors' names in other languages have not been checked by native speakers.
- The lines of a poem are kept in the original, but not in its translation.
- Copy-protected books can't be opened.
- A PDF is cut into chapters at whole pages, 20 at most, by its own list of contents or its chapter headings. Without either, it is cut into parts of about 10 pages. Its pictures, tables and footnotes are left out, and a scan can be misread.
- Sarvam keeps the pages of a PDF that are sent to it, and their text, for up to 45 days.
- Books, saved passages and your words stay on one device. Clearing the browser's data removes them.

## Credits

*Alice's Adventures in Wonderland* is by Lewis Carroll, with illustrations by John Tenniel. Both are in the public domain.

The books on the shelf are out of copyright in India and the United States: their authors died in 1947 or before, and they were written before 1931. The two in English come from [Project Gutenberg](https://www.gutenberg.org). The others were typed in by the volunteers of [Wikisource](https://wikisource.org), whose work is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and so are the versions here. Each was cut into whole stories, and page numbers, running heads, footnotes and the sites' own notes were taken out.

The covers of सप्तसरोज (1938 printing), ಕೋಟಿ ಚೆನ್ನಯ (1924), स्फुट गोष्टी (1928), ଗଳ୍ପସ୍ୱଳ୍ପ and ਖੁਲ੍ਹੇ ਲੇਖ (1935 printing) are the title pages of the scans that Wikisource used, cropped. Wikimedia Commons lists those scans as in the public domain. The artist and date of the portrait on ଗଳ୍ପସ୍ୱଳ୍ପ are not known.

| Book | Author | From |
| --- | --- | --- |
| *The Tale of Peter Rabbit* (1902), with the author's pictures | Beatrix Potter, 1866–1943 | [Gutenberg 14838](https://www.gutenberg.org/ebooks/14838) |
| *The Jungle Book* (1894), illustrated | Rudyard Kipling, 1865–1936 | [Gutenberg 35997](https://www.gutenberg.org/ebooks/35997) |
| টুনটুনির বই (1910), with the author's pictures | Upendrakishore Ray Chowdhury, 1863–1915 | [Bengali Wikisource](https://bn.wikisource.org/wiki/টুনটুনির_বই) |
| सप्तसरोज (1917), three of its seven stories | Premchand, 1880–1936 | [Hindi Wikisource](https://hi.wikisource.org/wiki/सप्तसरोज) |
| దిద్దుబాటు (1910) and two more stories | Gurajada Apparao, 1862–1915 | [Telugu Wikisource](https://te.wikisource.org/wiki/గురుజాడలు/కథానికలు) |
| பாரதியார் கதைகள், twelve of the stories | Subramania Bharati, 1882–1921 | [Tamil Wikisource](https://ta.wikisource.org/wiki/பாரதியார்_கதைகள்) |
| દાદાજીની વાતો (1927), five of the tales | Jhaverchand Meghani, 1896–1947 | [Gujarati Wikisource](https://gu.wikisource.org/wiki/દાદાજીની_વાતો) |
| ഐതിഹ്യമാല (from 1909), five of the legends | Kottarathil Sankunni, 1855–1937 | [Malayalam Wikisource](https://ml.wikisource.org/wiki/ഐതിഹ്യമാല) |
| ಕೋಟಿ ಚೆನ್ನಯ (1924), without its preface | Panje Mangesh Rao, 1874–1937 | [Kannada Wikisource](https://kn.wikisource.org/wiki/ಕೋಟಿ_ಚೆನ್ನಯ) |
| स्फुट गोष्टी, part 3 (1928), five of its pieces | Hari Narayan Apte, 1864–1919 | [Marathi Wikisource](https://mr.wikisource.org/wiki/स्फुट_गोष्टी_भाग_तिसरा) |
| ଗଳ୍ପସ୍ୱଳ୍ପ, six of the stories | Fakir Mohan Senapati, 1843–1918 | [Odia Wikisource](https://or.wikisource.org/wiki/ଗଳ୍ପସ୍ଵଳ୍ପ) |
| ਖੁਲ੍ਹੇ ਲੇਖ (1929), four of the essays | Puran Singh, 1881–1931 | [Punjabi Wikisource](https://pa.wikisource.org/wiki/ਖੁਲ੍ਹੇ_ਲੇਖ) |
