import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn
}));

import {
  getDestinationCoverage,
  getDestinationFlag,
  getDestinationOffer,
  getDestinationPlanRows,
  getPriceIndexRows
} from "./destinationPricing";

function packagesResponse(packages: unknown[]) {
  return new Response(JSON.stringify({ status: "success", data: { packages } }), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getDestinationOffer", () => {
  it("fetches /packages with no-store so Next does not cache the 2MB+ catalog", async () => {
    const fetchMock = vi.fn(async () =>
      packagesResponse([{ countryCode: "japan", priceNumeric: 9.89 }])
    );
    vi.stubGlobal("fetch", fetchMock);

    await getDestinationOffer("japan");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/packages$/),
      expect.objectContaining({ cache: "no-store" })
    );
  });

  it("returns the lowest priceNumeric for the destination slug", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        packagesResponse([
          { countryCode: "japan", priceNumeric: 19.5 },
          { countryCode: "japan", priceNumeric: 9.89 },
          { countryCode: "france", priceNumeric: 4 }
        ])
      )
    );

    await expect(getDestinationOffer("japan")).resolves.toEqual({
      lowPrice: 9.89,
      highPrice: 19.5,
      currency: "EUR",
      offerCount: 2
    });
  });

  it("maps usa/uk/uae slugs onto the backend countryCode values", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        packagesResponse([{ countryCode: "united-states", priceNumeric: 12 }])
      )
    );

    await expect(getDestinationOffer("usa")).resolves.toEqual({
      lowPrice: 12,
      highPrice: 12,
      currency: "EUR",
      offerCount: 1
    });
  });
});

describe("destination SEO pages", () => {
  it("keep hourly ISR without putting /api/packages in the Next data cache", () => {
    const pricing = readFileSync("src/lib/destinationPricing.ts", "utf8");
    const page = readFileSync("src/app/esim/[slug]/page.tsx", "utf8");

    expect(pricing).toContain('cache: "no-store"');
    expect(pricing).toContain("unstable_cache");
    expect(pricing).not.toContain("next: { revalidate: 3600 }");
    expect(page).toContain("export const revalidate = 3600");
    expect(page).toContain("getDestinationPlanRows");
  });
});

describe("getDestinationPlanRows", () => {
  it("returns priced rows for the destination slug", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        packagesResponse([
          {
            id: "jp-1",
            countryCode: "japan",
            title: "3 GB · 7 days",
            dataLabel: "3 GB",
            durationLabel: "7 days",
            price: "€9.89",
            priceNumeric: 9.89
          }
        ])
      )
    );

    await expect(getDestinationPlanRows("japan")).resolves.toEqual([
      expect.objectContaining({
        id: "jp-1",
        dataLabel: "3 GB",
        durationLabel: "7 days",
        priceNumeric: 9.89,
        network: "4G/5G"
      })
    ]);
  });
});

describe("plan row fields", () => {
  it("carries what the plan rows show: data, days, minutes/texts and an active discount", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        packagesResponse([
          {
            id: "us-plus",
            countryCode: "united-states",
            title: "1 GB - 10 SMS - 10 Mins - 7 days",
            dataLabel: "1GB",
            durationLabel: "7 Days Duration",
            price: "€4.00",
            priceNumeric: 4,
            dataNumericGb: 1,
            durationDays: 7,
            voiceMinutes: 10,
            smsCount: 10,
            hasDiscount: true,
            retailPrice: 5
          },
          {
            id: "us-data",
            countryCode: "united-states",
            price: "€6.00",
            priceNumeric: 6,
            voiceMinutes: 0,
            hasDiscount: false,
            retailPrice: 5.5
          }
        ])
      )
    );

    const [withExtras, dataOnly] = await getDestinationPlanRows("usa");

    expect(withExtras).toEqual(
      expect.objectContaining({
        dataNumericGb: 1,
        durationDays: 7,
        voiceMinutes: 10,
        smsCount: 10,
        hasDiscount: true,
        retailPrice: 5
      })
    );
    // Data-only, undiscounted rows stay slim: no zero minutes, no retailPrice without a discount.
    expect(dataOnly).toEqual({
      id: "us-data",
      title: "Data · plan",
      dataLabel: "Data plan",
      durationLabel: "Flexible validity",
      network: "4G/5G",
      price: "€6.00",
      priceNumeric: 6,
      dataNumericGb: 0,
      durationDays: 0
    });
  });
});

describe("getDestinationFlag", () => {
  it("returns the first flag the destination's packages carry, or null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        packagesResponse([
          { countryCode: "japan", priceNumeric: 4, flagUri: "" },
          { countryCode: "japan", priceNumeric: 9, flagUri: "https://cdn.example/jp.png" },
          { countryCode: "japan", priceNumeric: 12, flagUri: "https://cdn.example/other.png" }
        ])
      )
    );

    await expect(getDestinationFlag("japan")).resolves.toBe("https://cdn.example/jp.png");
    await expect(getDestinationFlag("france")).resolves.toBeNull();
  });
});

describe("getDestinationCoverage", () => {
  const europe = (countries: string[], price: number) => ({
    countryCode: "europe",
    priceNumeric: price,
    countries: countries.map((title) => ({ title }))
  });

  it("lists only the countries every regional plan covers, sorted", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        packagesResponse([
          europe(["Serbia", "Albania", "Greece"], 3),
          europe(["Albania", "Serbia"], 5)
        ])
      )
    );

    // /esim/balkans is served by the backend `europe` plans.
    await expect(getDestinationCoverage("balkans")).resolves.toEqual(["Albania", "Serbia"]);
  });

  it("returns nothing for single-country destinations", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        packagesResponse([
          { countryCode: "japan", priceNumeric: 4, countries: [{ title: "Japan" }] }
        ])
      )
    );

    await expect(getDestinationCoverage("japan")).resolves.toEqual([]);
  });
});

describe("getPriceIndexRows", () => {
  it("reports each destination's starting price and best price per GB, skipping unlimited and unsized plans", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        packagesResponse([
          { countryCode: "japan", priceNumeric: 4.5, dataNumericGb: 1, durationDays: 7, dataLabel: "1 GB", durationLabel: "7 days" },
          { countryCode: "japan", priceNumeric: 20, dataNumericGb: 10, durationDays: 30, dataLabel: "10 GB", durationLabel: "30 days" },
          { countryCode: "japan", priceNumeric: 30, dataNumericGb: 999, durationDays: 10, dataLabel: "Unlimited" },
          { countryCode: "japan", priceNumeric: 2, dataNumericGb: 0 },
          { countryCode: "united-states", priceNumeric: 5, dataNumericGb: 1, durationDays: 7, dataLabel: "1 GB", durationLabel: "7 days" },
          { countryCode: "nowhere", priceNumeric: 1, dataNumericGb: 1 }
        ])
      )
    );

    const rows = await getPriceIndexRows();

    expect(rows.map((row) => row.slug)).toEqual(["japan", "usa"]);
    expect(rows[0]).toMatchObject({
      slug: "japan",
      name: "Japan",
      path: "/esim/japan",
      // Plans with unknown data (0 GB) are not "from" prices: the cheapest is the 1 GB plan at 4.50.
      fromPrice: 4.5,
      planCount: 4,
      bestPerGb: { pricePerGb: 2, priceNumeric: 20, dataLabel: "10 GB", durationLabel: "30 days" }
    });
    expect(rows[1].bestPerGb).toMatchObject({ pricePerGb: 5 });
  });

  it("returns an empty list when the backend is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));

    expect(await getPriceIndexRows()).toEqual([]);
  });
});
