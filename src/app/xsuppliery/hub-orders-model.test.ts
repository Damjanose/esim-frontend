import { describe, expect, it } from "vitest";
import type { Purchase } from "../xloginy/dashboard-model";
import { HUB_ORDERS_PATH, needsAttention, sortHubOrders } from "./hub-orders-model";

const base: Purchase = {
  id: "1", airaloId: 1, provider: "esimhub", userEmail: "damjano.semini@example.com", packageId: "p",
  packageTitle: "Italy 1GB", destination: "Italy", dataLabel: "1 GB", durationDays: 7, network: null,
  iccids: ["8900"], paymentAmountCents: 500, paymentCurrency: "USD", paymentStatus: "completed",
  costCents: 300, costCurrency: "USD", providerCreatedAt: "2026-12-01T00:00:00Z", createdAt: "2026-12-01T00:00:00Z"
};
const p = (over: Partial<Purchase>) => ({ ...base, ...over });

describe("eSIMHub orders", () => {
  it("loads the latest 20 eSIMHub purchases", () => {
    expect(HUB_ORDERS_PATH).toBe("/bff/admin/dashboard?provider=esimhub&purchasesPageSize=20");
  });

  it("flags failed, pending and processing payments and orders without an ICCID", () => {
    expect(needsAttention(p({}))).toBe(false);
    expect(needsAttention(p({ paymentStatus: "paid" }))).toBe(false);
    expect(needsAttention(p({ paymentStatus: "FAILED" }))).toBe(true);
    expect(needsAttention(p({ paymentStatus: "pending" }))).toBe(true);
    expect(needsAttention(p({ paymentStatus: "processing" }))).toBe(true);
    expect(needsAttention(p({ iccids: [] }))).toBe(true);
  });

  it("puts attention rows first and keeps the original order inside each group", () => {
    const rows = [
      p({ id: "a" }),
      p({ id: "b", paymentStatus: "failed" }),
      p({ id: "c" }),
      p({ id: "d", iccids: [] })
    ];
    expect(sortHubOrders(rows).map((r) => r.id)).toEqual(["b", "d", "a", "c"]);
  });
});
