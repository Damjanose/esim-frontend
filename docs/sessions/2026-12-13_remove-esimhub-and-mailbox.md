---
date: 2026-12-13
tags: [admin, cleanup]
focus: web
status: complete
---

# Session: remove eSIMHub and the admin mailbox

## What existed before
eSIMHub admin UI from PRs #46 and #48 (`/xsuppliery`, `/xhubpricy`, Supplier column and filter on `/xpricing` and `/xloginy`, `/bff/admin/providers`) and the `/xmailx` admin mailbox (PR #29).

## What was done
- `git revert -n -m 1` of merges #48 and #46 (#47, the Google site verification in between, is untouched). The 2026-12-09 session files stay as history.
- Deleted `src/app/xmailx/`, `src/app/bff/admin/mail/` and `src/lib/mail-types.ts`; removed the Mail entry from `AdminNav`.
- feedAI f401-f402.

## How it was done
`tsc --noEmit` clean, `pnpm test` 218 files / 1763 tests passed. No `next build` run.

## Outcome
Ship together with the backend branch `chore/remove-esimhub-and-mailbox`; the web pages would 404 against the old backend anyway.
