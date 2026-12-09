export type PricingProvider = "airalo" | "esimhub";

export function pricingListPath(provider: PricingProvider) {
  return `/bff/admin/packages/pricing?${new URLSearchParams({ provider })}`;
}

/** Bulk markup, bulk discount and reset bodies carry the supplier so `packageIds: "all"` stays scoped to it. */
export function withProvider<T extends Record<string, unknown>>(body: T, provider: PricingProvider) {
  return { ...body, provider };
}
