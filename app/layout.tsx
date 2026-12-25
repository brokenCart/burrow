import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { OfflineSetup } from "@/components/offline-setup";
import { ALICE_CHAPTERS } from "@/lib/alice";
import { SITE } from "@/lib/config/site";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: SITE.name, template: `%s · ${SITE.name}` },
  description: SITE.tagline.en,
  applicationName: SITE.name,
  appleWebApp: { capable: true, title: SITE.name },
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="hi" className={fontVariables}>
      <body>
        {children}
        <OfflineSetup aliceCards={ALICE_CHAPTERS.c1!.languages.hi!.cards.map((card) => card.id)} />
      </body>
    </html>
  );
}
