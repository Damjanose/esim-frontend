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
