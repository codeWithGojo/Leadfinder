/** Landing page copy. Short, specific, no filler. */
import { Bot, Gauge, Globe, KanbanSquare, MessageSquareText, ShieldCheck } from "lucide-react";

export const HERO = {
  eyebrow: "Prospecting intelligence for agencies & freelancers",
  title: "Find businesses that need you.",
  titleMuted: "With the evidence to prove it.",
  body: "LocalLead's research agent discovers local businesses, verifies their web presence, audits their sites and ranks the strongest opportunities — in one workspace.",
};

export const FEATURES = [
  { icon: Bot, title: "Agentic research", body: "Describe who you want to find. The agent discovers, verifies and ranks businesses while you do other work." },
  { icon: Globe, title: "Evidence, not guesses", body: "“No website” is only claimed after listings, domains and socials are checked. Every label shows its sources." },
  { icon: Gauge, title: "Measured audits", body: "Speed, SEO, security and mobile results are measured. Anything an AI judged is labelled as such." },
  { icon: KanbanSquare, title: "Lightweight CRM", body: "Save prospects, track replies and follow-ups, and keep outreach history next to the research." },
  { icon: MessageSquareText, title: "WhatsApp-first pitches", body: "WhatsApp, email and SMS drafts that cite the facts they use. You send them, never us." },
  { icon: ShieldCheck, title: "Built for teams", body: "Shared pipeline, usage limits and an audit log for every action." },
];

export const STEPS = [
  { n: "01", title: "Describe your target", body: "“Dental clinics in Nairobi with poor mobile sites.” Pick a city, a category and how deep to dig." },
  { n: "02", title: "Agent researches", body: "It finds businesses, checks listings, domains and socials for a website, and audits the sites it finds." },
  { n: "03", title: "Review ranked leads", body: "Leads are ranked by opportunity. Open any score to see each factor, its weight and where the fact came from." },
  { n: "04", title: "Send approved pitch", body: "Edit the WhatsApp, email or SMS draft and send it from your own phone or inbox. Nothing goes out without you." },
];

export const TESTIMONIALS = [
  { quote: "I used to spend Monday mornings on Google Maps. Now I open the ranked list and start messaging.", name: "Amara O.", role: "Freelance web designer, Lagos" },
  { quote: "The evidence trail is the part clients notice. I can show exactly why I think their site is losing calls.", name: "Kwame A.", role: "Agency owner, Accra" },
  { quote: "WhatsApp drafts in the right tone saved my team hours a week, and nothing goes out without review.", name: "Wanjiru K.", role: "Growth lead, Nairobi" },
];

export const FAQ = [
  {
    q: "How do you verify that a business has no website?",
    a: "We never rely on one source. The agent checks the Google Business Profile, searches for matching domains (.com and the local country domain), looks at linked social profiles and directory listings. A business is only marked “No website” when every source agrees, and the profile shows each source and what it found. If sources disagree, it's marked “Needs verification” instead.",
  },
  {
    q: "Where does the data come from?",
    a: "Public business listings and maps data, domain and DNS lookups, public social profiles, and our own measurements of the business's website (speed, SEO, security headers, mobile layout). Each fact in a profile shows its source and when it was checked.",
  },
  {
    q: "Does LocalLead send messages automatically?",
    a: "No. LocalLead only writes drafts. WhatsApp, email and SMS buttons open your own app with the text filled in, and you press send. Nothing is ever sent without your approval.",
  },
  {
    q: "What happens to my data?",
    a: "Your saved leads, notes and templates belong to your account and are never sold or shared. Research uses public business information only. You can export or delete your data at any time. See the Privacy Policy for details.",
  },
  {
    q: "Which regions are supported?",
    a: "Nigeria, Ghana, Kenya, South Africa and Egypt are fully supported, with city suggestions and WhatsApp-first outreach. Research also works in the UK, UAE and US. Coverage depends on how complete public listings are in each city.",
  },
];
