import { describe, expect, it } from "vitest";
import { emptyDraft, type EditorDraft } from "../eventModal";
import { draftForTemplate } from "../templates";
import { publishChecklist, publishSummary } from "./checklist";

const byLabel = (items: ReturnType<typeof publishChecklist>) =>
  Object.fromEntries(items.map((i) => [i.label, i.ok]));

describe("publishChecklist", () => {
  it("image: name, image, start", () => {
    const draft = draftForTemplate("image");
    expect(byLabel(publishChecklist(draft, "image"))).toEqual({
      "Name set": false,
      "Image added": false,
      "Start date set": false,
      "End date set": false
    });
    draft.title = "Ad";
    draft.startsAt = "2026-12-14T09:00";
    draft.displayUntil = "2026-12-20T09:00";
    draft.blocks[0].props = { url: "https://x.test/a.png", alt: { default: "" } };
    const items = publishChecklist(draft, "image");
    expect(items.every((i) => i.ok)).toBe(true);
    expect(items).toHaveLength(4);
  });

  it("image and promo list the end date without a duplicate validation message", () => {
    for (const kind of ["image", "promo"] as const) {
      const draft = draftForTemplate(kind);
      const items = publishChecklist(draft, kind);
      expect(items.filter((i) => /end date/i.test(i.label))).toEqual([
        { label: "End date set", ok: false, section: "when" }
      ]);
      draft.displayUntil = "2026-12-20T09:00";
      expect(publishChecklist(draft, kind).find((i) => i.label === "End date set")!.ok).toBe(true);
    }
  });

  it("custom shows the validation message for a missing end date", () => {
    const items = publishChecklist(emptyDraft(), "custom");
    expect(items.find((i) => i.label === "End date is required.")).toEqual({
      label: "End date is required.",
      ok: false,
      section: "when"
    });
  });

  it("promo: image or title counts", () => {
    const draft = draftForTemplate("promo");
    expect(byLabel(publishChecklist(draft, "promo"))["Image or title added"]).toBe(false);
    draft.blocks[0].props = { text: { default: "Hi" } };
    expect(byLabel(publishChecklist(draft, "promo"))["Image or title added"]).toBe(true);
  });

  it("match: lists its items without duplicate validation messages", () => {
    const draft = draftForTemplate("match");
    const items = publishChecklist(draft, "match");
    expect(items.map((i) => i.label)).toEqual([
      "Name set",
      "Teams set",
      "Kickoff set",
      "Show results until set",
      "Rules added",
      "Start date set"
    ]);
    expect(items.find((i) => i.label === "Teams set")!.ok).toBe(true);
    expect(items.filter((i) => !i.ok)).toHaveLength(5);
    const filled: EditorDraft = {
      ...draft,
      title: "Derby",
      startsAt: "2026-11-20T10:00",
      votingClosesAt: "2026-11-25T18:00",
      displayUntil: "2026-12-01T00:00",
      rulesText: "Rules"
    };
    expect(publishChecklist(filled, "match").every((i) => i.ok)).toBe(true);
  });

  it("appends uncovered validation messages once", () => {
    const draft = draftForTemplate("promo");
    draft.title = "x".repeat(130);
    draft.startsAt = "2026-12-14T09:00";
    draft.displayUntil = "2026-12-13T09:00";
    draft.frequency = { mode: "every_n_hours", n: "", maxImpressions: "" };
    const items = publishChecklist(draft, "promo");
    const extras = items.filter((i) => i.label.endsWith("."));
    expect(extras.map((i) => i.label)).toEqual([
      "Title must be 120 characters or fewer.",
      "Display end must be after the start date.",
      "Frequency n must be a whole number from 1 to 10000."
    ]);
    expect(extras.map((i) => i.section)).toEqual(["name", "when", "who"]);
    expect(extras.every((i) => !i.ok)).toBe(true);
  });

  it("custom keeps name and start and adds messages", () => {
    const items = publishChecklist(emptyDraft(), "custom");
    expect(items.map((i) => i.label).slice(0, 2)).toEqual(["Name set", "Start date set"]);
  });
});

describe("publishSummary", () => {
  it("describes everyone, start and frequency", () => {
    const draft = { ...emptyDraft(), startsAt: "2026-12-14T09:00", frequency: { mode: "daily" as const, n: "", maxImpressions: "" } };
    expect(publishSummary(draft)).toBe("Shows to everyone, from 14 Dec 09:00, once a day.");
  });

  it("handles missing start, platform and languages", () => {
    const draft = {
      ...emptyDraft(),
      audience: { platforms: ["ios" as const], locales: "en, fr" },
      frequency: { mode: "until_voted" as const, n: "", maxImpressions: "" }
    };
    expect(publishSummary(draft)).toBe(
      "Shows to iPhone only, in English and French, as soon as it's published, on every app open until they vote."
    );
    expect(publishSummary({ ...draft, audience: { platforms: ["android"], locales: "" } })).toContain("Android only");
  });

  it("words every frequency mode", () => {
    const base = emptyDraft();
    const words = (mode: EditorDraft["frequency"]["mode"], n = "") =>
      publishSummary({ ...base, frequency: { mode, n, maxImpressions: "" } });
    expect(words("once")).toMatch(/, once\.$/);
    expect(words("until_dismissed")).toMatch(/until closed\.$/);
    expect(words("every_n_opens", "3")).toMatch(/every 3 app opens\.$/);
    expect(words("every_n_hours", "6")).toMatch(/every 6 hours\.$/);
  });
});
