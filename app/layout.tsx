import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ChooseLanguage } from "@/components/choose-language";
import { OfflineSetup } from "@/components/offline-setup";
import { ALICE_CHAPTERS } from "@/lib/alice";
import { CATCH_INSTALL, HOLD_PAGE, SITE } from "@/lib/config/site";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: SITE.name, template: `%s · ${SITE.name}` },
  description: SITE.tagline.en,
  applicationName: SITE.name,
  appleWebApp: { capable: true, title: SITE.name },
  // Shared links need full addresses. Without this, Vercel's own address is used.
  metadataBase: process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL) : undefined,
  // The picture is app/opengraph-image.jpg.
  openGraph: { type: "website", siteName: SITE.name, title: SITE.name, description: SITE.tagline.en },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script below marks this element before React gets to it.
    <html lang="hi" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${HOLD_PAGE};${CATCH_INSTALL}` }} />
      </head>
      <body>
        {children}
        <ChooseLanguage picture={ALICE_CHAPTERS.c1!.pictures["c1-i2"]!} />
        <OfflineSetup aliceCards={ALICE_CHAPTERS.c1!.languages.hi!.cards.map((card) => card.id)} />
      </body>
    </html>
  );
}
