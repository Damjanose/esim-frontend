import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, PUT } from "@/app/bff/admin/providers/route";

describe("hidden admin supplier page", () => {
  it("publishes a noindex /xsuppliery route that is not linked from the public site", () => {
    expect(existsSync("src/app/xsuppliery/page.tsx")).toBe(true);
    expect(readFileSync("src/app/page.tsx", "utf8")).not.toContain("/xsuppliery");
    expect(readFileSync("src/app/xsuppliery/page.tsx", "utf8")).toContain('"use client"');
    expect(readFileSync("src/app/xsuppliery/layout.tsx", "utf8")).toContain("indexable: false");
    expect(readFileSync("src/app/xsuppliery/layout.tsx", "utf8")).toContain('path: "/xsuppliery"');
  });

  it("uses the shared admin session and the providers proxy, with no native confirm", () => {
    const source = readFileSync("src/app/xsuppliery/page.tsx", "utf8");
    expect(source).toContain("useAdminSession");
    expect(source).toContain("/bff/admin/providers");
    expect(source).toContain('method: "PUT"');
    expect(source).toContain("response.status === 401");
    expect(source).not.toContain("window.confirm");
    expect(source).not.toContain("alert(");
  });

  it("is registered in the admin navigation and the SEO private route list", () => {
    expect(readFileSync("src/app/AdminNav.tsx", "utf8")).toContain('href: "/xsuppliery"');
    expect(readFileSync("src/app/AdminNav.tsx", "utf8")).toMatch(/title: "Money", hrefs: \[[^\]]*"\/xsuppliery"/);
    expect(readFileSync("src/lib/seo.ts", "utf8")).toContain('"/xsuppliery"');
  });
});

describe("admin providers BFF route", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const auth = { Authorization: "Bearer admin-token" };

  function stubBackend(data: unknown, status = 200, error?: string) {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      status >= 400
        ? new Response(JSON.stringify({ status: "error", error }), {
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

  it("forwards GET with the admin bearer token", async () => {
    const fetchMock = stubBackend({ settings: {}, esimhub: {} });
    const response = await GET(new Request("http://localhost/bff/admin/providers", { headers: auth }));
    expect(response.status).toBe(200);
    const [url, init = {}] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/admin/providers");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer admin-token");
    expect(((await response.json()) as { status: string }).status).toBe("success");
  });

  it("forwards PUT with the JSON body", async () => {
    const fetchMock = stubBackend({ settings: {}, esimhub: {} });
    const response = await PUT(
      new Request("http://localhost/bff/admin/providers", {
        method: "PUT",
        headers: auth,
        body: JSON.stringify({ esimhubEnabled: true })
      })
    );
    expect(response.status).toBe(200);
    const [, init = {}] = fetchMock.mock.calls[0];
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ esimhubEnabled: true });
  });

  it("surfaces the backend 400 error text", async () => {
    stubBackend(undefined, 400, "alert balance must be at least the minimum balance");
    const response = await PUT(
      new Request("http://localhost/bff/admin/providers", { method: "PUT", headers: auth, body: "{}" })
    );
    expect(response.status).toBe(400);
    expect(((await response.json()) as { message?: string }).message).toBe(
      "alert balance must be at least the minimum balance"
    );
  });

  it("rejects an invalid JSON body without calling the backend", async () => {
    const fetchMock = stubBackend({});
    const response = await PUT(
      new Request("http://localhost/bff/admin/providers", { method: "PUT", headers: auth, body: "nope" })
    );
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("eSIMHub admin views", () => {
  it("publishes a noindex /xhubpricy route linked from the admin nav", () => {
    expect(readFileSync("src/app/xhubpricy/page.tsx", "utf8")).toContain('provider="esimhub"');
    expect(readFileSync("src/app/xhubpricy/layout.tsx", "utf8")).toContain("indexable: false");
    expect(readFileSync("src/app/AdminNav.tsx", "utf8")).toContain('href: "/xhubpricy"');
    expect(readFileSync("src/lib/seo.ts", "utf8")).toContain('"/xhubpricy"');
  });
});
