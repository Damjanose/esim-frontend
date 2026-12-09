import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(`src/app/xinsightsy/${path}`, "utf8");

describe("referrals", () => {
  it("exists and reads the referrals report with the stat tiles", () => {
    const text = read("sections/ReferralsSection.tsx");
    expect(text).toContain('useInsightsReport<ReferralsData>("referrals"');
    expect(text).toContain("<StatTile");
    expect(text).toContain("Credit outstanding");
    expect(text).toContain("owed to customers");
  });

  it("is rendered in page.tsx right after Customers", () => {
    const text = read("page.tsx");
    expect(text).toContain('import { ReferralsSection } from "./sections/ReferralsSection"');
    const customers = text.indexOf("<CustomersSection");
    const referrals = text.indexOf("<ReferralsSection");
    expect(customers).toBeGreaterThan(-1);
    expect(referrals).toBeGreaterThan(customers);
    expect(text.slice(customers, referrals)).not.toContain("<SeasonsSection");
  });
});
