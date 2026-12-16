import { mapPlanDetails, type ApiPlanDetails, type PlanDetails } from "@/lib/planDetails";

export type CoveredDestination = {
  slug: string;
  countryCode: string;
  title: string;
  aliases: string[];
};

export type HeroPackageOption = {
  kind: string;
  id: string;
  country: string;
  countryCode: string;
  /** Catalog region (e.g. "Europe"), reported as the GA4 item category. */
  region?: string;
  flagUri: string;
  dataLabel: string;
  durationLabel: string;
  title: string;
  price: string;
  priceNumeric: number;
  dataNumericGb: number;
  durationDays: number;
  filters: string[];
  query: string;
  /** Minutes included. Undefined on data-only packages. */
  voiceMinutes?: number;
  /** SMS included. Undefined on data-only packages. */
  smsCount?: number;
  /** True when an admin discount is active; `price`/`priceNumeric` are already the discounted amount. */
  hasDiscount?: boolean;
  /** Pre-discount price, same currency/units as `priceNumeric`. Only meaningful when `hasDiscount` is true. */
  retailPrice?: number;
  /** Present on regional/global packages: every country the bundle covers. */
  countries?: Array<{ countryCode: string; title: string }>;
  coveredDestinations?: CoveredDestination[];
  /** Merchandising toggle from admin pricing. */
  trending?: boolean;
  /** Admin-chosen position among trending packages (lower first). */
  trendingOrder?: number;
  /** Activation, networks and fair usage. Only present when read from a country-filtered endpoint. */
  planDetails?: PlanDetails;
};

export type ApiPackage = ApiPlanDetails & {
  kind?: string;
  id?: string;
  country?: string;
  countryCode?: string;
  region?: string;
  flagUri?: string;
  title?: string;
  headline?: string;
  description?: string;
  dataLabel?: string;
  durationLabel?: string;
  price?: string;
  priceNumeric?: number;
  dataNumericGb?: number;
  durationDays?: number;
  filters?: string[];
  voiceMinutes?: number;
  smsCount?: number;
  hasDiscount?: boolean;
  retailPrice?: number;
  countries?: Array<{ countryCode: string; title: string }>;
  coveredDestinations?: CoveredDestination[];
  trending?: boolean;
  trendingOrder?: number;
};

type PackagesResponse = {
  status?: string;
  data?: {
    packages?: ApiPackage[];
  };
  packages?: ApiPackage[];
};

const PACKAGE_OPTION_LIMIT = 10;
/**
 * The catalog is persisted in localStorage after the first load and reused for
 * 5 days, so repeat visits skip /bff/packages entirely. Displayed prices can be
 * up to this stale; checkout re-prices server-side, so nothing is charged off it.
 * Bump CATALOG_CACHE_VERSION when HeroPackageOption's shape changes.
 */
const CATALOG_CACHE_TTL_MS = 5 * 24 * 60 * 60 * 1000;
const CATALOG_CACHE_VERSION = 2;
const PACKAGE_OPTIONS_STORAGE_KEY = "esim2you:packages";
const PACKAGE_GROUPS_STORAGE_KEY = "esim2you:package-groups";

type PersistedCatalog<T> = { v: number; expiresAt: number; value: T };

export function readPersistedCatalog<T>(key: string, now = Date.now()): { expiresAt: number; value: T } | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedCatalog<T>;
    if (parsed?.v !== CATALOG_CACHE_VERSION || typeof parsed.expiresAt !== "number" || parsed.expiresAt <= now) {
      localStorage.removeItem(key);
      return null;
    }
    return { expiresAt: parsed.expiresAt, value: parsed.value };
  } catch {
    return null;
  }
}

export function writePersistedCatalog<T>(key: string, value: T, now = Date.now()): number {
  const expiresAt = now + CATALOG_CACHE_TTL_MS;
  try {
    if (typeof localStorage !== "undefined") {
      const entry: PersistedCatalog<T> = { v: CATALOG_CACHE_VERSION, expiresAt, value };
      localStorage.setItem(key, JSON.stringify(entry));
    }
  } catch {
    // Quota exceeded or storage blocked (private mode): the in-memory cache still works.
  }
  return expiresAt;
}

