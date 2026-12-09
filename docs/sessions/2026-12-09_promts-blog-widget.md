# 2026-12-09 — Blog moved from Soro to the Promts widget

**Focus:** web · **Branch:** feat/promts-blog-widget

## What changed
- `src/app/blog/SoroBlog.tsx` removed; `src/app/blog/PromtsBlog.tsx` added with the vendor snippet
  (`<div id="promts-blog">` + `widget/blog.js`, `data-site="esim2you"`, `async`), injected the same way
  Soro was: on mount, so client-side navigation back to /blog still renders posts.
- `/blog` page uses `<PromtsBlog />`; `/blog` lastmod bumped to 2026-12-09 (`src/lib/content-dates.ts`).
- Comments mentioning Soro updated (`next.config.mjs`, `seo-routes.test.ts`).
- New test `src/app/blog/promts-blog.test.ts`.

## Verification
`tsc --noEmit` clean; vitest 225 files / 1852 tests pass. Not yet checked in a browser
(the widget's posts render only client-side).

## Facts
f398 (supersedes part of f370).
