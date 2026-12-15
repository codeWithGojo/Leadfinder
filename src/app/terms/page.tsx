import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";
import { SITE } from "@/config/site";

export const metadata: Metadata = { title: "Terms of Service", description: "The terms for using LocalLead AI.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="10 December 2026">
      <p>A plain-language starter version. Have it reviewed by a lawyer before launch.</p>
      <section><h2>Using LocalLead</h2><p>LocalLead helps you research businesses and draft outreach. You&apos;re responsible for how you contact businesses and for following local marketing, anti-spam and data protection laws where you and they operate.</p></section>
      <section><h2>Outreach</h2><p>You review and send every message yourself. Don&apos;t use LocalLead to send bulk unsolicited messages, harass anyone, or misrepresent who you are.</p></section>
      <section><h2>Accuracy</h2><p>Research and audits are based on public sources and automated checks at a point in time. We show the evidence for each result, but we can&apos;t guarantee every fact is current. Check before you rely on it.</p></section>
      <section><h2>Plans and billing</h2><p>Paid plans renew automatically until cancelled. You can cancel any time; access continues until the end of the billing period.</p></section>
      <section><h2>Your content</h2><p>Your notes, templates and saved leads remain yours. You give us permission to store and process them only to run the service.</p></section>
      <section><h2>Contact</h2><p>Questions about these terms: {SITE.contactEmail ? <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a> : <a href="/contact">the contact page</a>}.</p></section>
    </LegalPage>
  );
}
