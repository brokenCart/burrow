import type { Metadata } from "next";
import { Contact, LegalPage, Part } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy policy" };

// What this page says has to stay true of the code: lib/auth.ts, lib/usage.ts, lib/db.ts and app/api.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="26 December 2026">
      <p className="mt-6">
        Your books and everything made from them stay on your own device. Burrow has no user database, no ads and no
        tracking. To make cards, translations and audio, it sends the text being prepared to Sarvam AI.
      </p>

      <Part title="What stays on your device">
        <ul>
          <li>Your books, their pictures, and the translations, cards, meanings and recordings made for them</li>
          <li>Your saved passages, the words you looked up, and your place in each book</li>
          <li>Your settings, such as language, text size and page color</li>
        </ul>
        <p>None of this is stored on a server, so Burrow can’t get it back for you if it is deleted.</p>
      </Part>

      <Part title="What is sent to Sarvam AI">
        <p>
          <a href="https://www.sarvam.ai">Sarvam AI</a> does the translating, writing and speaking. When you open, listen
          to or look up something that isn’t ready yet, Burrow’s server passes on only what that needs:
        </p>
        <ul>
          <li>For cards and translations: the sentences being prepared and a few around them, with the book and chapter titles</li>
          <li>For the names in your library: the title, the author and the chapter names</li>
          <li>For a meaning: the word, its sentence, the translation of that sentence and the book’s title</li>
          <li>For audio: the text to be read aloud. A card’s recording is also sent back once, to find when each word is spoken</li>
        </ul>
        <p>
          Burrow doesn’t tell Sarvam who you are, and doesn’t keep the text on its server. What Sarvam does with it is in{" "}
          <a href="https://www.sarvam.ai/privacy-policy">Sarvam’s privacy policy</a>. Please don’t add a book or document
          that holds private information.
        </p>
      </Part>

      <Part title="When you sign in with Google">
        <p>
          You only need to sign in to prepare your own books. Google tells Burrow your account number, your email address
          and whether it is verified, your name and your picture. Burrow doesn’t keep the name or the picture.
        </p>
        <ul>
          <li>
            The account number and email address are kept in an encrypted cookie on your device. It ends when you sign out,
            and at the latest 7 days after your last visit.
          </li>
          <li>The email address is used to show which account you’re using and to check who has no daily limits. Burrow never writes to it.</li>
          <li>
            The account number is used to count what you make each day, because every reader has a daily limit. The counts
            are kept with Upstash. They hold a scrambled code for each chapter, but no titles or text, and each day’s
            counts are deleted 2 days after the last one is added.
          </li>
        </ul>
        <p>Burrow can’t see anything else in your Google account.</p>
      </Part>

      <Part title="Cookies">
        <p>
          Burrow only uses the cookies that signing in needs. If you never sign in, it sets none.
        </p>
      </Part>

      <Part title="Other companies involved">
        <ul>
          <li>
            Vercel runs the website. Like any web host, it sees your IP address and which pages are asked for. If something
            fails, a short error message is logged there, without your name or email address.{" "}
            <a href="https://vercel.com/legal/privacy-policy">Vercel’s policy</a>
          </li>
          <li>
            Upstash keeps the daily counts. <a href="https://upstash.com/privacy">Upstash’s policy</a>
          </li>
          <li>
            Google signs you in. <a href="https://policies.google.com/privacy">Google’s policy</a>
          </li>
        </ul>
        <p>They may handle this information outside India. Burrow doesn’t sell or give your information to anyone else.</p>
      </Part>

      <Part title="Sharing a card">
        <p>The picture is drawn on your device. It only goes where you send it.</p>
      </Part>

      <Part title="How to delete your information">
        <ul>
          <li>To delete a book and everything made for it, press the cross beside it in your library.</li>
          <li>To delete everything on your device, clear this site’s data in your browser’s settings.</li>
          <li>To end the sign-in, press Sign out at the end of the library.</li>
          <li>
            To take back Burrow’s access to your Google account, open{" "}
            <a href="https://myaccount.google.com/connections">your Google connections</a>.
          </li>
        </ul>
        <p>The daily counts then delete themselves, as described above.</p>
      </Part>

      <Part title="Children">
        <p>If you’re under 18, ask a parent or guardian before you sign in. The Alice demo needs no account.</p>
      </Part>

      <Part title="Changes">
        <p>If this policy changes, the new one will be on this page, with a new date at the top.</p>
      </Part>

      <Part title="Questions">
        <Contact />
      </Part>
    </LegalPage>
  );
}
