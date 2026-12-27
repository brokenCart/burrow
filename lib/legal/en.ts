import { LIMITS } from "../config/limits";

export type Part = {
  title: string;
  /** Each is a paragraph, or a list. [Words](name) are a link to that name in LINKS. */
  body: (string | string[])[];
};
export type LegalPageText = { updated: string; intro: string; parts: Part[] };
export type LegalText = {
  /** Says which version counts. Not needed in English, which is the one that does. */
  translated?: string;
  privacy: LegalPageText;
  terms: LegalPageText;
};

const { chapters, meanings, clips } = LIMITS.perDay;

const questions: Part = {
  title: "Questions",
  body: ["Write in [Burrow’s issues on GitHub](issues). Anyone can read them, so leave out anything private."],
};

// What the policy says has to stay true of the code: lib/auth.ts, lib/usage.ts, lib/db.ts and app/api.
// A change here has to be made in every other language too.
export const en: LegalText = {
  privacy: {
    updated: "Last changed on 27 December 2026",
    intro:
      "Your books and everything made from them stay on your own device. Burrow has no user database, no ads and no tracking. To make cards, translations and audio, it sends the text being prepared to Sarvam AI.",
    parts: [
      {
        title: "What stays on your device",
        body: [
          [
            "Your books, their pictures, and the translations, cards, meanings and recordings made for them",
            "Your saved passages, the words you looked up, and your place in each book",
            "The chapters you have finished, and how many days you have read",
            "Your settings, such as language, text size and page color",
          ],
          "None of this is stored on a server, so Burrow can’t get it back for you if it is deleted.",
        ],
      },
      {
        title: "What is sent to Sarvam AI",
        body: [
          "[Sarvam AI](sarvam) does the translating, writing and speaking. When you open, listen to or look up something that isn’t ready yet, Burrow’s server passes on only what that needs:",
          [
            "For cards and translations: the sentences being prepared and a few around them, with the book and chapter titles",
            "For the names in your library: the title, the author and the chapter names",
            "For a PDF: the pages of the chapter you open, so that their text can be read. Sarvam keeps these pages and their text for 45 days",
            "For a meaning: the word, its sentence, the translation of that sentence and the book’s title",
            "For audio: the text to be read aloud. A card’s recording is also sent back once, to find when each word is spoken",
          ],
          "Burrow doesn’t tell Sarvam who you are, and doesn’t keep the text on its server. What Sarvam does with it is in [Sarvam’s privacy policy](sarvamPolicy). Please don’t add a book or document that holds private information.",
        ],
      },
      {
        title: "When you sign in with Google",
        body: [
          "You only need to sign in to prepare your own books. Google tells Burrow your account number, your email address and whether it is verified, your name and your picture. Burrow doesn’t keep the name or the picture.",
          [
            "The account number and email address are kept in an encrypted cookie on your device. It ends when you sign out, and at the latest 7 days after your last visit.",
            "The email address is used to show which account you’re using and to check who has no daily limits. Burrow never writes to it.",
            "The account number is used to count what you make each day, because every reader has a daily limit. The counts are kept with Upstash. They hold a scrambled code for each chapter, but no titles or text, and each day’s counts are deleted 2 days after the last one is added.",
          ],
          "Burrow can’t see anything else in your Google account.",
        ],
      },
      {
        title: "Cookies",
        body: ["Burrow only uses the cookies that signing in needs. If you never sign in, it sets none."],
      },
      {
        title: "Other companies involved",
        body: [
          [
            "Vercel runs the website. Like any web host, it sees your IP address and which pages are asked for. If something fails, a short error message is logged there, without your name or email address. [Vercel’s policy](vercelPolicy)",
            "Upstash keeps the daily counts. [Upstash’s policy](upstashPolicy)",
            "Google signs you in. [Google’s policy](googlePolicy)",
          ],
          "They may handle this information outside India. Burrow doesn’t sell or give your information to anyone else.",
        ],
      },
      {
        title: "Sharing a card",
        body: ["The picture is drawn on your device. It only goes where you send it."],
      },
      {
        title: "How to delete your information",
        body: [
          [
            "To delete a book and everything made for it, press the cross beside it in your library.",
            "To delete everything on your device, clear this site’s data in your browser’s settings.",
            "To end the sign-in, press Sign out at the end of the library.",
            "To take back Burrow’s access to your Google account, open [your Google connections](googleConnections).",
          ],
          "The daily counts then delete themselves, as described above.",
        ],
      },
      {
        title: "Children",
        body: ["If you’re under 18, ask a parent or guardian before you sign in. The Alice demo needs no account."],
      },
      {
        title: "Changes",
        body: ["If this policy changes, the new one will be on this page, with a new date at the top."],
      },
      questions,
    ],
  },
  terms: {
    updated: "Last changed on 26 December 2026",
    intro:
      "Burrow is a free reading app, made as a hackathon project. By using it, you agree to what is on this page. How it handles your information is in the [privacy policy](privacy).",
    parts: [
      {
        title: "Your books",
        body: [
          [
            "Only add books that you have the right to use in this way, such as ones out of copyright or ones you wrote.",
            "The books stay yours. Burrow gets no rights to them.",
            "Parts of the text are sent to Sarvam AI to be translated, summed up or read aloud.",
            "Burrow can’t open copy-protected books. Don’t use it to get around such protection.",
          ],
        ],
      },
      {
        title: "What Burrow makes",
        body: [
          "Translations, cards, meanings and audio are made by AI. They can be wrong or leave things out, so check the author’s own words before you rely on them. They aren’t official translations.",
          "The book’s copyright still counts for anything made from it. Before you share a card or a translation, make sure that you’re allowed to.",
        ],
      },
      {
        title: "Fair use",
        body: [
          [
            `Each reader can prepare ${chapters} new chapters, ${meanings} word meanings and ${clips} recordings a day. A very long chapter counts as more than one. All readers together also share a daily limit. These limits can change.`,
            "Don’t try to get around the limits, break into Burrow, or use it through a program that sends requests by itself.",
            "Don’t use Burrow for anything against the law.",
          ],
          "Anyone who does can lose access.",
        ],
      },
      {
        title: "No promises",
        body: [
          "Burrow is offered as it is. It can have mistakes, stop working, change or close at any time. Your books and saved passages are only on your device, so keep your own copy of anything you need.",
          "As far as the law allows, the maker of Burrow isn’t responsible for losses that come from using it. Nothing here takes away rights that the law gives you.",
        ],
      },
      {
        title: "Children",
        body: ["If you’re under 18, ask a parent or guardian before you sign in."],
      },
      {
        title: "Changes",
        body: ["If these terms change, the new ones will be on this page, with a new date at the top."],
      },
      questions,
    ],
  },
};