let packageOptionsCache: { expiresAt: number; value: HeroPackageOption[] } | null = null;
let packageOptionsRequest: Promise<HeroPackageOption[]> | null = null;
let packageGroupsCache: { expiresAt: number; value: PackageGroupOptions } | null = null;
let packageGroupsRequest: Promise<PackageGroupOptions> | null = null;

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatDataLabel(pkg: ApiPackage) {
  if (pkg.dataLabel?.trim()) {
    return pkg.dataLabel.trim();
  }

  if (pkg.dataNumericGb == null) {
    return "Data plan";
  }

  if (pkg.dataNumericGb >= 999) {
    return "Unlimited";
  }

  if (pkg.dataNumericGb > 0 && pkg.dataNumericGb < 1) {
    return `${Math.round(pkg.dataNumericGb * 1024)} MB`;
  }

  return `${pkg.dataNumericGb} GB`;
}

function formatDurationLabel(pkg: ApiPackage) {
  if (pkg.durationLabel?.trim()) {
    return pkg.durationLabel.trim();
  }

  if (pkg.durationDays == null) {
    return "Flexible validity";
  }

  return `${pkg.durationDays} ${
    pkg.durationDays === 1 ? "day" : "days"
  }`;
}

function parsePriceNumeric(price?: string) {
  if (!price) {
    return 0;
  }

  const normalized = price
    .replace(/\s/g, "")
    .replace(",", ".")
    .replace(/[^\d.]/g, "");

  const parsed = Number.parseFloat(normalized);

  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeFilters(filters?: string[]) {
  if (!Array.isArray(filters)) {
    return [];
  }

  return filters
    .filter(
      (filter): filter is string =>
        typeof filter === "string" && filter.trim().length > 0,
    )
    .map((filter) => filter.trim());
}

export function normalizeDestinationValue(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function coveredDestinationsForOption(
  option: HeroPackageOption,
): CoveredDestination[] {
  if (option.coveredDestinations?.length) return option.coveredDestinations;
  if (option.countries?.length) {
    return option.countries.map((country) => ({
      slug: slugify(country.title),
      countryCode: country.countryCode.trim().toUpperCase(),
      title: country.title,
      aliases: [slugify(country.title), country.countryCode.trim().toLowerCase()],
    }));
  }
  return [
    {
      slug: option.countryCode,
      countryCode: "",
      title: option.country,
      aliases: [slugify(option.country), normalizeDestinationValue(option.countryCode)],
    },
  ];
}

export function planCoversDestination(
  option: HeroPackageOption,
  destination: string,
): boolean {
  const query = normalizeDestinationValue(destination);
  if (!query) return false;

  return [
    option.country,
    option.countryCode,
    ...coveredDestinationsForOption(option).flatMap((covered) => [
      covered.slug,
      covered.countryCode,
      covered.title,
      ...covered.aliases,
    ]),
  ].some((value) => normalizeDestinationValue(value) === query);
}

function mapPackageToOption(
  pkg: ApiPackage,
  index: number,
): HeroPackageOption {
  const country =
    pkg.country?.trim() ||
    pkg.region?.trim() ||
    "International";

  const countryCode =
    pkg.countryCode?.trim() ||
    slugify(country);

  const dataLabel = formatDataLabel(pkg);
  const durationLabel = formatDurationLabel(pkg);

  const dataNumericGb =
    typeof pkg.dataNumericGb === "number"
      ? pkg.dataNumericGb
      : dataLabel.toLowerCase().includes("unlimited")
        ? 999
        : 0;

  const durationDays =
    typeof pkg.durationDays === "number"
      ? pkg.durationDays
      : 0;

  const price =
    pkg.price?.trim() ||
    "View plan";

  const priceNumeric =
    typeof pkg.priceNumeric === "number"
      ? pkg.priceNumeric
      : parsePriceNumeric(price);

  const title =
    pkg.title?.trim() ||
    `${dataLabel} - ${durationLabel}`;

  const filters = normalizeFilters(pkg.filters);
  const planDetails = mapPlanDetails(pkg);

  const id =
    pkg.id?.trim() ||
    `${countryCode}-${slugify(title)}-${index}`;

  const query = [
    country,
    countryCode,
    title,
    dataLabel,
    durationLabel,
    pkg.kind,
    pkg.region,
    pkg.headline,
    pkg.description,
    pkg.voiceMinutes ? `${pkg.voiceMinutes} min` : null,
    pkg.smsCount ? `${pkg.smsCount} sms` : null,
    ...filters,
    ...(pkg.countries ?? []).flatMap((destination) => [
      destination.countryCode,
      destination.title,
    ]),
    ...(pkg.coveredDestinations ?? []).flatMap((destination) => [
      destination.slug,
      destination.countryCode,
      destination.title,
      ...destination.aliases,
    ]),
  ]
    .filter(
      (value): value is string =>
        typeof value === "string" && value.trim().length > 0,
    )
    .join(" ")
    .toLowerCase();

  return {
    kind: pkg.kind?.trim() || "standard",
    id,
    country,
    countryCode,
    ...(pkg.region?.trim() ? { region: pkg.region.trim() } : {}),
    flagUri: pkg.flagUri?.trim() || "",
    dataLabel,
    durationLabel,
    title,
    price,
    priceNumeric,
    dataNumericGb,
    durationDays,
    filters,
    query,
    voiceMinutes:
      typeof pkg.voiceMinutes === "number" && pkg.voiceMinutes > 0
        ? pkg.voiceMinutes
        : undefined,
    smsCount:
      typeof pkg.smsCount === "number" && pkg.smsCount > 0
        ? pkg.smsCount
        : undefined,
    countries: pkg.countries,
    coveredDestinations: pkg.coveredDestinations,
    ...(planDetails ? { planDetails } : {}),
    ...(typeof pkg.trending === "boolean" ? { trending: pkg.trending } : {}),
    ...(typeof pkg.trendingOrder === "number" ? { trendingOrder: pkg.trendingOrder } : {}),
    // Matches the mobile app's formatRetailPriceLabel (src/currency/formatPrice.ts):
    // trust the backend's hasDiscount flag directly, no magnitude comparison
    // against priceNumeric — an admin discount can also mark a price *up*
    // (discountDirection: 'increase'), and requiring retailPrice > priceNumeric
    // here would silently drop that case (and any other where the two happen
    // to be equal/inverted) instead of just hiding the percent badge for it.
    ...(pkg.hasDiscount && typeof pkg.retailPrice === "number"
      ? { hasDiscount: true, retailPrice: pkg.retailPrice }
      : {}),
  };
}

function matchesOption(
  option: HeroPackageOption,
  query: string,
) {
  const normalizedQuery = normalizeDestinationValue(query);

  if (!normalizedQuery) {
    return true;
  }

  return option.query.includes(normalizedQuery);
}

export type CountryOption = { code: string; name: string };

/**
 * Distinct real-country names sellable in the catalog, for pickers that store
 * a display name rather than an ISO code (e.g. the partner application form).
 * Regional/global bundles ("Europe", "Africa Safari") are excluded — they
 * aren't countries a partner can name as their own. `countryCode` here is
 * Airalo's country slug, not an ISO code, so `code` is left blank; only the
 * name is used.
 */
export function deriveCountryOptions(options: readonly HeroPackageOption[]): CountryOption[] {
  const names = new Set<string>();
  for (const option of options) {
    if (!option.filters.includes("local")) continue;
    if (option.country) names.add(option.country);
  }
  return Array.from(names)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ code: "", name }));
}

