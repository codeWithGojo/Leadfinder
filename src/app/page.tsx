import Link from "next/link";
import { ArrowRight, Play, Quote } from "lucide-react";
import { Prism } from "@/components/motion/prism";
import { ParallaxStage } from "@/components/motion/parallax";
import { Reveal } from "@/components/motion/reveal";
import { HeroPreview } from "@/components/dashboard/hero-preview";
import { Spotlight } from "@/components/motion/spotlight";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { ProductPreview } from "@/components/landing/product-preview";
import { Pricing } from "@/components/landing/pricing";
import { Faq } from "@/components/landing/faq";
import { SampleTag } from "@/components/ui/sample-tag";
import { FEATURES, HERO, STEPS, TESTIMONIALS } from "@/config/landing";
import { SITE } from "@/config/site";
import { TIERS } from "@/config/pricing";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE.name,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: SITE.description,
  url: SITE.url,
  offers: TIERS.map((t) => ({ "@type": "Offer", name: t.name, price: t.monthly, priceCurrency: "USD" })),
};

function SectionHead({ eyebrow, title, body, id }: { eyebrow: string; title: string; body?: string; id: string }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-brand">{eyebrow}</p>
      <h2 id={id} className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{title}</h2>
      {body && <p className="mt-4 text-pretty text-[15px] leading-relaxed text-muted">{body}</p>}
    </div>
  );
}

export default function Landing() {
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader />

      <main id="main">
        <ParallaxStage className="relative mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
          <div className="dot-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" data-depth="0.15" aria-hidden />
          <Prism className="-inset-x-40" />
          <div className="relative mx-auto max-w-3xl text-center" data-depth="0.25">
            <p className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-fg/[0.03] px-3 py-1 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> {HERO.eyebrow}
            </p>
            <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
              {HERO.title}
              <span className="block text-muted">{HERO.titleMuted}</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-muted">{HERO.body}</p>
            <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link href="/research" prefetch={false} className="group inline-flex h-12 items-center justify-center gap-2 rounded-[14px] bg-accent px-5 text-[15px] font-medium text-accent-fg [box-shadow:var(--shadow-accent)] transition-[transform,background-color] duration-150 hover:bg-accent-hover active:scale-95">
                Start a research run <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link href="/demo" prefetch={false} className="inline-flex h-12 items-center justify-center rounded-[14px] border border-line-strong px-5 text-[15px] text-fg transition-colors duration-150 hover:bg-fg/[0.04]">
                View demo dashboard
              </Link>
            </div>
            <p className="mt-4 text-xs text-subtle">The demo uses sample data. No sign-up needed.</p>
          </div>
          <HeroPreview />
        </ParallaxStage>

        <section aria-label="Features" className="defer-render mx-auto max-w-6xl px-4 pb-28 sm:px-6">
          <Reveal className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <Spotlight key={f.title} data-reveal className="surface p-6">
                <f.icon className="h-5 w-5 text-brand" aria-hidden />
                <h3 className="mt-4 text-[15px] font-medium">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.body}</p>
              </Spotlight>
            ))}
          </Reveal>
        </section>

        <section id="product" aria-labelledby="product-h" className="defer-render scroll-mt-20 mx-auto max-w-5xl px-4 pb-28 sm:px-6">
          <SectionHead id="product-h" eyebrow="Product" title="From a sentence to a ranked list" body="Watch a run go from objective to scored leads. Click a step to pause on it." />
          <ProductPreview />
        </section>

        <section id="how-it-works" aria-labelledby="how-h" className="defer-render scroll-mt-20 mx-auto max-w-6xl px-4 pb-28 sm:px-6">
          <SectionHead id="how-h" eyebrow="How it works" title="Four steps, one workspace" />
          <Reveal className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} data-reveal className="surface p-6">
                <p className="tabular font-mono text-sm text-brand">{s.n}</p>
                <h3 className="mt-4 text-[15px] font-medium">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.body}</p>
              </div>
            ))}
          </Reveal>
        </section>

        <section id="proof" aria-labelledby="proof-h" className="defer-render scroll-mt-20 mx-auto max-w-6xl px-4 pb-28 sm:px-6">
          <SectionHead id="proof-h" eyebrow="See it work" title="A two-minute walkthrough" />
          <Reveal>
            <div data-reveal className="surface relative mx-auto grid aspect-video max-w-4xl place-items-center overflow-hidden">
              <div className="dot-grid absolute inset-0 opacity-60" aria-hidden />
              <div className="relative flex flex-col items-center gap-3 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-accent text-accent-fg [box-shadow:var(--shadow-accent)]"><Play className="ml-1 h-6 w-6" aria-hidden /></span>
                <p className="text-sm font-medium">Demo video coming soon</p>
                <p className="max-w-xs text-xs text-muted">Placeholder. Until then, the live demo shows the full workflow with sample data.</p>
                <Link href="/demo" prefetch={false} className="mt-1 text-sm font-medium text-brand underline-offset-4 hover:underline">Open the live demo</Link>
              </div>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {TESTIMONIALS.map((t) => (
                <figure key={t.name} data-reveal className="surface flex flex-col p-6">
                  <div className="flex items-center justify-between">
                    <Quote className="h-5 w-5 text-brand" aria-hidden />
                    <SampleTag label="Sample" />
                  </div>
                  <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed">“{t.quote}”</blockquote>
                  <figcaption className="mt-5 text-sm"><span className="font-medium">{t.name}</span><span className="block text-xs text-subtle">{t.role}</span></figcaption>
                </figure>
              ))}
            </div>
            <p className="mt-4 text-center text-xs text-subtle">Sample testimonials for layout only. Not real customers.</p>
          </Reveal>
        </section>

        <section id="pricing" aria-labelledby="pricing-h" className="defer-render scroll-mt-20 mx-auto max-w-6xl px-4 pb-28 sm:px-6">
          <SectionHead id="pricing-h" eyebrow="Pricing" title="Start free. Upgrade when it pays for itself." />
          <Reveal><Pricing /></Reveal>
        </section>

        <section id="faq" aria-labelledby="faq-h" className="defer-render scroll-mt-20 mx-auto max-w-3xl px-4 pb-28 sm:px-6">
          <SectionHead id="faq-h" eyebrow="FAQ" title="Questions people ask first" />
          <Reveal><Faq /></Reveal>
        </section>

        <section aria-labelledby="cta-h" className="defer-render mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="gradient-border surface relative overflow-hidden px-6 py-14 text-center sm:px-12">
            <div className="dot-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" aria-hidden />
            <h2 id="cta-h" className="relative text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Your next client is already on the map.</h2>
            <p className="relative mx-auto mt-4 max-w-lg text-[15px] text-muted">Run your first search in under a minute. Free plan, no card.</p>
            <div className="relative mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link href="/login" className="inline-flex h-12 items-center justify-center gap-2 rounded-[14px] bg-accent px-6 text-[15px] font-medium text-accent-fg [box-shadow:var(--shadow-accent)] transition-[transform,background-color] duration-150 hover:bg-accent-hover active:scale-95">
                Start free <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/demo" prefetch={false} className="inline-flex h-12 items-center justify-center rounded-[14px] border border-line-strong px-6 text-[15px] transition-colors duration-150 hover:bg-fg/[0.04]">
                Try the demo
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
