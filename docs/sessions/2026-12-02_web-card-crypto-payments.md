# 2026-12-02 · Web card + crypto payments

Branch: `feat/web-card-crypto-payments`

## What changed
- Reversed the 2026-11-08 "app-only purchases" switch (f346). Buy links, SEO Offer urls and `/checkout/failed` go to `/checkout?package=…` again; `/checkout` renders the wizard; `/pkg/[id]` adds "Buy on the web"; the account order page shows `TopUpPanel`; paid trip-plan unlocks are proxied again. `src/lib/web-purchases.ts` deleted.
- Web payment methods are **Card (Pokpay)** and **Crypto (USDT Tron/BSC)** only (`availableWebMethods`). PayPal intent BFF returns 403 on the web; `PaypalStep.tsx` deleted.
- CryptoStep reworked to match mobile: network cards, min amount (`cryptoMinUsdt`), Step 1 send + Binance guide, Step 2 paste TX ID, review/underpaid polling with auto-deny time, denied/expired states.
- Card validation: brand detection, Luhn, per-brand lengths/CVV, "expired" error.

## Review fixes this session
- Restored the tests the disable commit rewrote (reverse-applied only its test hunks so later edits survived); updated externalPayments, cardValidation and analytics call-site tests; added tests for `availableWebMethods`, `normalizePaymentMethods`, `isTxHash`, card brands, Luhn and expiry.
- Removed a "USDT" chip shown under "Accepted cards" in the card form (crypto isn't a card).

## Verified
- `npx tsc --noEmit` clean; `vitest run` 215 files / all tests pass.
- Backend contract checked: `/payments/crypto/intent` takes `package_id`, `network`, `promoCode` | `order_id`; `crypto_min_amount`, `reviewUntil`, `denied`, `cryptoMinUsdt` all exist. `POKPAY_WEB_RETURN_ORIGINS` includes `https://esim.uplisoft.com`.

## Open
- Not yet clicked through in a browser (card intent → POK form, crypto invoice, top-up redirect).
- Local backend `.env` has no `CRYPTO_TRON_ADDRESS`, so only BNB Smart Chain is offered until one is set.
