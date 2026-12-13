import { describe, expect, it } from "vitest";
import { buildReferralsPath } from "./referrals-query";

describe("buildReferralsPath", () => {
  it("returns the bare path with no filters", () => {
    expect(buildReferralsPath({})).toBe("/bff/admin/referrals");
  });

  it("includes status, referrer and cursor together", () => {
    const path = buildReferralsPath({ status: "Pending", referrer: "damjano.semini@example.com", cursor: "ref_9" });
    const params = new URL(`http://x${path}`).searchParams;
    expect(path.startsWith("/bff/admin/referrals?")).toBe(true);
    expect(params.get("status")).toBe("Pending");
    expect(params.get("referrer")).toBe("damjano.semini@example.com");
    expect(params.get("cursor")).toBe("ref_9");
  });

  it("skips empty and null values", () => {
    expect(buildReferralsPath({ status: "", referrer: null, cursor: null })).toBe("/bff/admin/referrals");
    expect(buildReferralsPath({ referrer: "a+b@example.com" })).toBe("/bff/admin/referrals?referrer=a%2Bb%40example.com");
  });
});
