"use client";

import { useEffect, useState } from "react";
import type { CheckoutStreak } from "@/lib/checkoutSummary";
import { quoteBody } from "./checkoutRequests";

type QuotePayload = {
  data?: {
    streakDiscountPct?: number | null;
    finalCustomerPriceCents?: number;
    creditAvailableCents?: number;
    creditAppliedCents?: number;
  };
};

/** The customer's referral credit as the quote priced it. `finalCustomerPriceCents` includes it. */
export type QuoteCredit = {
  availableCents: number;
  appliedCents: number;
  finalCustomerPriceCents: number;
};

/**
 * Asks the backend what /payments/intent would charge, to show an active games streak
 * reward (it is applied server-side to the user's next plan or top-up, no code needed)
 * and the referral credit the customer can spend. Re-quotes when the partner code or the
 * credit switch changes. Any failure just means no streak or credit line: the charge
 * itself is always priced by the backend.
 */
export function useCheckoutQuote({
  packageId,
  promoCode,
  useCredit,
  enabled
}: {
  packageId: string;
  promoCode: string | null;
  /** Whether the customer wants their credit applied (the switch). */
  useCredit: boolean;
  /** Signed in and no partner-code check in flight. */
  enabled: boolean;
}): { streak: CheckoutStreak | null; credit: QuoteCredit | null; pending: boolean } {
  const [streak, setStreak] = useState<CheckoutStreak | null>(null);
  const [credit, setCredit] = useState<QuoteCredit | null>(null);
  // The inputs the last finished quote priced. Comparing against the current inputs in the
  // same render means a promo or credit change is pending at once, not one render later.
  const requestKey = JSON.stringify([packageId, promoCode, useCredit]);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const pending = enabled && settledKey !== requestKey;

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch("/bff/checkout/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(quoteBody({ packageId, promoCode, useCredit }))
        });
        const payload = (await response.json().catch(() => ({}))) as QuotePayload;
        const pct = payload.data?.streakDiscountPct;
        const final = payload.data?.finalCustomerPriceCents;
        const available = payload.data?.creditAvailableCents;
        const applied = payload.data?.creditAppliedCents ?? 0;
        if (cancelled) return;
        // The quote's total has the credit taken off. The streak line is priced before credit
        // (its own credit line follows), so add the credit back to keep it from counting twice.
        setStreak(
          response.ok && typeof pct === "number" && pct > 0 && typeof final === "number"
            ? { discountPct: pct, finalCustomerPriceCents: final + applied }
            : null
        );
        setCredit(
          response.ok && typeof available === "number" && typeof final === "number"
            ? {
                availableCents: available,
                appliedCents: applied,
                finalCustomerPriceCents: final
              }
            : null
        );
      } catch {
        if (!cancelled) {
          setStreak(null);
          setCredit(null);
        }
      } finally {
        // A failed quote still settles: the checkout then goes ahead without the credit.
        if (!cancelled) setSettledKey(requestKey);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [packageId, promoCode, useCredit, enabled, requestKey]);

  return { streak, credit, pending };
}
