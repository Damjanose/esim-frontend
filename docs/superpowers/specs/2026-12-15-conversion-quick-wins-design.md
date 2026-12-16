# Conversion quick wins: design

Date: 2026-12-15. Web only. Branch `feat/conversion-quick-wins`.

Three small changes so we can see where shoppers drop off and convert more of them.

## 1. Ahrefs custom events

- `src/lib/ahrefs-events.ts`: `sendAhrefsEvent(name, props)` calls `window.AhrefsAnalytics.sendEvent(name, { props })`.
  - The Ahrefs script loads `async`, so an event fired before it is ready retries every 250 ms for up to 10 s, then is dropped.
  - It is a no-op on the server and on admin `/x*` paths.
- Two events, nothing else:
  - `checkout_started`, once per checkout page mount (`CheckoutPriceSection`, next to GA `begin_checkout`). Signed-out visitors count too.
  - `purchase_completed`, on the order page after payment (`PurchaseConversion`, `?new=1`). Deduped per transaction with `claimOnce`, so a refresh doesn't send it twice.
- Props are only `package` (package id) and, for purchases, `value` (EUR, string). They carry no email, order id or payment id.
- No consent gate. Ahrefs is cookieless and already runs without consent. The privacy policy line is extended to mention these anonymous events.
- Manual step for the owner: in Ahrefs Web Analytics → Tracked events, add both names as Custom event. Then build the funnel: package page → `checkout_started` → `purchase_completed`.

## 2. "Before you pay" on checkout

- `src/content/checkout-reassurance.ts`: `checkoutReassurance({ activation, country })` returns three questions:
  1. **Will my phone work?** The same answer and compatibility link as the `/esim` pages, without the country name.
  2. **When does my plan start?** Uses the plan's own activation policy (`activationNote`) when known:
     - first-usage: install now on Wi-Fi; the days start at the first connection.
     - installation: the days start when you install, so install shortly before you travel.
     - unknown: a neutral answer pointing to the plan details or support.
  3. **Can I get a refund?** The exact refund wording of the `/esim` pages, shared as one constant so the two never drift from the terms.
- `CheckoutReassurance.tsx` sits at the end of the left column of checkout, below the payment or sign-in block, so it never pushes Pay down. It uses native `<details>` items: keyboard-accessible, no JavaScript, nothing moves until the shopper opens one.

## 3. Invite friends on the thank-you page

- `PostPurchaseInvite.tsx` appears on `/account/<order>?new=1` only, below the install section, so installing stays first.
- It loads `/bff/user/referrals` and shows the code, the friend discount, the buyer's cashback and Copy / Share buttons.
- It renders nothing while loading, on error, when the program is off, or when the buyer is not yet eligible. That way it never shows an error on a thank-you page.
- Copy and share logic moves from `ReferralSection` into `src/lib/referral/share.ts`, used by both. It keeps tracking the existing `referral_share` event.
- The referral invite in the confirmation email is left for a later backend change.

## Tests (vitest)

- The Ahrefs sender: sends with props, retries until the script appears, gives up after the timeout, skips admin paths.
- The reassurance content: three activation variants, and the refund text identical to the `/esim` pages.
- The share helpers: copy/share outcomes and events.
- Wiring (source checks): the event placements, the box on checkout, and the invite only inside the `?new=1` block.
