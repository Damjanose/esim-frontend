import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getSettings, PATCH as patchSettings } from "@/app/bff/admin/referrals/settings/route";
import { GET as getReferrals } from "@/app/bff/admin/referrals/route";
import { GET as getReferrers } from "@/app/bff/admin/referrals/referrers/route";
import { POST as cancelReferral } from "@/app/bff/admin/referrals/[id]/cancel/route";

describe("hidden admin referral program page", () => {
  it("publishes a noindex /xreferraly route that is not linked from the public site", () => {
    expect(existsSync("src/app/xreferraly/page.tsx")).toBe(true);
    expect(readFileSync("src/app/page.tsx", "utf8")).not.toContain("/xreferraly");
    expect(readFileSync("src/app/xreferraly/page.tsx", "utf8")).toContain('"use client"');
    expect(readFileSync("src/app/xreferraly/layout.tsx", "utf8")).toContain("indexable: false");
    expect(readFileSync("src/app/xreferraly/layout.tsx", "utf8")).toContain('path: "/xreferraly"');
  });

  it("uses the shared admin session and the admin referral proxies", () => {
    const pageSource = readFileSync("src/app/xreferraly/page.tsx", "utf8");
    expect(pageSource).toContain("useAdminSession");
    expect(pageSource).toContain("/bff/admin/referrals/settings");
    expect(readFileSync("src/app/xreferraly/referrals-query.ts", "utf8")).toContain("/bff/admin/referrals?");
    expect(pageSource).toContain("/bff/admin/referrals/${");
    expect(pageSource).toContain("/cancel");
    expect(pageSource).toContain("response.status === 401");
    expect(pageSource).toContain('method: "PATCH"');
    expect(pageSource).toContain("nextCursor");
  });

  it("shows the program as always on, with no toggle and no enabled in the save body", () => {
    const pageSource = readFileSync("src/app/xreferraly/page.tsx", "utf8");
    expect(pageSource).toContain("Always on");
    expect(pageSource).not.toContain('type="checkbox"');
    expect(pageSource).not.toContain("enabled:");
    expect(pageSource).not.toContain("Turn on only after");
    expect(pageSource).not.toContain("window.confirm");
  });

  it("has a Referrers section that filters the list by referrer", () => {
    const pageSource = readFileSync("src/app/xreferraly/page.tsx", "utf8");
    expect(pageSource).toContain("/bff/admin/referrals/referrers");
    expect(pageSource).toContain("People whose code friends used");
    expect(pageSource).toContain("No one has earned from a referral yet.");
    expect(pageSource).toContain("buildReferralsPath");
    expect(pageSource).toContain("Referrer: ");
  });

  it("is listed in the admin navigation under Money", () => {
    const navSource = readFileSync("src/app/AdminNav.tsx", "utf8");
    expect(navSource).toContain('{ href: "/xreferraly", label: "Referrals", full: "Referral program", Icon: Gift }');
    expect(navSource).toContain('{ title: "Money", hrefs: ["/xloginy", "/xpricing", "/xcryptoy", "/xpartnersy", "/xreferraly"] }');
  });

  it("is treated as a private admin route for SEO", () => {
    const seoSource = readFileSync("src/lib/seo.ts", "utf8");
    expect(seoSource).toContain('"/xreferraly"');
  });
});

describe("admin referral BFF routes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubBackend(data: unknown, status = 200, message?: string) {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      status >= 400
        ? new Response(JSON.stringify({ status: "error", message }), {
            status,
            headers: { "Content-Type": "application/json" }
          })
        : new Response(JSON.stringify({ status: "success", data }), {
            status,
            headers: { "Content-Type": "application/json" }
          })
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  const auth = { Authorization: "Bearer admin-token" };

  it("forwards GET settings to the backend admin endpoint", async () => {
    const fetchMock = stubBackend({ enabled: false, friendDiscountPct: 10 });
    const response = await getSettings(new Request("http://localhost/bff/admin/referrals/settings", { headers: auth }));
    expect(response.status).toBe(200);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/admin/referrals/settings");
  });

  it("forwards PATCH settings and surfaces the backend 400 reason", async () => {
    const fetchMock = stubBackend(undefined, 400, "cashbackPct must be an integer from 0 to 30");
    const response = await patchSettings(
      new Request("http://localhost/bff/admin/referrals/settings", {
        method: "PATCH",
        headers: auth,
        body: JSON.stringify({ cashbackPct: 99 })
      })
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { message?: string };
    expect(body.message).toBe("cashbackPct must be an integer from 0 to 30");
    const [, init = {}] = fetchMock.mock.calls[0];
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ cashbackPct: 99 });
  });

  it("forwards only the status and cursor filters to the list endpoint", async () => {
    const fetchMock = stubBackend({ items: [], nextCursor: null });
    await getReferrals(
      new Request("http://localhost/bff/admin/referrals?status=Pending&cursor=ref_9&other=x", { headers: auth })
    );
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain("/admin/referrals?");
    expect(url).toContain("status=Pending");
    expect(url).toContain("cursor=ref_9");
    expect(url).not.toContain("other=");
  });

  it("forwards the referrer filter, allowing a full-length email", async () => {
    const fetchMock = stubBackend({ items: [], nextCursor: null });
    const email = `${"a".repeat(100)}@example.com`;
    await getReferrals(
      new Request(`http://localhost/bff/admin/referrals?referrer=${encodeURIComponent(email)}&status=Available`, { headers: auth })
    );
    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.searchParams.get("referrer")).toBe(email);
    expect(url.searchParams.get("status")).toBe("Available");
  });

  it("proxies the referrers summary to the backend", async () => {
    const fetchMock = stubBackend({ items: [] });
    const response = await getReferrers(new Request("http://localhost/bff/admin/referrals/referrers", { headers: auth }));
    expect(response.status).toBe(200);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/admin/referrals/referrers");
  });

  it("posts cancel to the backend with the referral id", async () => {
    const fetchMock = stubBackend({ id: "ref_1", status: "Cancelled" });
    const response = await cancelReferral(
      new Request("http://localhost/bff/admin/referrals/ref_1/cancel", { method: "POST", headers: auth }),
      { params: Promise.resolve({ id: "ref_1" }) }
    );
    expect(response.status).toBe(200);
    const [url, init = {}] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/admin/referrals/ref_1/cancel");
    expect(init.method).toBe("POST");
  });

  it("passes a 409 not-open result back to the page", async () => {
    stubBackend(undefined, 409, "Only a Pending or Available referral can be cancelled");
    const response = await cancelReferral(
      new Request("http://localhost/bff/admin/referrals/ref_1/cancel", { method: "POST", headers: auth }),
      { params: Promise.resolve({ id: "ref_1" }) }
    );
    expect(response.status).toBe(409);
  });
});