export function filterPackageOptions(
  options: readonly HeroPackageOption[],
  query: string,
  limit = PACKAGE_OPTION_LIMIT,
) {
  return options
    .filter((option) => matchesOption(option, query))
    .slice(0, limit);
}

/**
 * Shared by the browser fetch below and the server-side catalog lookup, so both
 * views of a plan are built from exactly the same mapping.
 */
export function mapPackagesPayload(
  payload: PackagesResponse | ApiPackage[] | { packages?: ApiPackage[] },
): HeroPackageOption[] {
  const packages = Array.isArray(payload)
    ? payload
    : payload.packages ??
      (payload as PackagesResponse).data?.packages ??
      [];

  return packages
    .map(mapPackageToOption)
    .filter(
      (option) =>
        option.id.length > 0 &&
        option.country.length > 0 &&
        option.countryCode.length > 0,
    );
}

export async function fetchPackageOptions(): Promise<
  HeroPackageOption[]
> {
  if (packageOptionsCache && packageOptionsCache.expiresAt > Date.now()) {
    return packageOptionsCache.value;
  }
  const persistedOptions = readPersistedCatalog<HeroPackageOption[]>(PACKAGE_OPTIONS_STORAGE_KEY);
  if (persistedOptions) {
    packageOptionsCache = persistedOptions;
    return persistedOptions.value;
  }
  if (packageOptionsRequest) return packageOptionsRequest;

  packageOptionsRequest = (async () => {
    const response = await fetch("/bff/packages", {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Failed to load packages: ${response.status}`);
    }

    const payload = (await response.json()) as PackagesResponse | ApiPackage[];
    const value = mapPackagesPayload(payload);
    packageOptionsCache = { expiresAt: writePersistedCatalog(PACKAGE_OPTIONS_STORAGE_KEY, value), value };
    return value;
  })();

  try {
    return await packageOptionsRequest;
  } finally {
    packageOptionsRequest = null;
  }
}

export type PackageGroupsRailId =
  | "popular"
  | "bestValue"
  | "unlimited"
  | "longStay"
  | "regional";

export type PackageGroupOptions = Record<
  PackageGroupsRailId,
  HeroPackageOption[]
>;

type PackageGroupsResponse = {
  status?: string;
  data?: Partial<Record<PackageGroupsRailId, ApiPackage[]>>;
};

/**
 * Shared by the browser fetch below and any future server-side lookup, same
 * split as `mapPackagesPayload` / `fetchPackageOptions`.
 */
function hasEnvelope(
  payload: PackageGroupsResponse | Partial<Record<PackageGroupsRailId, ApiPackage[]>>,
): payload is PackageGroupsResponse {
  return "data" in payload || "status" in payload;
}

export function mapPackageGroupsPayload(
  payload: PackageGroupsResponse | Partial<Record<PackageGroupsRailId, ApiPackage[]>>,
): PackageGroupOptions {
  const data = hasEnvelope(payload) ? payload.data ?? {} : payload;

  return {
    popular: mapPackagesPayload({ packages: data.popular ?? [] }),
    bestValue: mapPackagesPayload({ packages: data.bestValue ?? [] }),
    unlimited: mapPackagesPayload({ packages: data.unlimited ?? [] }),
    longStay: mapPackagesPayload({ packages: data.longStay ?? [] }),
    regional: mapPackagesPayload({ packages: data.regional ?? [] }),
  };
}

export async function fetchPackageGroups(): Promise<PackageGroupOptions> {
  if (packageGroupsCache && packageGroupsCache.expiresAt > Date.now()) {
    return packageGroupsCache.value;
  }
  const persistedGroups = readPersistedCatalog<PackageGroupOptions>(PACKAGE_GROUPS_STORAGE_KEY);
  if (persistedGroups) {
    packageGroupsCache = persistedGroups;
    return persistedGroups.value;
  }
  if (packageGroupsRequest) return packageGroupsRequest;

  packageGroupsRequest = (async () => {
    const response = await fetch("/bff/packages/groups", {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Failed to load package groups: ${response.status}`);
    }

    const payload = (await response.json()) as PackageGroupsResponse;
    const value = mapPackageGroupsPayload(payload);
    packageGroupsCache = { expiresAt: writePersistedCatalog(PACKAGE_GROUPS_STORAGE_KEY, value), value };
    return value;
  })();

  try {
    return await packageGroupsRequest;
  } finally {
    packageGroupsRequest = null;
  }
}

