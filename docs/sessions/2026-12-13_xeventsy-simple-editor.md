# 2026-12-13: /xeventsy simple editor

**Focus:** web (admin). **Branch:** feat/xeventsy-simple-editor (on top of feat/event-modal-delete).

## What changed
- The list page has one "New event" picker (Image only / Promo / Match giveaway), status filters, card rows with thumbnails, a ⋯ menu, and Archive/Delete confirm dialogs.
- The editor is one page per type with numbered sections, a sticky header (inline name, Save draft, Publish checklist dialog, ⋯ menu) and a larger live preview (match has Before vote / After vote / Waiting / Won / Lost tabs).
- forms/*.ts map form fields to and from the existing blocks; unsupported block structures open in the old block editor.
- Design mockup: docs/design/xeventsy-editor-redesign.html. Plan: docs/superpowers/plans/2026-12-13-xeventsy-simple-editor.md.

## Verified
- vitest (256 in src/app/xeventsy, full suite green), tsc clean.
- Browser against the local backend: created and published an Image only event; it showed in the Android app (tap outside to close, mobile PR #69).
- Reviewer pass: fixed match misclassification of custom votes, missing end-date check, upload stale-closure, kind drift after first save, Live/Ended filter states.

## Open
- Promo and Match full publish flows were only checked in the preview, not published end to end.
