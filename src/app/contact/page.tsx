import type { Metadata } from "next";
import { Mail, MessageCircle } from "lucide-react";
import { LegalPage } from "@/components/landing/legal-page";
import { SITE } from "@/config/site";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Contact", description: "Get in touch with the LocalLead AI team.", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <LegalPage title="Contact us">
      <p>Questions about plans, agency seats or regions we cover? We usually reply within one working day.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {SITE.contactEmail && (<a href={`mailto:${SITE.contactEmail}`} className="surface flex items-center gap-3 p-4 !no-underline"><Mail className="h-5 w-5 text-brand" aria-hidden /><span><span className="block text-sm font-medium text-fg">Email</span><span className="text-sm text-muted">{SITE.contactEmail}</span></span></a>)}
        <div className="surface flex items-center gap-3 p-4"><MessageCircle className="h-5 w-5 text-brand" aria-hidden /><span><span className="block text-sm font-medium text-fg">WhatsApp</span><span className="text-sm text-muted">Number coming soon</span></span></div>
      </div>
      <ContactForm />
    </LegalPage>
  );
}
