import { describe, expect, it } from "vitest";
import { parseProviderParam, purchasesQuery } from "./provider-filter";

describe("purchases supplier filter", () => {
  it("reads only known suppliers from the URL", () => {
    expect(parseProviderParam("?provider=esimhub")).toBe("esimhub");
    expect(parseProviderParam("?provider=airalo")).toBe("airalo");
    expect(parseProviderParam("?provider=other")).toBe("");
    expect(parseProviderParam("")).toBe("");
  });

  it("adds provider only when a supplier is chosen", () => {
    const base = { purchasesPage: 1, usersPage: 1, otpPage: 1, month: "2026-12", search: "", customer: "" };
    expect(purchasesQuery({ ...base, provider: "" }).has("provider")).toBe(false);
    const q = purchasesQuery({ ...base, provider: "esimhub", search: "dam" });
    expect(q.get("provider")).toBe("esimhub");
    expect(q.get("q")).toBe("dam");
    expect(q.get("month")).toBe("2026-12");
    expect(q.get("purchasesPageSize")).toBe("10");
  });
});
