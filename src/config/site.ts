/** Site-wide identity, links and SEO defaults. Edit here, not in components. */
export const SITE = {
  name: "LocalLead AI",
  tagline: "Find local businesses that need a better web presence",
  description:
    "LocalLead finds local businesses, verifies their web presence with evidence, audits their sites and ranks the best opportunities, then drafts pitches you approve and send.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://leadfinder-5uvu.netlify.app",
  /** Set NEXT_PUBLIC_CONTACT_EMAIL to a real inbox. Until then the site says contact isn't set up instead of linking to a dead address. */
  contactEmail: (process.env.NEXT_PUBLIC_CONTACT_EMAIL || null) as string | null,
  /** Only real profiles belong here; generic homepages would be dead links. */
  social: [{ label: "GitHub", href: "https://github.com/codeWithGojo/Leadfinder" }] as { label: string; href: string }[],
};

export const NAV_LINKS = [
  { label: "Product", href: "/#product" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", href: "/#pricing" },
  { label: "FAQ", href: "/#faq" },
];

export const FOOTER_LINKS = {
  Product: [
    { label: "Live demo", href: "/demo" },
    { label: "How it works", href: "/#how-it-works" },
    { label: "Pricing", href: "/#pricing" },
    { label: "FAQ", href: "/#faq" },
  ],
  Company: [
    { label: "Contact", href: "/contact" },
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
  ],
};
