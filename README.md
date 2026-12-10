# LocalLead AI — frontend

An AI-powered prospecting and digital-presence intelligence workspace. You describe a prospecting
objective; the research agent discovers businesses, verifies their web presence, audits their
sites and ranks the opportunities. You then review, save, and pitch from one place.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, GSAP + ScrollTrigger,
Motion, Recharts, Lucide and Supabase Auth.

## Run it

```bash
npm install
cp .env.example .env.local   # optional — without it the app runs in demo mode
npm run dev                  # http://localhost:3000
```

`npm run build`, `npm run lint` and `npx tsc --noEmit` all pass.

## Demo vs. live data

By default the app runs in **demo mode**. It uses fictional sample businesses and a time-based
*simulation* of research jobs, and a banner on every app page says so. Nothing pretends real
research happened. Set `NEXT_PUBLIC_LOCALLEAD_DATA_MODE=live` to switch to the backend adapter.
Until the backend contract is agreed, that adapter shows a "Backend not connected" state.
See [docs/INTEGRATION.md](docs/INTEGRATION.md).

## Pages

| Route | What it is |
|---|---|
| `/` | Landing page: 3D parallax hero, prism backdrop, scroll reveals |
| `/login` | Supabase email/password sign-in and sign-up (demo fallback) |
| `/dashboard` | KPIs, discovery trend, opportunity distribution, prospect funnel, recent research, top leads |
| `/research` | AI Research workspace: natural-language objective, settings, live radar, stage stepper, activity feed, pause/resume/stop. Jobs persist and keep running when you leave |
| `/leads` | Business directory: search, URL-synced filters, sorting, pagination, bulk select, CSV export, save, notes |
| `/leads/[id]` | Business intelligence profile: scores, contact, website verification evidence, presence, audit summary, opportunity factors, recommendations, outreach prep, notes |
| `/leads/[id]/audit` | Website audit report: interactive score ring, radar breakdown, measured metrics, findings split into *measured* and *AI-assessed* |
| `/crm` | Saved leads: drag-and-drop kanban and table, lead drawer (status, priority, follow-up, notes, outreach log, remove with confirm) |
| `/pitches` | Pitch generator: WhatsApp, email, intro and proposal drafts. Editable, copyable, and each cites the verified facts it used. Never sends |
| `/settings` | Profile, plan, usage meters, integrations, notifications, billing history, log out |
| `/admin` | Admin overview: audit log, agent health, daily activity |

## Structure

```
src/
  app/                 routes (the (app) group has the authenticated shell + route transitions)
  components/
    ui/                buttons, fields, modal, dropdown, tabs, toast, skeletons, states
    motion/            TiltCard, Spotlight, ParallaxStage, Prism, Reveal, AnimatedNumber, ScoreRing
    layout/ navigation/ dashboard/ research/ leads/ business/ audit/ crm/ pitches/ billing/ admin/
  hooks/               useQuery (fetch + polling), useLeadFilters (URL state), reduced motion
  lib/api/             contract.ts (LocalLeadApi), mock.ts (demo), live.ts (pending backend)
  lib/mock/            fictional sample data generator
  types/               shared domain types (reusable by the Chrome side panel)
  proxy.ts             Supabase route protection (Next 16 "proxy", formerly middleware)
```

## Motion

Effects are restrained on purpose, and all of them respect `prefers-reduced-motion`:

- **GSAP:** scroll-triggered batch reveals, count-up statistics, score-ring draw-in, pointer parallax with `quickTo`, the prism drift, and the research radar sweep.
- **Motion:** 3D tilt cards with specular glare, route transitions, a shared-layout nav indicator and tabs, kanban card layout, toasts, the drawer, and modals.
- **CSS:** cursor spotlight, animated conic gradient borders (`@property`), skeleton shimmer, a button shine sweep, and magnetic buttons.
