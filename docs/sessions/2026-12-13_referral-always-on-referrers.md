---
date: 2026-12-13
tags: [admin]
focus: web
status: complete
---

# Session: referral program always on + referrers table

## What was done
- `/xreferraly`: the on/off checkbox and store-release warning are replaced by an "Always on" pill; saving sends only the numeric settings.
- New Referrers table (friends, earned, pending, available, used, expired, last referral) above the referrals list; clicking a referrer filters the list (chip to clear), together with the status filter and pagination.
- BFF: `/bff/admin/referrals/referrers` and `referrer` forwarded by `/bff/admin/referrals`. Query building in `src/app/xreferraly/referrals-query.ts`. feedAI f403-f404.

## Outcome
`pnpm test` 219 files / 1769 tests pass; checked in the browser against a seeded local backend. Ship with the backend branch of the same name.
