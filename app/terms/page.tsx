import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { uiText } from "@/lib/ui-text";

export const metadata: Metadata = { title: uiText("hi").t.terms };

export default function TermsPage() {
  return <LegalPage page="terms" />;
}
