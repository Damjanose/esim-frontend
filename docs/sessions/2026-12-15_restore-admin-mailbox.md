---
date: 2026-12-15
tags: [admin, mailbox]
focus: web
status: complete
---

# Session: restore the /xmailx admin mailbox

## Why
The mailbox was removed on 2026-12-13 together with eSIMHub (PR #49), but it is still needed.

## What was done
- Restored `src/app/xmailx/`, `src/app/bff/admin/mail/` and `src/lib/mail-types.ts` from the commit before PR #49 (unchanged).
- Mail entry back in `AdminNav` (People group, after Support).
- eSIMHub admin UI stays removed.
- feedAI f409.

## Checks
`tsc --noEmit` clean, `pnpm test` 233 files / 1929 tests pass.

## Deploy
Backend branch `fix/restore-admin-mailbox` first (re-creates the `MailAccount` table, empty), then this. Re-seed the mailbox allowlist with the backend `seedMailAccounts` script.
