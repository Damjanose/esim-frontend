import { REF_COOKIE, clearRefCookieString, refCookieValue } from "@/lib/referral/refCookie";

/**
 * Pure request builders for the checkout. They only shape request bodies, so they
 * can be unit-tested without rendering. Keys match each BFF route's contract.
 */

/** The `use_credit` flag for a payment intent: sent only when the switch is on and credit applies. */
export function creditIntentFields(useCredit: boolean, creditAppliedCents: number): { use_credit?: true } {
  return useCredit && creditAppliedCents > 0 ? { use_credit: true } : {};
}

/** The promo code to prefill: the stored package code first, else a valid referral cookie code. */
export function initialPromo(stored: string | null, refCookie: string | null | undefined): string | null {
  if (stored) return stored;
  return refCookie ? refCookieValue(refCookie) : null;
}

/** The referral code from `document.cookie`, or null (also on the server, where there is no document). */
export function readRefCookie(): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${REF_COOKIE.name}=`;
  const entry = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

/** Expires the referral cookie once an order has completed, so later checkouts don't prefill a spent code. */
export function clearRefCookie() {
  if (typeof document === "undefined") return;
  document.cookie = clearRefCookieString();
}

/** Body for POST /bff/checkout/quote. `useCredit` is included only when true. */
export function quoteBody({
  packageId,
  promoCode,
  orderId,
  useCredit
}: {
  packageId: string;
  promoCode?: string | null;
  orderId?: number;
  useCredit: boolean;
}): Record<string, unknown> {
  return {
    packageId,
    ...(promoCode ? { promoCode } : {}),
    ...(orderId != null ? { orderId } : {}),
    ...(useCredit ? { useCredit: true } : {})
  };
}

/** Body for POST /bff/payments/intent. */
export function intentBody({
  packageId,
  promoCode,
  useCredit,
  creditAppliedCents
}: {
  packageId: string;
  promoCode?: string | null;
  useCredit: boolean;
  creditAppliedCents: number;
}): Record<string, unknown> {
  return {
    package_id: packageId,
    ...(promoCode ? { promo_code: promoCode } : {}),
    ...creditIntentFields(useCredit, creditAppliedCents)
  };
}
