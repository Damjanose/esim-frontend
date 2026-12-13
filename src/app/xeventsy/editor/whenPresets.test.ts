import { describe, expect, it } from "vitest";
import { END_PRESETS, endAfterDays, startNow } from "./whenPresets";

const NOW = new Date(2026, 11, 13, 10, 30);

describe("when presets", () => {
  it("startNow gives the current local time in datetime-local format", () => {
    expect(startNow(NOW)).toBe("2026-12-13T10:30");
  });

  it("ends N days after the start when a start is set", () => {
    expect(endAfterDays("2026-12-14T09:00", 3, NOW)).toBe("2026-12-17T09:00");
    expect(endAfterDays("2026-12-14T09:00", 30, NOW)).toBe("2027-01-13T09:00");
  });

  it("counts from now when the start is empty or invalid", () => {
    expect(endAfterDays("", 7, NOW)).toBe("2026-12-20T10:30");
    expect(endAfterDays("not a date", 7, NOW)).toBe("2026-12-20T10:30");
  });

  it("offers 3, 7 and 30 day presets", () => {
    expect(END_PRESETS.map((preset) => preset.days)).toEqual([3, 7, 30]);
    expect(END_PRESETS.map((preset) => preset.label)).toEqual(["Run 3 days", "Run 7 days", "Run 30 days"]);
  });
});
