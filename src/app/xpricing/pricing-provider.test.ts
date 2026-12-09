import { describe, expect, it } from "vitest";
import { pricingListPath, withProvider } from "./pricing-provider";

describe("pricing provider scoping", () => {
  it("lists one supplier at a time", () => {
    expect(pricingListPath("airalo")).toBe("/bff/admin/packages/pricing?provider=airalo");
    expect(pricingListPath("esimhub")).toBe("/bff/admin/packages/pricing?provider=esimhub");
  });

  it("adds the provider to bulk and reset bodies without dropping fields", () => {
    expect(withProvider({ packageIds: "all", markupPct: 30 }, "esimhub")).toEqual({
      packageIds: "all",
      markupPct: 30,
      provider: "esimhub"
    });
    expect(withProvider({ packageIds: ["a"] }, "airalo")).toEqual({ packageIds: ["a"], provider: "airalo" });
  });
});
