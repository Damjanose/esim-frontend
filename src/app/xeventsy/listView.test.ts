import { describe, expect, it } from "vitest";
import { newBlock, type Block, type EventModalRecord } from "./eventModal";
import {
  filterCounts,
  firstImage,
  frequencyLabel,
  kindLabel,
  matchesFilter,
  scheduleLabel
} from "./listView";

function record(patch: Partial<EventModalRecord> = {}): EventModalRecord {
  return {
    id: "a",
    title: "T",
    status: "published",
    timeState: "live",
    stats: { shown: 0, dismissed: 0, cta_clicked: 0 },
    startsAt: null,
    votingClosesAt: null,
    displayUntil: null,
    resultsAt: null,
    priority: 0,
    presentation: "modal",
    audience: {},
    frequency: { mode: "daily" },
    requiredSchemaVersion: 1,
    blocks: [],
    rulesText: null,
    winnerVisibility: "public",
    resolution: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...patch
  };
}

const NOW = new Date(2026, 5, 10, 12, 0);
const iso = (y: number, m: number, d: number, h = 9, min = 0) => new Date(y, m, d, h, min).toISOString();

describe("frequencyLabel", () => {
  it("words each mode", () => {
    expect(frequencyLabel("once")).toBe("Once");
    expect(frequencyLabel("daily")).toBe("Once a day");
    expect(frequencyLabel("until_voted")).toBe("Until they vote");
    expect(frequencyLabel("until_dismissed")).toBe("Until closed");
    expect(frequencyLabel("every_n_opens", 3)).toBe("Every 3 app opens");
    expect(frequencyLabel("every_n_hours", 6)).toBe("Every 6 hours");
    expect(frequencyLabel("every_n_opens")).toBe("Every few app opens");
    expect(frequencyLabel("every_n_opens", 1)).toBe("Every app open");
    expect(frequencyLabel("every_n_hours", 1)).toBe("Every hour");
  });
});

describe("scheduleLabel", () => {
  it("scheduled shows the start", () => {
    const r = record({ timeState: "scheduled", startsAt: iso(2026, 5, 20, 18, 30) });
    expect(scheduleLabel(r, NOW)).toBe("Starts 20 Jun 18:30");
  });
  it("live with a future voting close shows voting closes", () => {
    const r = record({ votingClosesAt: iso(2026, 5, 12, 20, 0), displayUntil: iso(2026, 5, 30) });
    expect(scheduleLabel(r, NOW)).toBe("Voting closes 12 Jun 20:00");
  });
  it("live with a past voting close falls back to the end date", () => {
    const r = record({ votingClosesAt: iso(2026, 5, 9), displayUntil: iso(2026, 5, 30, 8, 5) });
    expect(scheduleLabel(r, NOW)).toBe("Ends 30 Jun 08:05");
  });
  it("no end date", () => {
    expect(scheduleLabel(record(), NOW)).toBe("No end date");
    expect(scheduleLabel(record({ timeState: "draft" }), NOW)).toBe("No end date");
  });
});

describe("kindLabel", () => {
  it("names each kind", () => {
    expect(kindLabel("image")).toBe("Image only");
    expect(kindLabel("promo")).toBe("Promo");
    expect(kindLabel("match")).toBe("Match giveaway");
    expect(kindLabel("custom")).toBe("Custom");
  });
});

describe("filters", () => {
  const records = [
    record({ id: "1", timeState: "live" }),
    record({ id: "2", timeState: "scheduled" }),
    record({ id: "3", timeState: "draft", status: "draft" }),
    record({ id: "4", timeState: "closed" }),
    record({ id: "5", timeState: "resolved" }),
    record({ id: "6", timeState: "ended" }),
    record({ id: "7", timeState: "archived", status: "archived" })
  ];
  it("counts", () => {
    expect(filterCounts(records)).toEqual({ all: 7, live: 3, scheduled: 1, draft: 1, ended: 2 });
  });
  it("matches", () => {
    // Closed and resolved events are still shown in the app, so they stay under Live.
    expect(records.filter((r) => matchesFilter(r, "live")).map((r) => r.id)).toEqual(["1", "4", "5"]);
    expect(records.filter((r) => matchesFilter(r, "ended")).map((r) => r.id)).toEqual(["6", "7"]);
    expect(records.filter((r) => matchesFilter(r, "all"))).toHaveLength(7);
    expect(records.filter((r) => matchesFilter(r, "draft")).map((r) => r.id)).toEqual(["3"]);
  });
});

describe("firstImage", () => {
  it("returns the first image block's id and url", () => {
    const image: Block = { ...newBlock("image", []), props: { imageId: "abc", url: "" } };
    const text = newBlock("text", ["x"]);
    expect(firstImage([text, image])).toEqual({ imageId: "abc", url: "" });
    expect(firstImage([text])).toBeNull();
  });
});
