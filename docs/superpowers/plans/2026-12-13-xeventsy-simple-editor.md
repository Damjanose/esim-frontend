# /xeventsy simple editor: implementation plan

Design: `docs/design/xeventsy-editor-redesign.html` (approved by the user 2026-12-13, including the Image only type).
Branch: `feat/xeventsy-simple-editor`, stacked on `feat/event-modal-delete` (not merged yet).
No backend or app change. The forms read and write the existing `blocks`, `frequency`, `audience` and dates.

## Facts the plan relies on (checked in code)
- The app shows an image-only promo as a bare image (`isImageOnlyPromo`, velocity-eSim `src/eventModal/hostLogic.ts`). Closing it calls `closeForNow`, which records nothing, so **image-only must not offer `until_dismissed`**.
- The preview comes from `POST /bff/admin/event-modals/preview-draft` (`editor/PreviewPanel.tsx`, `editor/preview.ts`). Reuse it and `PhonePreview.tsx`.
- Upload: `adminUpload` in `api.ts` returns `{ id, url }`. Image block props are `imageId` or `url`, plus `alt`.
- Vote props: `questionType` is `exact_score` (`homeLabel`, `awayLabel`) or `choice` (`options`), plus `points`.
- The current template for a giveaway is in `templates.ts` (`matchGiveaway()`): reuse its blocks and phases.

## Tasks (tests first; vitest; `pnpm exec tsc --noEmit` after each)
1. **regular** `src/app/xeventsy/forms/kind.ts`: `detectKind(blocks)` returns `image | promo | match | custom`. `image` means exactly one image block visible in `live`. `custom` covers anything the forms can't represent. Test it with every template and with mixed blocks.
2. **regular** `forms/imageForm.ts`: `readImageForm(blocks)` returns `{ imageId, url, alt }`; `applyImageForm(blocks, form)`. Test the round trip.
3. **regular** `forms/promoForm.ts`: `{ image, title, text, code?, button? }` maps to the image, heading, text, copy_code and button blocks. Apply keeps unknown blocks and their order. Test the round trip, toggling the code and button off, and that unrelated blocks survive.
4. **regular** `forms/matchForm.ts`: `{ home, away, questionType, headline, prize, points, cover? }` maps onto the `matchGiveaway()` structure. Kickoff is `votingClosesAt`. Test the round trip against the template.
5. **regular** `forms/checklist.ts`: `publishChecklist(draft, kind)` returns `[{ label, ok, section }]`, built on `validateDraft`. Plus a one-line summary of who sees it and when.
6. **regular** UI kit: `editor/Section.tsx` (numbered accordion, complete state, header hint), `editor/Segmented.tsx` (with a help line), `editor/ImageDrop.tsx` (drag and drop through `adminUpload`, shape and size check), `editor/WhoHowOften.tsx` (platform segmented control, language checkboxes from `LOCALES`, frequency modes per kind, Advanced holding priority and max views).
7. **regular** `editor/ImageEditor.tsx`, `PromoEditor.tsx`, `MatchEditor.tsx`: compose the sections and patch the draft through the form modules.
8. **regular** `EditorShell.tsx`: sticky header (name input, status chip, saved/unsaved, ⋯ menu with Duplicate / Archive / Delete in `<dialog>`s, Save draft, Publish). Publish opens the checklist dialog. Route by `detectKind`; `custom` falls back to the current BlocksTab with a note. The Results link stays.
9. **regular** `PreviewPanel.tsx`: phase tabs (Before vote, After vote, Waiting, Won, Lost) for match, none for image/promo; larger phone.
10. **regular** List `page.tsx`: one New event button, a type picker dialog with 3 cards (`?template=image|promo|match`; add `image` to `templates.ts`), card rows with a thumbnail, status filters, and a ⋯ menu. Keep the delete modal. Update `admin-event-modals.test.ts`.
11. **simple** feedAI fact plus a session doc; ask before committing.

Check in a browser against the local backend (`localhost:3000/xeventsy`), then run a reviewer pass.
