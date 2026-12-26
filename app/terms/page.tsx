import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage, Part } from "@/components/legal";
import { LIMITS } from "@/lib/config/limits";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  const { chapters, meanings, clips } = LIMITS.perDay;
  return (
    <LegalPage title="Terms" updated="26 December 2026">
      <p className="mt-6">
        Burrow is a free reading app, made as a hackathon project. By using it, you agree to what is on this page. How it
        handles your information is in the <Link href="/privacy">privacy policy</Link>.
      </p>

      <Part title="Your books">
        <ul>
          <li>Only add books that you have the right to use in this way, such as ones out of copyright or ones you wrote.</li>
          <li>The books stay yours. Burrow gets no rights to them.</li>
          <li>Parts of the text are sent to Sarvam AI to be translated, summed up or read aloud.</li>
          <li>Burrow can’t open copy-protected books. Don’t use it to get around such protection.</li>
        </ul>
      </Part>

      <Part title="What Burrow makes">
        <p>
          Translations, cards, meanings and audio are made by AI. They can be wrong or leave things out, so check the
          author’s own words before you rely on them. They aren’t official translations.
        </p>
        <p>
          The book’s copyright still counts for anything made from it. Before you share a card or a translation, make sure
          that you’re allowed to.
        </p>
      </Part>

      <Part title="Fair use">
        <ul>
          <li>
            Each reader can prepare {chapters} new chapters, {meanings} word meanings and {clips} recordings a day. A very
            long chapter counts as more than one. All readers together also share a daily limit. These limits can change.
          </li>
          <li>Don’t try to get around the limits, break into Burrow, or use it through a program that sends requests by itself.</li>
          <li>Don’t use Burrow for anything against the law.</li>
        </ul>
        <p>Anyone who does can lose access.</p>
      </Part>

      <Part title="No promises">
        <p>
          Burrow is offered as it is. It can have mistakes, stop working, change or close at any time. Your books and
          saved passages are only on your device, so keep your own copy of anything you need.
        </p>
        <p>
          As far as the law allows, the maker of Burrow isn’t responsible for losses that come from using it. Nothing here
          takes away rights that the law gives you.
        </p>
      </Part>

      <Part title="Children">
        <p>If you’re under 18, ask a parent or guardian before you sign in.</p>
      </Part>

      <Part title="Changes">
        <p>If these terms change, the new ones will be on this page, with a new date at the top.</p>
      </Part>

      <Part title="Questions">
        <Contact />
      </Part>
    </LegalPage>
  );
}
