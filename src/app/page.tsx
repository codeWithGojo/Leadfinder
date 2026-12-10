import Link from "next/link";
import { ArrowRight, Bot, Gauge, Globe, KanbanSquare, MessageSquareText, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Prism } from "@/components/motion/prism";
import { ParallaxStage } from "@/components/motion/parallax";
import { Reveal } from "@/components/motion/reveal";
import { HeroPreview } from "@/components/dashboard/hero-preview";
import { Spotlight } from "@/components/motion/spotlight";

const FEATURES = [
  { icon: Bot, title: "Agentic research", body: "Describe who you want to find. The agent discovers, verifies and ranks businesses while you work on something else." },
  { icon: Globe, title: "Evidence, not guesses", body: "“No website” is only claimed after listings, domains and socials are checked — every classification shows its sources." },
  { icon: Gauge, title: "Measured audits", body: "Performance, SEO, security and mobile results are measured. AI opinions are labelled as such." },
  { icon: KanbanSquare, title: "Lightweight CRM", body: "Save prospects, track status and follow-ups, and keep outreach history next to the research." },
  { icon: MessageSquareText, title: "Grounded pitches", body: "Pitches cite the verified facts they use. Nothing is ever sent without your approval." },
  { icon: ShieldCheck, title: "Built for teams", body: "Audit log, usage limits and role-ready admin views from day one." },
];

export default function Landing() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/login" className="rounded-xl px-4 py-2 text-sm text-muted transition-colors hover:text-fg">Sign in</Link>
          <Link href="/dashboard" className="rounded-xl bg-lime px-4 py-2 text-sm font-medium text-lime-ink transition-transform active:scale-95">Open app</Link>
        </nav>
      </header>

      <main id="main">
        <ParallaxStage className="relative mx-auto max-w-6xl px-6 pb-24 pt-10 sm:pt-16">
          <div className="dot-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" data-depth="0.15" />
          <Prism className="-inset-x-40" />
          <div className="relative mx-auto max-w-3xl text-center" data-depth="0.25">
            <p className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3 py-1 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Prospecting intelligence for agencies & freelancers
            </p>
            <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
              Find businesses that need you.
              <span className="block text-muted">With the evidence to prove it.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-muted">
              LocalLead&apos;s research agent discovers local businesses, verifies their web presence, audits their sites and ranks the strongest opportunities — in one workspace.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link href="/research" className="group inline-flex h-12 items-center gap-2 rounded-[14px] bg-lime px-5 text-[15px] font-medium text-lime-ink shadow-[0_10px_30px_-12px_rgb(198_243_107/0.7)] transition-transform active:scale-95">
                Start a research run <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/dashboard" className="inline-flex h-12 items-center rounded-[14px] border border-line-strong px-5 text-[15px] text-fg transition-colors hover:bg-white/[0.04]">
                View demo dashboard
              </Link>
            </div>
          </div>
          <HeroPreview />
        </ParallaxStage>

        <Reveal className="mx-auto grid max-w-6xl gap-4 px-6 pb-28 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Spotlight key={f.title} data-reveal className="surface p-6">
              <f.icon className="h-5 w-5 text-lime" />
              <h3 className="mt-4 text-[15px] font-medium">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.body}</p>
            </Spotlight>
          ))}
        </Reveal>
      </main>
    </div>
  );
}
