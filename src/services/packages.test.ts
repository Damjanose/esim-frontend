import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  planIsoCountryCode,
  mapPackageGroupsPayload,
  mapPackagesPayload,
  planCoversDestination,
  readPersistedCatalog,
  writePersistedCatalog,
} from "./packages";

const apiPackage = {
  kind: "standard",
  id: "united-states-30days-unlimited",
  country: "United States",
  countryCode: "united-states",
  flagUri: "https://cdn.example.com/us.png",
  dataLabel: "Unlimited",
  durationLabel: "30 Days Duration",
  title: "Unlimited - 30 days",
  price: "€9.00",
  priceNumeric: 9,
  dataNumericGb: 999,
  durationDays: 30,
  filters: ["local"]
};

describe("mapPackageGroupsPayload", () => {
  it("maps each rail's raw packages through the same mapping fetchPackageOptions uses", () => {
    const groups = mapPackageGroupsPayload({
      status: "success",
      data: {
        popular: [apiPackage],
        bestValue: [],
        unlimited: [apiPackage],
        longStay: [apiPackage],
        regional: [apiPackage]
      }
    });

    expect(groups.popular).toHaveLength(1);
    expect(groups.popular[0]).toMatchObject({
      id: "united-states-30days-unlimited",
      country: "United States",
      price: "€9.00"
    });
    expect(groups.bestValue).toEqual([]);
    expect(groups.unlimited).toHaveLength(1);
    expect(groups.longStay).toHaveLength(1);
    expect(groups.regional).toHaveLength(1);
  });

  it("defaults every rail to an empty array when the backend omits one", () => {
    const groups = mapPackageGroupsPayload({ status: "success", data: {} });

    expect(groups).toEqual({
      popular: [],
      bestValue: [],
      unlimited: [],
      longStay: [],
      regional: []
    });
  });

  it("accepts a bare rail record without the status/data envelope", () => {
    const groups = mapPackageGroupsPayload({ popular: [apiPackage] });

    expect(groups.popular).toHaveLength(1);
  });

  it("carries hasDiscount/retailPrice through unconditionally when the backend sets hasDiscount, with no magnitude comparison against priceNumeric", () => {
    // retailPrice (8) is *lower* than priceNumeric (9) here — an admin markup
    // (discountDirection: 'increase'), not a markdown. hasDiscount must still
    // come through so the UI can show the strikethrough original price;
    // only the "-N%" badge (discountPricing.ts's discountPercentOff) hides
    // itself for this case.
    const markedUpPackage = { ...apiPackage, hasDiscount: true, retailPrice: 8 };
    const groups = mapPackageGroupsPayload({ popular: [markedUpPackage] });

    expect(groups.popular[0]).toMatchObject({ hasDiscount: true, retailPrice: 8 });
  });

  it("carries the admin trending toggle to public package options", () => {
    const trendingPackage = { ...apiPackage, trending: true };
    const groups = mapPackageGroupsPayload({ popular: [trendingPackage] });

    expect(groups.popular[0]).toMatchObject({ trending: true });
  });

  it("omits hasDiscount/retailPrice when the backend doesn't set hasDiscount", () => {
    const groups = mapPackageGroupsPayload({ popular: [apiPackage] });

    expect(groups.popular[0]?.hasDiscount).toBeUndefined();
    expect(groups.popular[0]?.retailPrice).toBeUndefined();
  });

  it("carries countries through for a regional/global package", () => {
    const regionalPackage = {
      ...apiPackage,
      id: "asia-1gb",
      country: "Asia",
      countryCode: "asia",
      countries: [
        { countryCode: "JP", title: "Japan" },
        { countryCode: "TH", title: "Thailand" },
      ],
    };
    const groups = mapPackageGroupsPayload({ popular: [regionalPackage] });

    expect(groups.popular[0]).toMatchObject({
      countries: [
        { countryCode: "JP", title: "Japan" },
        { countryCode: "TH", title: "Thailand" },
      ],
    });
  });

  it("derives searchable coverage when optimized payloads omit coveredDestinations", () => {
    const regionalPackage = {
      ...apiPackage,
      id: "europe-1gb",
      country: "Europe",
      countryCode: "europe",
      filters: ["regional"],
      countries: [{ countryCode: "DE", title: "Germany" }],
    };
    const option = mapPackagesPayload([regionalPackage])[0]!;

    expect(planCoversDestination(option, "Germany")).toBe(true);
    expect(planCoversDestination(option, "DE")).toBe(true);
  });

  it("matches a covered country by name and ISO code", () => {
    const regionalPackage = {
      ...apiPackage,
      id: "asia-1gb",
      country: "Asia",
      countryCode: "asia",
      filters: ["regional"],
      coveredDestinations: [
        {
          slug: "japan",
          countryCode: "JP",
          title: "Japan",
          aliases: ["japan", "jp"],
        },
      ],
    };
    const option = mapPackagesPayload([regionalPackage])[0]!;

    if (!planCoversDestination(option, "Japan")) {
      throw new Error("Expected regional package to cover Japan");
    }
    if (!planCoversDestination(option, "JP")) {
      throw new Error("Expected regional package to match JP");
    }
  });
});

