import type { Purchase } from "../xloginy/dashboard-model";

export const HUB_ORDERS_PATH = "/bff/admin/dashboard?provider=esimhub&purchasesPageSize=20";

const HEALTHY_PAYMENT_STATUSES = new Set(["completed", "paid", "succeeded"]);

/**
 * The row's lifecycleStatus (ready, active, expired) never says failed or preparing, so "needs attention" is
 * a payment that is not completed (failed, pending, processing...) or an order with no ICCID yet.
 */
export function needsAttention(purchase: Purchase) {
  const status = purchase.paymentStatus?.toLowerCase() ?? null;
  if (status !== null && !HEALTHY_PAYMENT_STATUSES.has(status)) return true;
  return purchase.iccids.length === 0;
}

export function sortHubOrders(purchases: Purchase[]) {
  const flagged = purchases.filter(needsAttention);
  return [...flagged, ...purchases.filter((purchase) => !needsAttention(purchase))];
}
