"use client";
import { useState } from "react";
import { Send } from "lucide-react";
import { Input, Label, Textarea } from "@/components/ui/field";
import { SITE } from "@/config/site";

/** No backend form service: composes an email in the visitor's own mail app. */
export function ContactForm() {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const configured = Boolean(SITE.contactEmail);
  const href = `mailto:${SITE.contactEmail ?? ""}?subject=${encodeURIComponent(`LocalLead enquiry from ${name || "website"}`)}&body=${encodeURIComponent(message)}`;
  return (
    <form className="surface space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); if (configured) window.location.href = href; }}>
      {!configured && (
        <p role="status" className="rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-fg">
          A contact inbox hasn&apos;t been set up for this site yet, so messages can&apos;t be sent from here. Your text stays in the form.
        </p>
      )}
      <div><Label htmlFor="c-name">Your name</Label><Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
      <div><Label htmlFor="c-msg">Message</Label><Textarea id="c-msg" value={message} onChange={(e) => setMessage(e.target.value)} className="min-h-[140px]" required /></div>
      <button type="submit" disabled={!configured || !message.trim()} className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50">
        <Send className="h-4 w-4" aria-hidden /> Open in my email app
      </button>
      <p id="c-help" className="text-xs text-subtle">This opens your email app with the message filled in. Nothing is sent until you press send there.</p>
    </form>
  );
}
