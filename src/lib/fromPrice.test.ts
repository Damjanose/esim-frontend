import { describe, expect, it } from "vitest";
import { FROM_PRICE_MIN_GB, getFilteredFromPrice, getFromPrice } from "./fromPrice";

const plan = (priceNumeric: number, dataNumericGb: number, durationDays = 7) => ({ priceNumeric, dataNumericGb, durationDays });

describe("getFromPrice", () => {
  it("ignores plans under the minimum data", () => {
    expect(FROM_PRICE_MIN_GB).toBe(1);
    expect(getFromPrice([plan(1.5, 0.5), plan(4, 1), plan(9, 3)])).toBe(4);
  });

  it("counts unlimited plans", () => {
    expect(getFromPrice([plan(2, 0.5), plan(8.5, 999)])).toBe(8.5);
  });

  it("ignores plans with unknown data (0)", () => {
    expect(getFromPrice([plan(1, 0), plan(5, 2)])).toBe(5);
  });

  it("returns null when no plan qualifies", () => {
    expect(getFromPrice([plan(1, 0.5)])).toBeNull();
    expect(getFromPrice([])).toBeNull();
  });
});

describe("getFilteredFromPrice", () => {
  it("labels unlimited within the filter", () => {
    expect(getFilteredFromPrice([plan(3, 3), plan(8.5, 999)], "unlimited")).toEqual({
      label: "Unlimited from €8.50",
      price: 8.5
    });
  });

  it("labels long stay within the filter", () => {
    expect(getFilteredFromPrice([plan(2, 3, 7), plan(5.5, 5, 30)], "longStay")?.label).toBe("30+ days from €5.50");
  });

  it("returns null when the filter has no qualifying plan", () => {
    expect(getFilteredFromPrice([plan(2, 3, 7)], "unlimited")).toBeNull();
  });
});

describe("railFromLabel", () => {
  it("labels the unlimited and long-stay rails with their lowest item price", async () => {
    const { railFromLabel } = await import("./fromPrice");
    expect(railFromLabel("unlimited", [{ priceNumeric: 9.5 }, { priceNumeric: 8.5 }])).toBe("Unlimited from €8.50");
    expect(railFromLabel("longStay", [{ priceNumeric: 5.5 }])).toBe("30+ days from €5.50");
  });

  it("leaves other rails and empty rails unlabelled", async () => {
    const { railFromLabel } = await import("./fromPrice");
    expect(railFromLabel("popular", [{ priceNumeric: 4 }])).toBeNull();
    expect(railFromLabel("unlimited", [])).toBeNull();
  });
});
