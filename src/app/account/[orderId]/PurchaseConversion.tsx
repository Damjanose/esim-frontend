"use client";

import { useEffect } from "react";
import {
  GA_CURRENCY,
  claimOnce,
  gaItem,
  readPendingPurchase,
  roundMoney,
  trackGaEvent
} from "@/lib/analytics";
import { track } from "@/lib/track";
import { metaProductParams, trackMetaEvent } from "@/lib/meta-pixel";
import { useConsent } from "../../ConsentManager";

/** The catalog entry for the bought plan; null when it has left the catalog. */
export type PurchasedPlan = {
  id: string;
  country: string;
  region?: string;
  dataLabel: string;
  durationLabel: string;
  priceNumeric: number;
} | null;

/**
 * Fires GA4 `purchase`, Meta `Purchase`, and (via track) Ahrefs `purchase` and the Google Ads conversion, once
 * per order. Rendered only when the checkout return flow lands here with
 * `?new=1`, but that query string survives refreshes, so each is deduped by
 * transaction id in browser storage. The transaction id is the Pokpay payment
 * reference, the same id the mobile app reports.
 */
export function PurchaseConversion({
  transactionId,
  packageId,
  plan
}: {
  transactionId: string;
  packageId: string;
  plan: PurchasedPlan;
}) {
  const { consent } = useConsent();

  // Ahrefs and Google Ads (value + currency) go through track(). Once per transaction.
  useEffect(() => {
    if (!claimOnce(`track_purchase_${transactionId}`)) return;
    const value = roundMoney(readPendingPurchase(packageId)?.value ?? plan?.priceNumeric ?? 0);
    track({ name: "purchase", transactionId, planId: packageId, country: plan?.country ?? "", value });
  }, [packageId, plan, transactionId]);

  useEffect(() => {
    if (consent?.analytics !== true || !window.gtag) return;
    if (!claimOnce(`ga4_purchase_${transactionId}`)) return;

    // What checkout charged (after promo / streak discounts); the catalog price otherwise.
    const pending = readPendingPurchase(packageId);
    const value = roundMoney(pending?.value ?? plan?.priceNumeric ?? 0);
    const item = plan
      ? gaItem(plan, value)
      : { item_id: packageId, item_name: packageId, item_category2: "esim_package" as const, price: value, quantity: 1 };

    trackGaEvent("purchase", {
      transaction_id: transactionId,
      value,
      currency: GA_CURRENCY,
      ...(pending?.coupon ? { coupon: pending.coupon } : {}),
      items: [item]
    });
  }, [consent?.analytics, packageId, plan, transactionId]);

  // eventID = the transaction id, so a future Conversions API Purchase dedupes against this.
  useEffect(() => {
    if (consent?.marketing !== true) return;
    if (!claimOnce(`meta_purchase_${transactionId}`)) return;

    const value = roundMoney(readPendingPurchase(packageId)?.value ?? plan?.priceNumeric ?? 0);
    trackMetaEvent("Purchase", metaProductParams([packageId], value, GA_CURRENCY), transactionId);
  }, [consent?.marketing, packageId, plan, transactionId]);

  return null;
}
