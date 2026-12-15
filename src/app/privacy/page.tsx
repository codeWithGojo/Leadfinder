import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";
import { SITE } from "@/config/site";

export const metadata: Metadata = { title: "Privacy Policy", description: "How LocalLead AI collects, uses and protects your data.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="10 December 2026">
      <p>This is a plain-language starter policy. Have it reviewed by a lawyer before launch.</p>
      <section><h2>What we collect</h2><ul><li>Account details: your name, email and password (stored by our authentication provider, never in plain text).</li><li>Your workspace data: saved leads, notes, outreach logs, templates and settings.</li><li>Basic usage data needed to run the service, such as research runs used.</li></ul></section>
      <section><h2>Business data</h2><p>Research uses publicly available business information: listings, maps data, public websites, domain records and public social profiles. We don&apos;t collect private personal data about business owners beyond what they publish for customers.</p></section>
      <section><h2>How we use it</h2><p>To run research, show results, keep your pipeline in sync and bill your plan. We don&apos;t sell your data or share it with advertisers.</p></section>
      <section><h2>Messages</h2><p>LocalLead writes drafts only. It never sends WhatsApp, email or SMS messages on your behalf. When you open a draft in WhatsApp or your mail app, that app&apos;s own privacy terms apply.</p></section>
      <section><h2>Cookies and storage</h2><p>We use essential cookies for sign-in and a demo-session flag, and your browser&apos;s local storage for preferences such as your theme. No advertising trackers.</p></section>
      <section><h2>Your rights</h2><p>You can export your leads at any time and ask us to delete your account and data. Email {SITE.contactEmail ? <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a> : <a href="/contact">the contact page</a>}.</p></section>
    </LegalPage>
  );
}