describe("persisted catalog cache", () => {
  const DAY = 24 * 60 * 60 * 1000;
  let store: Map<string, string>;

  beforeEach(() => {
    store = new Map();
    (globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      }
    };
  });

  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it("returns the stored catalog for 5 days, then drops it", () => {
    const value = mapPackagesPayload([apiPackage]);
    const savedAt = 1_000_000;
    expect(writePersistedCatalog("k", value, savedAt)).toBe(savedAt + 5 * DAY);

    expect(readPersistedCatalog("k", savedAt + 5 * DAY - 1)?.value).toEqual(value);
    expect(readPersistedCatalog("k", savedAt + 5 * DAY)).toBeNull();
    expect(store.has("k")).toBe(false);
  });

  it("ignores entries from another cache version or corrupt JSON", () => {
    store.set("old", JSON.stringify({ v: 0, expiresAt: Date.now() + DAY, value: [] }));
    store.set("bad", "{not json");

    expect(readPersistedCatalog("old")).toBeNull();
    expect(readPersistedCatalog("bad")).toBeNull();
  });

  it("is a no-op when storage is unavailable or throws", () => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(readPersistedCatalog("k")).toBeNull();
    expect(() => writePersistedCatalog("k", [])).not.toThrow();

    (globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {}
    };
    expect(readPersistedCatalog("k")).toBeNull();
    expect(() => writePersistedCatalog("k", [])).not.toThrow();
  });
});

describe("plan details", () => {
  it("carries activation, networks and fair usage from a country-filtered package", () => {
    const [option] = mapPackagesPayload({
      packages: [
        {
          ...apiPackage,
          activation_policy: "first-usage",
          networks: [{ name: "AT&T", types: ["5G"] }],
          fair_usage: { policy: "p", high_speed_mb_per_day: 1024, throttled_speed_kbps: 128 }
        }
      ]
    });
    expect(option?.planDetails?.activationPolicy).toBe("first-usage");
    expect(option?.planDetails?.networks).toEqual([{ name: "AT&T", types: ["5G"] }]);
    expect(option?.planDetails?.fairUsage?.highSpeedMbPerDay).toBe(1024);
  });

  it("leaves planDetails unset on the unfiltered list", () => {
    const [option] = mapPackagesPayload({ packages: [apiPackage] });
    expect(option?.planDetails).toBeUndefined();
  });

  it("derives the ISO code only for local plans", () => {
    expect(planIsoCountryCode({ filters: ["local"], coveredDestinations: [{ slug: "us", countryCode: "us", title: "US", aliases: [] }] })).toBe("US");
    expect(planIsoCountryCode({ filters: ["regional"], coveredDestinations: [{ slug: "us", countryCode: "US", title: "US", aliases: [] }] })).toBeNull();
    // The live catalog sends local plans with `countries`, not `coveredDestinations`.
    expect(planIsoCountryCode({ filters: ["local"], countries: [{ countryCode: "jp", title: "Japan" }] })).toBe("JP");
    expect(planIsoCountryCode({ filters: ["local"] })).toBeNull();
  });
});
