import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("hidden admin package pricing page", () => {
  it("publishes a hidden /xpricing route without adding public navigation links", () => {
    expect(existsSync("src/app/xpricing/page.tsx")).toBe(true);

    const homeSource = readFileSync("src/app/page.tsx", "utf8");
    const pageSource = readFileSync("src/app/xpricing/PricingTable.tsx", "utf8");

    expect(homeSource).not.toContain("/xpricing");
    expect(pageSource).toContain('"use client"');
  });

  it("sets noindex metadata on the pricing layout, matching the other hidden admin pages", () => {
    expect(existsSync("src/app/xpricing/layout.tsx")).toBe(true);

    const layoutSource = readFileSync("src/app/xpricing/layout.tsx", "utf8");
    expect(layoutSource).toContain("indexable: false");
  });

  it("uses the shared admin session hook instead of duplicating login logic a third time", () => {
    expect(existsSync("src/app/useAdminSession.ts")).toBe(true);

    const pageSource = readFileSync("src/app/xpricing/PricingTable.tsx", "utf8");
    const hookSource = readFileSync("src/app/useAdminSession.ts", "utf8");

    expect(pageSource).toContain("useAdminSession");
    expect(hookSource).toContain("readAdminTokenCookie");
    expect(hookSource).toContain("/bff/admin/login");
  });

  it("renders a markup / discount table with per-row editing, bulk panels and the pricing basis", () => {
    const pageSource = readFileSync("src/app/xpricing/PricingTable.tsx", "utf8");

    expect(pageSource).toContain("/bff/admin/packages/pricing");
    expect(pageSource).toContain("response.status === 401");
    expect(pageSource).toContain("Coverage");
    expect(pageSource).toContain("Network");
    expect(pageSource).toContain("Validity");
    expect(pageSource).toContain("Buy price");
    expect(pageSource).toContain("Sell price");
    expect(pageSource).toContain("Profit");
    expect(pageSource).toContain("Pok");
    expect(pageSource).toContain("Suggested sell");
    expect(pageSource).toContain("recommendedRetailPrice");
    expect(pageSource).toContain("POK_FEE");
    expect(pageSource).toContain("previewSellPrice");
    expect(pageSource).toContain("Markup %");
    expect(pageSource).toContain("markupPct");
    expect(pageSource).toContain("capped");
    expect(pageSource).toContain("Bulk markup");
    expect(pageSource).toContain("applyBulkMarkup");
    expect(pageSource).toContain("/bff/admin/packages/pricing/bulk-markup");
    expect(pageSource).toContain("Applying…");
    expect(pageSource).toContain("Default markup %");
    expect(pageSource).toContain("/bff/admin/pricing/settings");
    expect(pageSource).toContain("Refresh prices now");
    expect(pageSource).toContain("/bff/admin/packages/pricing/refresh-base");
    expect(existsSync("src/app/bff/admin/packages/pricing/bulk-profit/route.ts")).toBe(false);
    expect(pageSource).not.toContain("retailPrice,\n");
    expect(pageSource).toContain("Adjustment");
    expect(pageSource).toContain("discountLabel");
    expect(pageSource).toContain("Discount label");
    expect(pageSource).toContain("trending");
    expect(pageSource).toContain("Trending");
    expect(pageSource).toContain("rowFilter");
    expect(pageSource).toContain("Adjust on");
    expect(pageSource).toContain("Trending on");
    expect(pageSource).toContain("Discount label on");
    expect(pageSource).toContain("discountLabel: Boolean(row.discountLabel)");
    expect(pageSource).toContain("Bulk discount");
    expect(pageSource).toContain("bulk-discount");
    expect(pageSource).toContain("Apply to selected");
    expect(pageSource).toContain("Apply to ALL packages");
  });

  it("renders a reset-to-default panel and per-row reset action", () => {
    const pageSource = readFileSync("src/app/xpricing/PricingTable.tsx", "utf8");

    expect(pageSource).toContain("/bff/admin/packages/pricing/reset");
    expect(pageSource).toContain("Reset to default");
    expect(pageSource).toContain("Reset ALL to default");
    expect(pageSource).toContain("Reset selected");
  });

  it("renders hidden admin navigation including price management", () => {
    expect(existsSync("src/app/AdminNav.tsx")).toBe(true);

    const pageSource = readFileSync("src/app/xpricing/PricingTable.tsx", "utf8");
    const navSource = readFileSync("src/app/AdminNav.tsx", "utf8");

    expect(pageSource).toContain("AdminNav");
    expect(navSource).toContain("/xpricing");
    expect(navSource).toContain("Price management");
  });

  it("adds local admin API proxy routes for the pricing table, edits, bulk actions, settings and refresh", () => {
    expect(existsSync("src/app/bff/admin/packages/pricing/route.ts")).toBe(true);
    expect(existsSync("src/app/bff/admin/packages/pricing/[packageId]/route.ts")).toBe(true);
    expect(existsSync("src/app/bff/admin/packages/pricing/bulk-discount/route.ts")).toBe(true);
    expect(existsSync("src/app/bff/admin/packages/pricing/bulk-markup/route.ts")).toBe(true);
    expect(existsSync("src/app/bff/admin/packages/pricing/refresh-base/route.ts")).toBe(true);
    expect(existsSync("src/app/bff/admin/pricing/settings/route.ts")).toBe(true);
    expect(existsSync("src/app/bff/admin/packages/pricing/reset/route.ts")).toBe(true);

    const listProxy = readFileSync("src/app/bff/admin/packages/pricing/route.ts", "utf8");
    const editProxy = readFileSync("src/app/bff/admin/packages/pricing/[packageId]/route.ts", "utf8");
    const bulkProxy = readFileSync("src/app/bff/admin/packages/pricing/bulk-discount/route.ts", "utf8");
    const bulkMarkupProxy = readFileSync("src/app/bff/admin/packages/pricing/bulk-markup/route.ts", "utf8");
    const refreshProxy = readFileSync("src/app/bff/admin/packages/pricing/refresh-base/route.ts", "utf8");
    const settingsProxy = readFileSync("src/app/bff/admin/pricing/settings/route.ts", "utf8");
    const resetProxy = readFileSync("src/app/bff/admin/packages/pricing/reset/route.ts", "utf8");

    expect(listProxy).toContain("/admin/packages/pricing");
    expect(listProxy).toContain("backendFetch");
    expect(editProxy).toContain("/admin/packages/pricing/");
    expect(editProxy).toContain("backendFetch");
    expect(editProxy).toContain('method: "PUT"');
    expect(bulkProxy).toContain("/admin/packages/pricing/bulk-discount");
    expect(bulkProxy).toContain("backendFetch");
    expect(bulkProxy).toContain('method: "POST"');
    expect(bulkMarkupProxy).toContain("/admin/packages/pricing/bulk-markup");
    expect(bulkMarkupProxy).toContain('method: "POST"');
    expect(refreshProxy).toContain("/admin/packages/pricing/refresh-base");
    expect(refreshProxy).toContain('method: "POST"');
    expect(settingsProxy).toContain("/admin/pricing/settings");
    expect(settingsProxy).toContain('method: "PUT"');
    expect(settingsProxy).toContain("export async function GET");
    expect(resetProxy).toContain("/admin/packages/pricing/reset");
    expect(resetProxy).toContain("backendFetch");
    expect(resetProxy).toContain('method: "POST"');
  });

  it("has a dedicated trending-order table with reorder arrows and remove, saved via trendingOrder", () => {
    const pageSource = readFileSync("src/app/xpricing/PricingTable.tsx", "utf8");
    const browseSource = readFileSync("src/app/destinations/DestinationBrowse.tsx", "utf8");

    expect(pageSource).toContain("Trending order");
    expect(pageSource).not.toContain("Trending only (reorder / remove)");
    expect(pageSource).toContain("compareTrendingOrder");
    expect(pageSource).toContain("moveTrending");
    expect(pageSource).toContain("saveTrendingOrder");
    expect(pageSource).toContain("removeTrending");
    expect(pageSource).toContain("trendingOrder: index");
    // Save order must light up when the shown order was never persisted (saved trendingOrder null).
    expect(pageSource).toContain("(row.trendingOrder ?? null) !== index");
    expect(pageSource).toContain("trendingOrder: draft.trending ? draft.trendingOrder : null");
    // The public Trending section's default sort honours the admin order first.
    expect(browseSource).toContain("first.trendingOrder");
  });

  it("paginates the packages table at 30 rows and keeps search/filter when the page changes", () => {
    const pageSource = readFileSync("src/app/xpricing/PricingTable.tsx", "utf8");

    expect(pageSource).toContain("const PAGE_SIZE = 30;");
    expect(pageSource).toContain("filtered.slice(pageStart, pageStart + PAGE_SIZE)");
    expect(pageSource).toContain("pageRows.map((row)");
    // Search and filter changes reset to page 1; page buttons only touch `page`.
    expect(pageSource).toContain("setSearch(event.target.value);\n                      setPage(1);");
    expect(pageSource).toContain("setRowFilter(event.target.value as RowFilter);\n                      setPage(1);");
    expect(pageSource).toContain("setPage(safePage + 1)");
    expect(pageSource).toContain("setPage(safePage - 1)");
  });
});
