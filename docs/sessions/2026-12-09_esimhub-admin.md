# 2026-12-09 · eSIMHub supplier admin page

Branch: `feat/esimhub-provider`

## What changed
- New admin page `/xsuppliery`, registered in the admin nav (Money group) and the private SEO routes, with a noindex layout. It covers the eSIMHub on/off switch (confirm dialog), the country allowlist, the retail markup % and the balance limits, plus a read-only panel: balance, a test-key badge, catalog counts, skip reasons, last sync and error, and today's orders and cost.
- BFF `src/app/bff/admin/providers/route.ts` (GET, PUT) uses `proxyAdminJson` and targets the backend's `/admin/providers`.
- Pure logic and tests live in `src/app/xsuppliery/providerSettings.ts`: country normalization, number validation, the settings diff, the stale-save check and error parsing.
- `/xpricing` gets a feature-detected Supplier column and filter; the purchase details in `/xloginy` show the supplier.

## Review fixes
- Dialog accessibility: labelled, focus moved and trapped, Escape closes it, focus is restored afterwards.
- Stale-save refusal through `updatedAt`.
- Both buttons are disabled while a request runs, and responses are matched by request sequence.
- Defensive parsing of non-JSON errors.
- The markup ceiling is checked on the client.

## Open
- Not checked in a browser yet.
- The purchases list has no `?provider=` filter control. The backend supports it.
