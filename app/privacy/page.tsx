import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { uiText } from "@/lib/ui-text";

export const metadata: Metadata = { title: uiText("hi").t.privacy };

export default function PrivacyPage() {
  return <LegalPage page="privacy" />;
}
