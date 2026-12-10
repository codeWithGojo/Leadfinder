"use client";
import { useState } from "react";
import { Send } from "lucide-react";
import { Input, Label, Textarea } from "@/components/ui/field";
import { SITE } from "@/config/site";

/** No backend form service: composes an email in the visitor's own mail app. */
export function ContactForm() {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const href = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent(`LocalLead enquiry from ${name || "website"}`)}&body=${encodeURIComponent(message)}`;
  return (
    <form className="surface space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); window.location.href = href; }}>
      <div><Label htmlFor="c-name">Your name</Label><Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
      <div><Label htmlFor="c-msg">Message</Label><Textarea id="c-msg" value={message} onChange={(e) => setMessage(e.target.value)} className="min-h-[140px]" required /></div>
      <button type="submit" disabled={!message.trim()} className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50">
        <Send className="h-4 w-4" aria-hidden /> Open in my email app
      </button>
      <p className="text-xs text-subtle">This opens your email app with the message filled in. Nothing is sent until you press send there.</p>
    </form>
  );
}
