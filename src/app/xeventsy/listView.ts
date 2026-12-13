// Pure helpers for the /xeventsy list page.
import type { Block, EventModalRecord, Frequency } from "./eventModal";
import type { EventKind } from "./forms/kind";

export type ListFilter = "all" | "live" | "scheduled" | "draft" | "ended";

export const LIST_FILTERS: Array<{ id: ListFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "scheduled", label: "Scheduled" },
  { id: "draft", label: "Drafts" },
  { id: "ended", label: "Ended" }
];

// Closed and resolved events are still shown in the app, so they count as live.
const LIVE_STATES = ["live", "closed", "resolved"];
const ENDED_STATES = ["ended", "archived"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function frequencyLabel(mode: Frequency["mode"], n?: number): string {
  switch (mode) {
    case "once":
      return "Once";
    case "daily":
      return "Once a day";
    case "until_voted":
      return "Until they vote";
    case "until_dismissed":
      return "Until closed";
    case "every_n_opens":
      return Number(n) === 1 ? "Every app open" : `Every ${n ? n : "few"} app opens`;
    case "every_n_hours":
      return Number(n) === 1 ? "Every hour" : `Every ${n ? n : "few"} hours`;
  }
}

function formatWhen(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function scheduleLabel(record: EventModalRecord, now: Date): string {
  if (record.timeState === "scheduled") {
    const start = formatWhen(record.startsAt);
    if (start) return `Starts ${start}`;
  }
  if (record.timeState === "live" && record.votingClosesAt) {
    const closes = new Date(record.votingClosesAt);
    const text = formatWhen(record.votingClosesAt);
    if (text && closes.getTime() > now.getTime()) return `Voting closes ${text}`;
  }
  const end = formatWhen(record.displayUntil);
  return end ? `Ends ${end}` : "No end date";
}

export function kindLabel(kind: EventKind): string {
  switch (kind) {
    case "image":
      return "Image only";
    case "promo":
      return "Promo";
    case "match":
      return "Match giveaway";
    case "custom":
      return "Custom";
  }
}

export function matchesFilter(record: EventModalRecord, filter: ListFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "live":
      return LIVE_STATES.includes(record.timeState);
    case "scheduled":
      return record.timeState === "scheduled";
    case "draft":
      return record.timeState === "draft";
    case "ended":
      return ENDED_STATES.includes(record.timeState);
  }
}

export function filterCounts(records: EventModalRecord[]): Record<ListFilter, number> {
  const counts: Record<ListFilter, number> = { all: 0, live: 0, scheduled: 0, draft: 0, ended: 0 };
  for (const filter of Object.keys(counts) as ListFilter[]) {
    counts[filter] = records.filter((record) => matchesFilter(record, filter)).length;
  }
  return counts;
}

export function firstImage(blocks: Block[]): { imageId: string; url: string } | null {
  const block = blocks.find((b) => b.type === "image");
  if (!block) return null;
  return {
    imageId: typeof block.props.imageId === "string" ? block.props.imageId : "",
    url: typeof block.props.url === "string" ? block.props.url : ""
  };
}
