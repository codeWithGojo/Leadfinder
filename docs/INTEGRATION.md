# Backend integration contract (proposed)

The frontend talks to the backend through one interface: `LocalLeadApi` in
`src/lib/api/contract.ts`. Shared types live in `src/types/index.ts`.

**Status:** proposed by the frontend. No backend schema or agent endpoints were
available when this was written, so nothing here is final. Review with the
backend and AI-agent developers before implementing `src/lib/api/live.ts`.

## Modes

| `NEXT_PUBLIC_LOCALLEAD_DATA_MODE` | Adapter | Behaviour |
|---|---|---|
| `demo` (default) | `src/lib/api/mock.ts` | Fictional sample data and a time-based research **simulation**. A banner on every app page says so. |
| `live` | `src/lib/api/live.ts` | Every method throws `ContractPendingError` until implemented, so the UI shows a "Backend not connected" state instead of fake data. |

## Auth

- Supabase Auth via `@supabase/ssr`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- `src/proxy.ts` (Next 16's replacement for middleware) redirects signed-out users from app routes to `/login`.
- Without those variables the app runs open in demo mode.
- Only the anon key belongs in the browser. Service-role keys and agent API keys must stay server-side.

## Methods the UI needs

| Method | Used by | Notes / open questions |
|---|---|---|
| `getDashboardStats` | Dashboard | Is the aggregation done server-side, or in a Postgres view? |
| `listBusinesses(filters)` | Directory, Dashboard, Pitches | Server-side filtering, sorting and pagination. `jobId` limits results to one research run. |
| `getBusiness`, `getFacets`, `setSaved` | Profile, filters | |
| `getAudit`, `requestAudit` | Audit report | Every finding must carry `origin: "measured" \| "ai"`. A category score of `null` means "not measured". |
| `startResearch`, `getResearchJob`, `listResearchJobs`, `pause/resume/cancelResearch` | Research workspace | Jobs run for a long time. The UI polls every 1.5s; Supabase Realtime on a `research_jobs` row can replace polling. Events should be appended by the agent. |
| `listSavedLeads`, `updateLead`, `addLeadNote`, `addOutreach`, `removeLead` | CRM | |
| `generatePitch` | Pitch generator | Must return `basedOn` (the verified facts used). The backend must never send messages. |
| `getAccount`, `getAdminOverview` | Settings, Admin | Admin needs a role check on the server. The UI does not gate it yet. |

## Website status rules (agreed with product)

A business may be classified `no_website` only when several sources agree
(listing, domain search, social profiles, web search). A missing Google Maps
website field is not enough on its own. Inconclusive cases are
`needs_verification` and should include `alternativeDomains`.

## Chrome extension reuse

`src/types`, `src/lib/api/*`, and presentational components under
`src/components/ui`, `components/business/badges.tsx` and `components/motion/score-ring.tsx`
use no Next.js- or browser-extension-specific APIs, so a side-panel build can import them.
