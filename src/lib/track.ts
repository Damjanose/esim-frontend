import { readConsentFromDocument } from "@/lib/consent";
import { claimOnce, GA_CURRENCY, GOOGLE_ADS_ID, GOOGLE_ADS_PURCHASE_LABEL } from "./analytics";
import { sendAhrefsEvent, type AhrefsProps } from "./ahrefs-events";
import { trackMetaEvent } from "./meta-pixel";

/**
 * One entry point for the conversion events. Only the props listed here are sent, so no
 * email, name, phone or address can reach a tool. Ahrefs gets no order id: it is an
 * aggregate tool, and the transaction id is only sent to Google Ads.
 */
export type TrackEvent =
  | { name: "search_destination"; destination: string }
  | { name: "view_plan_list"; country: string }
  | { name: "begin_checkout"; planId: string; country: string; value: number }
  | { name: "purchase"; transactionId: string; planId: string; country: string; value: number };

/**
 * Sends one event to each tool that should get it:
 * - Ahrefs: every event. Cookieless, so no consent needed.
 * - Meta: search_destination only (as "Search"). Checkout and purchase already reach Meta from their own components, so they are not sent twice.
 * - Google Ads: the purchase conversion only, with the value and currency, and only with marketing consent.
 * Each tool is independent: a blocked or missing script is skipped and never throws.
 */
export function track(event: TrackEvent): void {
  if (typeof window === "undefined") return;
  try {
    sendAhrefsEvent(event.name, ahrefsProps(event));
  } catch {
    // Analytics must never break the page.
  }
  const consent = readConsentFromDocument();
  if (event.name === "search_destination" && consent?.marketing === true) {
    trackMetaEvent("Search", { search_string: event.destination });
  }
  if (event.name === "purchase" && consent?.marketing === true) {
    sendAdsPurchaseConversion(event.transactionId, event.value);
  }
}

function ahrefsProps(event: TrackEvent): AhrefsProps {
  switch (event.name) {
    case "search_destination":
      return { destination: event.destination };
    case "view_plan_list":
      return { country: event.country };
    case "begin_checkout":
      return { package: event.planId, country: event.country, value: event.value.toFixed(2) };
    case "purchase":
      return { package: event.planId, country: event.country, value: event.value.toFixed(2) };
  }
}

function sendAdsPurchaseConversion(transactionId: string, value: number): void {
  // Google Ads only, once per transaction. Skipped when no label is configured.
  if (!GOOGLE_ADS_PURCHASE_LABEL || !window.gtag) return;
  if (!claimOnce(`ads_purchase_${transactionId}`)) return;
  window.gtag("event", "conversion", {
    send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_PURCHASE_LABEL}`,
    value,
    currency: GA_CURRENCY,
    transaction_id: transactionId
  });
}
