import type { PitchService, PitchTemplate } from "@/types";

/**
 * Default outreach templates, one per service. Users can edit and save their own
 * versions in the Pitch generator; "Reset" restores these.
 *
 * Placeholders: {{greeting}} {{business}} {{city}} {{category}} {{finding}}
 * {{rating_line}} {{your_name}} {{sign_off}}. {{finding}} is always a verified
 * fact from research or the audit — never invented.
 */
const t = (service: PitchService, label: string, subject: string, whatsapp: string, email: string, sms: string): PitchTemplate => ({
  service, label, subject, whatsapp, email, sms, custom: false, updatedAt: null,
});

export const DEFAULT_PITCH_TEMPLATES: PitchTemplate[] = [
  t(
    "new_website",
    "New website",
    "A website for {{business}}",
    "{{greeting}}\n\n{{finding}}{{rating_line}}\n\nPeople in {{city}} look up a {{category}} on their phone before they call. A simple site with your hours, location and a WhatsApp button helps them choose you.\n\nCan I send you a free mock-up? No obligation.\n\n{{your_name}}",
    "{{greeting}}\n\n{{finding}}{{rating_line}}\n\nWhen someone in {{city}} searches for a {{category}}, a website is often what decides who they call. I build fast, mobile-first sites for local businesses: hours, location, photos, and a one-tap call or WhatsApp button.\n\nI'd be glad to put together a free mock-up for {{business}} so you can see it before deciding anything.\n\n{{sign_off}}\n{{your_name}}",
    "Hi, {{your_name}} here. {{finding}} I build simple sites for {{category}} businesses in {{city}}. Free mock-up if you're interested. Reply STOP to opt out.",
  ),
  t(
    "redesign",
    "Website redesign",
    "Quick findings on {{business}}'s website",
    "{{greeting}}\n\n{{finding}}\n\nThat usually means visitors leave before they call. I can fix the biggest issues first and show you the before/after.\n\nOpen to a 10-minute call this week?\n\n{{your_name}}",
    "{{greeting}}\n\nI took a look at {{business}}'s website. {{finding}}\n\nThose issues tend to cost enquiries, especially on mobile. I'd start with the top fixes, then refresh the design so it matches the quality of your service.\n\nI can share the full checklist, or walk you through it on a short call.\n\n{{sign_off}}\n{{your_name}}",
    "Hi, {{your_name}} here. I checked {{business}}'s website: {{finding}} Happy to share the fix list. Reply STOP to opt out.",
  ),
  t(
    "seo",
    "Local SEO",
    "Getting {{business}} found in {{city}}",
    "{{greeting}}\n\n{{finding}}\n\nSmall SEO fixes can move a {{category}} up in local search in {{city}}. Want me to send the three changes I'd make first?\n\n{{your_name}}",
    "{{greeting}}\n\nI searched for {{category}} businesses in {{city}} and looked at how {{business}} shows up. {{finding}}\n\nA few targeted changes (page titles, local schema, Google profile alignment) usually lift visibility within weeks. I can send the three I'd start with.\n\n{{sign_off}}\n{{your_name}}",
    "Hi, {{your_name}} here. {{finding}} I can send 3 quick SEO fixes for {{business}}. Reply STOP to opt out.",
  ),
  t(
    "booking",
    "Booking system",
    "Online bookings for {{business}}",
    "{{greeting}}\n\n{{finding}}\n\nCustomers could book a slot at {{business}} straight from Google or WhatsApp, with reminders so fewer people miss appointments.\n\nShall I show you a quick demo?\n\n{{your_name}}",
    "{{greeting}}\n\n{{finding}}\n\nI set up simple online booking for {{category}} businesses: customers pick a time from Google, your site or WhatsApp, and get automatic reminders. Fewer calls to manage, fewer no-shows.\n\nHappy to show you a 5-minute demo set up for {{business}}.\n\n{{sign_off}}\n{{your_name}}",
    "Hi, {{your_name}} here. I set up online booking + reminders for {{category}} businesses in {{city}}. Quick demo for {{business}}? Reply STOP to opt out.",
  ),
  t(
    "ecommerce",
    "Online store",
    "Selling online for {{business}}",
    "{{greeting}}\n\n{{finding}}\n\nAn online shop with mobile money and card payments would let customers order from {{business}} any time.\n\nWant to see what it could look like?\n\n{{your_name}}",
    "{{greeting}}\n\n{{finding}}\n\nI build online stores for local businesses with mobile money, card payments and delivery or pickup options. It's a way for {{business}} to take orders around the clock without extra staff.\n\nI can mock up a storefront with a few of your products so you can judge for yourself.\n\n{{sign_off}}\n{{your_name}}",
    "Hi, {{your_name}} here. I build online stores with mobile money for {{city}} businesses. Free storefront mock-up for {{business}}? Reply STOP to opt out.",
  ),
  t(
    "gbp",
    "Google Business Profile fix",
    "{{business}}'s Google listing",
    "{{greeting}}\n\n{{finding}}{{rating_line}}\n\nA complete Google profile (hours, photos, services, website link) gets more calls from Maps. I can tidy it up for you.\n\nInterested?\n\n{{your_name}}",
    "{{greeting}}\n\nI looked at {{business}}'s Google Business Profile. {{finding}}{{rating_line}}\n\nA complete, accurate profile is often the first thing people see in {{city}}. I can fix the details, add photos and services, and set up review replies.\n\nWould a quick before/after be useful?\n\n{{sign_off}}\n{{your_name}}",
    "Hi, {{your_name}} here. I can tidy up {{business}}'s Google listing so more people call from Maps. Interested? Reply STOP to opt out.",
  ),
];

export const PITCH_SERVICES = DEFAULT_PITCH_TEMPLATES.map((x) => ({ id: x.service, label: x.label }));

export const PLACEHOLDERS = ["greeting", "business", "city", "category", "finding", "rating_line", "your_name", "sign_off"] as const;
