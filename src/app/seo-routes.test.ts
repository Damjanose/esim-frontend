import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { privateRoutePrefixes } from "@/lib/seo";
import { allSitemapEntries, sitemapEntriesFor, sitemapSegmentIds } from "@/lib/sitemaps";
import robots from "./robots";
import { GET as sitemapIndex } from "./sitemap.xml/route";

describe("Next SEO routes", () => {
  it("serves robots.txt rules with the subdomain sitemap and private exclusions", () => {
    const rules = robots();

    expect(rules).toMatchObject({
      sitemap: "https://esim.uplisoft.com/sitemap.xml"
    });
    // Yandex-only directive; it takes a bare hostname, not a URL, so omit it.
    expect(rules).not.toHaveProperty("host");
    expect(privateRoutePrefixes).toEqual(
      expect.arrayContaining(["/checkout", "/signin", "/profile", "/xpricing", "/xversion", "/xactivityy", "/xinsightsy", "/xpartnersy", "/xnotificationy"])
    );
    const disallow = (rules.rules as { disallow: string[] }).disallow;
    expect(disallow).toEqual(["/api", "/admin", "/auth", "/bff", "/cdn-cgi/"]);
    // Noindex HTML routes stay crawlable so Google can read their noindex.
    for (const route of ["/checkout", "/signin", "/profile", "/account", "/billing", "/dashboard"]) {
      expect(disallow).not.toContain(route);
    }
    expect(disallow.filter((rule) => rule.endsWith("/"))).toEqual(["/cdn-cgi/"]);
    // Obfuscated admin paths must not be published in robots.txt.
    expect(disallow.some((rule) => rule.startsWith("/x"))).toBe(false);
  });

  it("splits the sitemap into named public segments with real lastModified dates", async () => {
    const index = await sitemapIndex();
    const indexXml = await index.text();

    expect(index.headers.get("content-type")).toContain("application/xml");
    for (const id of sitemapSegmentIds) {
      expect(indexXml).toContain(`https://esim.uplisoft.com/sitemaps/${id}.xml`);
    }
    expect(indexXml).toMatch(
      /sitemaps\/static\.xml<\/loc>\s*<lastmod>2026-12-09T00:00:00\.000Z<\/lastmod>/
    );
    expect(indexXml).toMatch(
      /sitemaps\/esim\.xml<\/loc>\s*<lastmod>2026-10-30T00:00:00\.000Z<\/lastmod>/
    );
    expect(indexXml).toMatch(
      /sitemaps\/travel\.xml<\/loc>\s*<lastmod>2026-10-08T00:00:00\.000Z<\/lastmod>/
    );

    // The blog (Promts widget) is one client-rendered page, so it sits in the static segment
    // and the old Holo blog.xml part is gone.
    expect(indexXml).not.toContain("/sitemaps/blog.xml");
    expect(sitemapEntriesFor("static").map((entry) => entry.url)).toContain("https://esim.uplisoft.com/blog");

    const esim = sitemapEntriesFor("esim");
    const travel = sitemapEntriesFor("travel");
    const compare = sitemapEntriesFor("compare");
    const all = allSitemapEntries();

    expect(esim.map((entry) => entry.url)).toEqual(
      expect.arrayContaining([
        "https://esim.uplisoft.com/esim/usa",
        "https://esim.uplisoft.com/esim/albania",
        "https://esim.uplisoft.com/esim/europe"
      ])
    );
    expect(travel.map((entry) => entry.url)).toEqual(
      expect.arrayContaining([
        "https://esim.uplisoft.com/travel",
        "https://esim.uplisoft.com/travel/how-to-install-esim"
      ])
    );
    expect(compare.map((entry) => entry.url)).toEqual(
      expect.arrayContaining([
        "https://esim.uplisoft.com/compare",
        "https://esim.uplisoft.com/compare/airalo-vs-esim2you"
      ])
    );
    expect(all.every((entry) => entry.url.startsWith("https://esim.uplisoft.com"))).toBe(true);
    expect(all.every((entry) => entry.lastModified instanceof Date)).toBe(true);
    expect(all.find((entry) => entry.url.endsWith("/policy"))?.lastModified).toEqual(
      new Date("2026-11-10T00:00:00.000Z")
    );
    expect(all.find((entry) => entry.url.endsWith("/terms"))?.lastModified).toEqual(
      new Date("2026-12-09T00:00:00.000Z")
    );
    expect(all.some((entry) => entry.url.includes("/xloginy"))).toBe(false);
    expect(all.some((entry) => entry.url.includes("/bff/"))).toBe(false);
    expect(all.some((entry) => entry.url.includes("/destinations/usa"))).toBe(false);
    expect(all.some((entry) => entry.url.includes("/cheapest-esim"))).toBe(false);
  });

  it("301s legacy destination and guide URLs in next.config", () => {
    const config = readFileSync("next.config.mjs", "utf8");
    expect(config).toContain('source: "/destinations/:slug"');
    expect(config).toContain('destination: "/esim/:slug"');
    expect(config).toContain('source: "/guides/:slug"');
    expect(config).toContain('destination: "/travel/:slug"');
    expect(config).toContain("permanent: true");
  });

  it("does not publish cheapest-esim routes without a price-evidence rule", () => {
    expect(existsSync("src/app/cheapest-esim")).toBe(false);
  });

  it("adds noindex metadata layouts to hidden admin pages", () => {
    expect(existsSync("src/app/xloginy/layout.tsx")).toBe(true);
    expect(existsSync("src/app/xerrors/layout.tsx")).toBe(true);

    const dashboardLayout = readFileSync("src/app/xloginy/layout.tsx", "utf8");
    const errorsLayout = readFileSync("src/app/xerrors/layout.tsx", "utf8");

    expect(dashboardLayout).toContain("indexable: false");
    expect(errorsLayout).toContain("indexable: false");
  });

  it("has canonical redirect middleware for host, protocol, and trailing slash duplicates", () => {
    expect(existsSync("src/middleware.ts")).toBe(true);

    const middlewareSource = readFileSync("src/middleware.ts", "utf8");

    // Host values live in src/lib/site-host.ts (covered by site-host.test.ts).
    expect(middlewareSource).toContain('from "@/lib/site-host"');
    expect(middlewareSource).toContain("aliasHosts.includes(url.hostname)");
    expect(middlewareSource).toContain("getPublicOrigin(request)");
    expect(middlewareSource).toContain('url.protocol = "https:"');
    expect(middlewareSource).toContain('url.pathname.replace(/\\/+$/, "")');
    expect(middlewareSource).toContain("NextResponse.redirect(url, 308)");
  });
});