/**
 * Two-letter ISO code of the country a LOCAL plan covers, for the country-filtered
 * catalog endpoints (which take an ISO code, not the slug in `countryCode`). Null for
 * regional/global bundles, which have no single country.
 */
export function planIsoCountryCode(
  option: Pick<HeroPackageOption, "filters" | "coveredDestinations" | "countries">
): string | null {
  if (!option.filters.includes("local")) return null;
  // The live catalog sends local plans with `countries`; `coveredDestinations` is the older shape.
  const code = (option.coveredDestinations?.[0]?.countryCode ?? option.countries?.[0]?.countryCode ?? "").trim();
  return /^[A-Za-z]{2}$/.test(code) ? code.toUpperCase() : null;
}

const planDetailsRequests = new Map<string, Promise<Map<string, PlanDetails>>>();

/**
 * Plan details (activation, networks, fair usage) for one country, keyed by package id.
 * The unfiltered catalog omits them, so the plan page asks the country-filtered
 * endpoint through the BFF. A failure resolves to an empty map: the page then shows
 * its neutral copy instead of an error.
 */
export function fetchCountryPlanDetails(isoCode: string): Promise<Map<string, PlanDetails>> {
  const code = isoCode.trim().toUpperCase();
  const existing = planDetailsRequests.get(code);
  if (existing) return existing;

  const request = (async () => {
    const details = new Map<string, PlanDetails>();
    try {
      const response = await fetch(`/bff/packages?country_code=${encodeURIComponent(code)}`, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(String(response.status));
      const payload = (await response.json()) as PackagesResponse | ApiPackage[];
      for (const option of mapPackagesPayload(payload)) {
        if (option.planDetails) details.set(option.id, option.planDetails);
      }
    } catch {
      planDetailsRequests.delete(code);
    }
    return details;
  })();
  planDetailsRequests.set(code, request);
  return request;
}
