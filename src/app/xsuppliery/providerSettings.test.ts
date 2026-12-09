import { describe, expect, it } from "vitest";
import {
  addCountry,
  buildSettingsPatch,
  countryDisplayName,
  detectStaleSettings,
  MAX_MARKUP_PCT,
  parseErrorMessage,
  normalizeCountryCode,
  validateNumbers,
  type ProviderDraft,
  type ProviderSettings
} from "./providerSettings";

const settings: ProviderSettings = {
  esimhubEnabled: false,
  esimhubCountries: ["AL", "IT"],
  esimhubRetailMarkupPct: 40,
  esimhubMinBalanceUsd: 50,
  esimhubAlertBalanceUsd: 150,
  updatedBy: null,
  updatedAt: null
};

const draft = (patch: Partial<ProviderDraft> = {}): ProviderDraft => ({
  esimhubEnabled: false,
  esimhubCountries: ["AL", "IT"],
  esimhubRetailMarkupPct: "40",
  esimhubMinBalanceUsd: "50",
  esimhubAlertBalanceUsd: "150",
  ...patch
});

describe("normalizeCountryCode", () => {
  it("uppercases and trims a valid ISO-2 code", () => {
    expect(normalizeCountryCode(" al ")).toBe("AL");
  });
  it("rejects anything that is not two letters", () => {
    for (const bad of ["", "A", "ALB", "A1", "1A", "A L", "É1"]) expect(normalizeCountryCode(bad)).toBeNull();
  });
});

describe("addCountry", () => {
  it("adds an uppercased code", () => {
    expect(addCountry(["AL"], "it")).toEqual({ list: ["AL", "IT"] });
  });
  it("dedupes", () => {
    expect(addCountry(["AL"], "al")).toEqual({ list: ["AL"] });
  });
  it("returns an error and keeps the list for bad input", () => {
    const result = addCountry(["AL"], "xyz");
    expect(result.list).toEqual(["AL"]);
    expect(result.error).toMatch(/two letters/i);
  });
});

describe("countryDisplayName", () => {
  it("returns an English name, or the code when unknown", () => {
    expect(countryDisplayName("AL")).toBe("Albania");
    expect(countryDisplayName("ZZ").length).toBeGreaterThan(0);
  });
});

describe("validateNumbers", () => {
  it("accepts valid values", () => {
    expect(validateNumbers(draft())).toBeNull();
  });
  it("rejects blank and non-numeric values", () => {
    expect(validateNumbers(draft({ esimhubRetailMarkupPct: "" }))).toMatch(/markup/i);
    expect(validateNumbers(draft({ esimhubMinBalanceUsd: "abc" }))).toMatch(/minimum/i);
  });
  it("rejects negatives", () => {
    expect(validateNumbers(draft({ esimhubAlertBalanceUsd: "-1" }))).toMatch(/alert/i);
  });
  it("rejects a markup above the ceiling", () => {
    expect(MAX_MARKUP_PCT).toBe(1000);
    expect(validateNumbers(draft({ esimhubRetailMarkupPct: "1001" }))).toMatch(/markup.*1000/i);
    expect(validateNumbers(draft({ esimhubRetailMarkupPct: "1000" }))).toBeNull();
  });
  it("requires alert balance >= minimum balance", () => {
    expect(validateNumbers(draft({ esimhubMinBalanceUsd: "100", esimhubAlertBalanceUsd: "50" }))).toMatch(
      /at least the minimum/i
    );
    expect(validateNumbers(draft({ esimhubMinBalanceUsd: "100", esimhubAlertBalanceUsd: "100" }))).toBeNull();
  });
});

describe("buildSettingsPatch", () => {
  it("is empty when nothing changed", () => {
    expect(buildSettingsPatch(settings, draft())).toEqual({});
  });
  it("includes only changed fields, with numbers parsed", () => {
    expect(
      buildSettingsPatch(settings, draft({ esimhubEnabled: true, esimhubRetailMarkupPct: "42.5" }))
    ).toEqual({ esimhubEnabled: true, esimhubRetailMarkupPct: 42.5 });
  });
  it("treats the country list as a set", () => {
    expect(buildSettingsPatch(settings, draft({ esimhubCountries: ["IT", "AL"] }))).toEqual({});
    expect(buildSettingsPatch(settings, draft({ esimhubCountries: ["AL", "IT", "DE"] }))).toEqual({
      esimhubCountries: ["AL", "IT", "DE"]
    });
  });
});

describe("detectStaleSettings", () => {
  it("is not stale when updatedAt matches", () => {
    expect(detectStaleSettings("2026-01-01T00:00:00Z", { ...settings, updatedAt: "2026-01-01T00:00:00Z" })).toBeNull();
    expect(detectStaleSettings(null, settings)).toBeNull();
  });
  it("returns the friendly message naming updatedBy when changed", () => {
    expect(
      detectStaleSettings("2026-01-01T00:00:00Z", {
        ...settings,
        updatedAt: "2026-01-02T00:00:00Z",
        updatedBy: "damjano.semini@example.com"
      })
    ).toBe(
      "These settings were changed by damjano.semini@example.com since you opened the page. Refresh to see them."
    );
  });
  it("falls back to another admin when updatedBy is missing", () => {
    expect(detectStaleSettings(null, { ...settings, updatedAt: "2026-01-02T00:00:00Z" })).toMatch(/another admin/);
  });
});

describe("parseErrorMessage", () => {
  it("uses the message from a JSON body", () => {
    expect(parseErrorMessage('{"message":"Nope"}', 400)).toBe("Nope");
  });
  it("falls back for non-JSON or message-less bodies", () => {
    expect(parseErrorMessage("<html>Bad Gateway</html>", 502)).toBe("Request failed (HTTP 502)");
    expect(parseErrorMessage("{}", 500)).toBe("Request failed (HTTP 500)");
    expect(parseErrorMessage("", 500)).toBe("Request failed (HTTP 500)");
  });
});
