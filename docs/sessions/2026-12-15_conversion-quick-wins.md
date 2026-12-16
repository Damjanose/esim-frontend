---
date: 2026-12-15
tags: [checkout, analytics, referral]
focus: web
status: complete
---

# Session: conversion quick wins

## Why
The growth review asked for three quick wins: an Ahrefs funnel, answers to doubts at checkout, and the referral program promoted right after purchase. Design: `docs/superpowers/specs/2026-12-15-conversion-quick-wins-design.md`.

## What was done
- Ahrefs custom events `checkout_started` and `purchase_completed` (f410).
- "Before you pay" box on checkout: phone support, plan start, refunds (f411).
- Invite card on the thank-you page, with shared copy/share helpers (f412).
- Bug fix: `planIsoCountryCode` now reads `countries`, so checkout, `/pkg` and destination lists finally load plan details (f413).
- Privacy policy mentions the two anonymous Ahrefs events.

## Checks
- `tsc --noEmit` is clean and `pnpm test` passes (237 files, 1950 tests).
- Ran local API + web. Checkout HTML shows the box with "Starts when you first connect in Japan", and `/pkg/moshi-moshi-7days-1gb` now lists Softbank, KDDI and Rakuten 5G.
- The thank-you invite and the live Ahrefs calls were not seen in a browser (Chrome extension not connected).

## Follow-ups
- Owner: register `checkout_started` and `purchase_completed` in Ahrefs > Tracked events > Custom event, then build the funnel.
- Referral invite in the order confirmation email (backend).
