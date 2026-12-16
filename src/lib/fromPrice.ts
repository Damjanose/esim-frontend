/** The "from €X" price only counts plans with at least this much data. */
export const FROM_PRICE_MIN_GB = 1;
/** dataNumericGb at or above this means unlimited data. */
export const UNLIMITED_GB = 999;

export type PricedPlan = { priceNumeric: number; dataNumericGb: number };

/**
 * The lowest price among plans with at least FROM_PRICE_MIN_GB of data, or unlimited.
 * Plans with unknown data (0) are left out. Returns null when no plan qualifies.
 */
export function getFromPrice(plans: readonly PricedPlan[]): number | null {
  let lowest: number | null = null;
  for (const plan of plans) {
    if (plan.priceNumeric <= 0) continue;
    const qualifies = plan.dataNumericGb >= FROM_PRICE_MIN_GB;
    if (!qualifies) continue;
    if (lowest === null || plan.priceNumeric < lowest) lowest = plan.priceNumeric;
  }
  return lowest;
}

/** A filtered "from" label, e.g. "Unlimited from €8.50" or "30+ days from €5.50". */
export function getFilteredFromPrice(
  plans: readonly (PricedPlan & { durationDays?: number })[],
  filter: "unlimited" | "longStay"
): { label: string; price: number } | null {
  const matching = plans.filter((plan) =>
    filter === "unlimited" ? plan.dataNumericGb >= UNLIMITED_GB : (plan.durationDays ?? 0) >= 30
  );
  const price = getFromPrice(matching);
  if (price === null) return null;
  const prefix = filter === "unlimited" ? "Unlimited" : "30+ days";
  return { label: `${prefix} from €${price.toFixed(2)}`, price };
}

/**
 * Heading for a filtered rail (Unlimited or Long stay). The rail's items are the cheapest
 * qualifying plan per country, so the lowest item price is the rail's "from" price.
 * Returns null for an empty rail or a rail without a filter.
 */
export function railFromLabel(
  railId: "unlimited" | "longStay" | string,
  items: readonly { priceNumeric: number }[]
): string | null {
  if (railId !== "unlimited" && railId !== "longStay") return null;
  const prices = items.map((item) => item.priceNumeric).filter((price) => price > 0);
  if (prices.length === 0) return null;
  const prefix = railId === "unlimited" ? "Unlimited" : "30+ days";
  return `${prefix} from €${Math.min(...prices).toFixed(2)}`;
}
