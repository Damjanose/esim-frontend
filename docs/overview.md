---
last_updated: 2026-12-09
---

# Project Overview — E-SIM-frontend

## What this is
Next.js 15 (App Router, React 19, TypeScript) site serving `https://esim.uplisoft.com/` — the public marketing/checkout web surface for eSim2you, plus an admin dashboard. Runs on `127.0.0.1:3020` behind host Nginx/Certbot; the root domain is reserved for this app, while `/api` on the same host routes to the separate `E-SIM backend` Express server (see root `docs/ARCHITECTURE.md`).

## Current state
- App Router structure under `src/app/`: public marketing pages (`destinations` browse hub, `esim/[slug]` destination SEO, `travel` + `travel/[slug]`, `use-cases` + `use-cases/[slug]`, `compare` + `compare/[slug]`, `support`, `policy`, `terms`), auth (`signin`), account/purchase (`account`, `account/[orderId]`, `account/topup`, `profile`, `profile/billing`, `profile/deleted`), and `checkout` + `checkout/return` + `checkout/failed`. Legacy `/destinations/:slug` and `/guides/:slug` 301 to the new paths.
- Admin surfaces live under deliberately obfuscated route names, not `/admin*`: `xloginy` (admin sign-in), `xpricing` (price management), `xnotificationy` (broadcast drafts plus an Individual tab for one-off per-user pushes, send history, and force-logout of unlinked or all accounts), `xerrors`, `xversion` (app version/usage report), `xactivityy`, `xpartnersy`, `xsupport` (live support inbox), `xtripplany` (trip-plan provider, write-only API key, rolling generation quota, USD download price; the traveler planner itself is public `/trip-plan` + guarded `/trip-plan/[id]`, see `feedAI/topics/trip-plan.json`) — obfuscation is the access control, don't rename these to anything guessable
- `src/app/bff/*` is a Backend-For-Frontend layer: Next.js route handlers under `bff/auth`, `bff/payments`, `bff/user`, `bff/packages`, `bff/admin`, `bff/country-image` proxy browser requests to the `E-SIM backend` API. REST from the browser never calls Express directly. The **one exception** is Socket.IO from `/xsupport`, which connects to the API origin with the admin dashboard token so unread badges and messages update live.
- Event modals admin at `xeventsy` (`/xeventsy` list, `/xeventsy/new` and `/xeventsy/[id]` editor): in-app promo and giveaway modals with blocks, schedule, audience, translations, rules and a Results tab. All calls go through `src/app/bff/admin/event-modals/**`; the editor holds its draft in React state only. See `docs/sessions/2026-11-18_event-modals-web-admin.md` and `feedAI/topics/admin-dashboard-ui.json` (`xeventsy_event_modals`).
- `src/middleware.ts` handles host/protocol canonicalization (redirects `www.esim.uplisoft.com` and `http://` to the canonical `https://esim.uplisoft.com`, strips trailing slashes) and route guarding (`src/lib/route-guard.ts`) for signed-in-only pages; it resolves the public origin from forwarded headers rather than `request.nextUrl`, since production sits behind an Nginx reverse proxy on loopback
- Session cookies (`ACCESS_COOKIE`, `REFRESH_COOKIE` in `src/lib/session.ts`) are the client-side auth state; BFF routes read/refresh them rather than the page code touching backend tokens directly
- `src/content/` holds static/CMS-style content for destination pages, guides, comparisons, and use-case pages. The public content source now contains 27 destination pages, 11 travel guides, and 2 use-case pages; comparison content is maintained separately in `src/content/compare-pages.ts`.
- `src/services/` holds client-side data-fetching/service logic consumed by pages
- Server-side public catalog lookups reuse a successful mapped result for 60 seconds, coalesce concurrent requests, and serve the last successful catalog as stale data when an expired refresh fails; authenticated/private data remains uncached
- Test runner is Vitest (`pnpm test`); several BFF routes and the admin dashboard have route-level tests (`*.test.ts` beside the route file, e.g. `src/app/bff/auth/auth-routes.test.ts`, `src/app/xloginy/admin-dashboard.test.ts`)
- Design reference: `docs/design/mobile-design-system.md`

