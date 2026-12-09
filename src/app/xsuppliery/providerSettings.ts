export type ProviderSettings = {
  esimhubEnabled: boolean;
  esimhubCountries: string[];
  esimhubRetailMarkupPct: number;
  esimhubMinBalanceUsd: number;
  esimhubAlertBalanceUsd: number;
  updatedBy: string | null;
  updatedAt: string | null;
};

export type EsimhubStatus = {
  configured: boolean;
  isTestKey: boolean;
  balanceUsd: number | null;
  catalog: {
    lastRefreshAt: string | null;
    packageCount: number;
    sellableCount: number;
    lastError: string | null;
    skipped: Record<string, number>;
  };
  today: { orders: number; costUsd: number };
};

export type ProvidersResponse = { settings: ProviderSettings; esimhub: EsimhubStatus };

export type EditableSettings = Pick<
  ProviderSettings,
  "esimhubEnabled" | "esimhubCountries" | "esimhubRetailMarkupPct" | "esimhubMinBalanceUsd" | "esimhubAlertBalanceUsd"
>;

/** Form state: numbers stay strings so a half-typed value doesn't snap back. */
export type ProviderDraft = {
  esimhubEnabled: boolean;
  esimhubCountries: string[];
  esimhubRetailMarkupPct: string;
  esimhubMinBalanceUsd: string;
  esimhubAlertBalanceUsd: string;
};

export function toDraft(settings: ProviderSettings): ProviderDraft {
  return {
    esimhubEnabled: settings.esimhubEnabled,
    esimhubCountries: [...settings.esimhubCountries],
    esimhubRetailMarkupPct: String(settings.esimhubRetailMarkupPct),
    esimhubMinBalanceUsd: String(settings.esimhubMinBalanceUsd),
    esimhubAlertBalanceUsd: String(settings.esimhubAlertBalanceUsd)
  };
}

/** Returns the uppercased ISO-2 code, or null when the input is not exactly two ASCII letters. */
export function normalizeCountryCode(input: string): string | null {
  const trimmed = input.trim();
  return /^[A-Za-z]{2}$/.test(trimmed) ? trimmed.toUpperCase() : null;
}

export function addCountry(list: string[], input: string): { list: string[]; error?: string } {
  const code = normalizeCountryCode(input);
  if (!code) return { list, error: "Enter a country code of exactly two letters, for example AL." };
  if (list.includes(code)) return { list };
  return { list: [...list, code] };
}

export function countryDisplayName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Mirrors MAX_MARKUP_PCT in the backend's packagePricing.service.ts. */
export const MAX_MARKUP_PCT = 1000;

const NUMBER_LABELS = {
  esimhubRetailMarkupPct: "Retail markup %",
  esimhubMinBalanceUsd: "Minimum balance",
  esimhubAlertBalanceUsd: "Alert balance"
} as const;

function parseNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/** Returns an error message, or null when the numbers are valid. */
export function validateNumbers(draft: ProviderDraft): string | null {
  for (const key of Object.keys(NUMBER_LABELS) as Array<keyof typeof NUMBER_LABELS>) {
    if (parseNumber(draft[key]) === null) return `${NUMBER_LABELS[key]} must be a number of 0 or more.`;
  }
  if (Number(draft.esimhubRetailMarkupPct) > MAX_MARKUP_PCT) {
    return `Retail markup % can be at most ${MAX_MARKUP_PCT}.`;
  }
  const min = Number(draft.esimhubMinBalanceUsd);
  const alert = Number(draft.esimhubAlertBalanceUsd);
  if (alert < min) return "Alert balance must be at least the minimum balance.";
  return null;
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && new Set([...a, ...b]).size === a.length;
}

/** Only the fields that differ from the saved settings, ready for the PUT body. */
export function buildSettingsPatch(saved: ProviderSettings, draft: ProviderDraft): Partial<EditableSettings> {
  const patch: Partial<EditableSettings> = {};
  if (draft.esimhubEnabled !== saved.esimhubEnabled) patch.esimhubEnabled = draft.esimhubEnabled;
  if (!sameSet(draft.esimhubCountries, saved.esimhubCountries)) patch.esimhubCountries = [...draft.esimhubCountries];
  for (const key of Object.keys(NUMBER_LABELS) as Array<keyof typeof NUMBER_LABELS>) {
    const next = Number(draft[key]);
    if (next !== saved[key]) patch[key] = next;
  }
  return patch;
}

/** Returns a message when the server's settings changed since the draft was loaded, else null. */
export function detectStaleSettings(loadedUpdatedAt: string | null, latest: ProviderSettings): string | null {
  if (latest.updatedAt === loadedUpdatedAt) return null;
  return `These settings were changed by ${latest.updatedBy ?? "another admin"} since you opened the page. Refresh to see them.`;
}

/** Best-effort error text from a response body that may not be JSON. */
export function parseErrorMessage(body: string, status: number): string {
  try {
    const parsed = JSON.parse(body) as { message?: unknown };
    if (parsed && typeof parsed.message === "string" && parsed.message) return parsed.message;
  } catch {
    // not JSON
  }
  return `Request failed (HTTP ${status})`;
}
