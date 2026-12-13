import { describe, expect, it } from "vitest";
import {
  localesToSet,
  modeOptions,
  platformsFromPreset,
  presetFromPlatforms,
  toggleLocale
} from "./whoHowOftenLogic";

const ORDER = ["en", "ar", "fr"];

describe("phone presets", () => {
  it("maps platforms to a preset and back", () => {
    expect(presetFromPlatforms([])).toBe("all");
    expect(presetFromPlatforms(["ios", "android"])).toBe("all");
    expect(presetFromPlatforms(["ios"])).toBe("ios");
    expect(platformsFromPreset("all")).toEqual([]);
    expect(platformsFromPreset("android")).toEqual(["android"]);
  });
});

describe("locales", () => {
  it("parses the comma string", () => {
    expect([...localesToSet(" en, ar ,,")]).toEqual(["en", "ar"]);
    expect(localesToSet("").size).toBe(0);
  });
  it("toggles in stable order", () => {
    expect(toggleLocale("fr", "en", true, ORDER)).toBe("en, fr");
    expect(toggleLocale("en, fr", "en", false, ORDER)).toBe("fr");
    expect(toggleLocale("en", "en", false, ORDER)).toBe("");
  });
});

describe("modeOptions", () => {
  it("keeps a legacy mode selected", () => {
    expect(modeOptions(["once", "daily"], "daily")).toEqual(["once", "daily"]);
    expect(modeOptions(["once", "daily"], "every_n_hours")).toEqual(["once", "daily", "every_n_hours"]);
  });
});