## Key architectural decisions
- BFF pattern: all **REST** backend calls are proxied through `src/app/bff/*` Next.js route handlers, never called from client components directly — keeps backend base URL/credentials server-side. Socket.IO from `/xsupport` is the only browser→Express channel (admin JWT in the handshake).
- Admin routes are obfuscated by unguessable path name (`x*`) rather than kept under a conventional `/admin` prefix, as a layer of access control in addition to auth
- Canonical host enforcement and trailing-slash normalization happen in `middleware.ts` before any route guard runs, so redirects always land on the canonical URL
- Public destination SEO canonicals are `/esim/[slug]` (not `/destinations/[slug]`). `/destinations` remains the interactive catalog. Sitemap is a generated index of static/esim/travel/compare segments.
- This repo currently has no `docs/architecture/` or `docs/decisions/` folder (see this repo's `CLAUDE.md`) — significant structural decisions live in session docs until one is warranted

## Active work
- Branch `chore/remove-esimhub-and-mailbox` (2026-12-13, uncommitted) removes the eSIMHub admin UI (`/xsuppliery`, `/xhubpricy`, supplier column/filters, `/bff/admin/providers`) and the `/xmailx` mailbox with `/bff/admin/mail/*`. Ships together with the backend branch of the same name.
- Branch `feat/event-modals-admin` holds the web admin for event modals (plan: `docs/superpowers/plans/2026-11-18-event-modals-web-plan.md`), uncommitted at the time of writing. The matching backend work is E-SIM backend PR #36.
- Open before release: a manual pass of the editor against a local backend (set `BACKEND_API_URL`, see f360), and a real resolve and winner-notify run.

## Flight search
`/flights` (public, in sitemap) is a form + results over `/bff/flights/{countries,airports,search}` (`proxyFlights()` in `src/lib/flightsBff.ts`). Results are cached partner fares; "View deal" links are `rel="sponsored"` and nothing is purchased here. `backendFetch({ clientIp })` forwards the visitor IP so the backend's per-IP rate limit works. See f276.

## User analytics (first-party)

- Tracker in `src/lib/analytics-events/`, mounted by `src/app/AnalyticsTracker.tsx`. Events go to `POST /bff/events` (`src/app/bff/events/route.ts`), which checks analytics consent, the admin cookie and bots before forwarding to the backend `/analytics/events`.
- Hidden admin dashboard `/xinsightsy` (`src/app/xinsightsy/`): 17 sections (Waves 2-3 added trend, promotions, customers, seasons, acquisition, opportunities and marketing tools, which save ad spend and chart notes through `/bff/admin/insights/ad-spend` and `chart-notes`). The original 10 sections, each reading `/bff/admin/insights/[report]` through `useInsightsReport`. Shared pieces live in `ui/`. Pure logic is in `src/lib/insights/` (query, format, csv, funnel, destinations, linkBuilder).
- Sales page `/xloginy` marks estimated profit.

## Referral program
- Public invite landing `/r/[code]` (noindex; `/r/*` is an iOS/Android app link). A valid visit sets the 30-day `ref_code` cookie, which checkout reads as a "Friend discount" code. The code check forwards the visitor IP to the backend.
- Checkout: credit switch on by default (`use_credit`), one payment intent per final price, crypto clears the card intent. Rules are in `feedAI/topics/referral.json` (facts f386-f397).
- "Invite friends" account tab only when `isReferralProgramEnabled()` is true. Admin at `/xreferraly`, referrals section on `/xinsightsy`. The Terms text shows while the program is off (open question f395).
- Session log: `docs/sessions/2026-12-09_referral-program-web.md`.

## Known gaps
- No `docs/overview.md` existed for this repo until 2026-09-02 — it was omitted from the root `CLAUDE.md`'s repo list and had no session docs for 21 commits before 2026-08-19 (see `docs/sessions/INDEX.md` and `feedAI/MAINTAIN.md` history). Keep this file current the same way the other two repos' overviews are kept current.
