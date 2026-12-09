# 2026-12-09 · Referral program (web)

Branch: `feat/referral-program` (commits bfc76ce..e0244ac, uncommitted docs on top)

## What changed
- Contract and types in `src/lib/referral/` (codes, account, settings, ref_code cookie helpers).
- BFF: `/bff/user/referrals`, public `/bff/referrals/code/[code]` (client IP forwarded), `/bff/admin/referrals/{,settings,[id]/cancel}`. Checkout routes (`payments/intent`, `crypto/intent`, `topups/intent`, `checkout/quote`) take `use_credit`. Web PayPal stays a 403 stub.
- `/r/[code]`: invite landing. Valid code shows the friend discount, code and store buttons. Sets the `ref_code` cookie (30 days) and sends `referral_link_open`. Noindex, and `/r/*` is claimed by the iOS app links.
- Checkout: friend code prefilled from the cookie and labelled "Friend discount". Credit switch defaults on. The intent waits for the quote. One intent per final price. Crypto clears the card intent. The streak line is priced before credit.
- Account and profile: "Invite friends" tab, rendered only when `isReferralProgramEnabled()` (server, React cache) is true.
- Admin: `/xreferraly` (settings with backend limits, table, in-page cancel). `/xinsightsy` gets a Referrals section.
- Terms: "Referral program" section with default numbers. It shows even while the program is off (open question, f395).

## Review fixes this session
- Stale card intent: a new price left the old `paymentId` in state, so `CardStep` could charge an amount different from the total shown (f396). Fixed by clearing the intent on a new key, gating the steps on the quote, and clearing the card intent when crypto starts (f387, f389).
- Streak line double-counted credit (f397). The quote total already has credit taken off, while the streak line is priced before credit. Fixed in `useCheckoutQuote` (f390).

## Rules a future session must keep
- The backend holds credit when a checkout is created and releases the customer's other holds when a new one is created (f388). Never reuse an old intent.
- Admin cancel outcomes are read from HTTP status (404 gone, 409 not cancellable). `proxyAdminJson` drops the backend code (f394).
- Invite tab gating and the `/r` IP forwarding are in f391 and f392.

## Verified
- `pnpm test`: 222 files, 1827 tests pass. `tsc --noEmit` clean.

## Open
- Terms show referral numbers while the program is off. Decide whether the section should follow the flag (f395).
- Not yet clicked through in a browser: `/r` landing with a live code, checkout credit and crypto switch, `/xreferraly` cancel.
