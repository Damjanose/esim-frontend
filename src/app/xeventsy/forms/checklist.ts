// Publish checklist and one-line summary for the simple editor. Pure.
import { LOCALES, fromLocalInput, textOf, validateDraft, type EditorDraft } from "../eventModal";
import { findBlock } from "./blockOps";
import type { EventKind } from "./kind";
import { readImageForm } from "./imageForm";
import { readMatchForm } from "./matchForm";

export type ChecklistItem = {
  label: string;
  ok: boolean;
  section: "name" | "content" | "when" | "rules" | "who";
};

const NAME = "Name set";
const START = "Start date set";

// validateDraft messages that an item already covers.
const END = "End date set";
const RESULTS_UNTIL = "Show results until set";
const COVERED_BY: Record<string, string[]> = {
  "Title is required.": [NAME],
  "Start date is required.": [START],
  "End date is required.": [END, RESULTS_UNTIL],
  "Vote modals need a voting close date.": ["Kickoff set"],
  "Vote modals need rules text.": ["Rules added"]
};

function hasImageSource(draft: EditorDraft): boolean {
  const image = readImageForm(draft.blocks);
  return image.imageId.trim() !== "" || image.url.trim() !== "";
}

function sectionFor(message: string): ChecklistItem["section"] {
  if (/title/i.test(message)) return "name";
  if (/rules/i.test(message)) return "rules";
  if (/frequency/i.test(message)) return "who";
  if (/date|voting|display/i.test(message)) return "when";
  return "content";
}

export function publishChecklist(draft: EditorDraft, kind: EventKind): ChecklistItem[] {
  const name: ChecklistItem = { label: NAME, ok: draft.title.trim() !== "", section: "name" };
  const start: ChecklistItem = {
    label: START,
    ok: fromLocalInput(draft.startsAt) !== null,
    section: "when"
  };

  const end: ChecklistItem = { label: END, ok: fromLocalInput(draft.displayUntil) !== null, section: "when" };

  let items: ChecklistItem[];
  if (kind === "image") {
    items = [name, { label: "Image added", ok: hasImageSource(draft), section: "content" }, start, end];
  } else if (kind === "promo") {
    const title = textOf(findBlock(draft.blocks, "heading")?.props.text).trim();
    items = [
      name,
      { label: "Image or title added", ok: hasImageSource(draft) || title !== "", section: "content" },
      start,
      end
    ];
  } else if (kind === "match") {
    const match = readMatchForm(draft.blocks);
    items = [
      name,
      { label: "Teams set", ok: match.home.trim() !== "" && match.away.trim() !== "", section: "content" },
      { label: "Kickoff set", ok: fromLocalInput(draft.votingClosesAt) !== null, section: "when" },
      { label: RESULTS_UNTIL, ok: fromLocalInput(draft.displayUntil) !== null, section: "when" },
      { label: "Rules added", ok: draft.rulesText.trim() !== "", section: "rules" },
      start
    ];
  } else {
    items = [name, start];
  }

  const labels = new Set(items.map((item) => item.label));
  for (const message of validateDraft(draft)) {
    const covering = COVERED_BY[message];
    if (covering !== undefined && covering.some((label) => labels.has(label))) continue;
    if (labels.has(message)) continue;
    labels.add(message);
    items.push({ label: message, ok: false, section: sectionFor(message) });
  }
  return items;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatStart(local: string): string | null {
  if (!local) return null;
  const date = new Date(local);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function audienceWords(draft: EditorDraft): string {
  const platforms = draft.audience.platforms;
  let who = "everyone";
  if (platforms.length === 1) who = platforms[0] === "ios" ? "iPhone only" : "Android only";
  const codes = draft.audience.locales
    .split(",")
    .map((code) => code.trim().toLowerCase())
    .filter((code) => code !== "");
  if (codes.length === 0) return who;
  const names = codes.map((code) => LOCALES.find((locale) => locale.code === code)?.label ?? code);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
  return `${who}, in ${list}`;
}

function frequencyWords(draft: EditorDraft): string {
  const n = draft.frequency.n.trim();
  switch (draft.frequency.mode) {
    case "once":
      return "once";
    case "daily":
      return "once a day";
    case "until_voted":
      return "on every app open until they vote";
    case "until_dismissed":
      return "on every app open until closed";
    case "every_n_opens":
      return Number(n) === 1 ? "on every app open" : `every ${n === "" ? "few" : n} app opens`;
    case "every_n_hours":
      return Number(n) === 1 ? "every hour" : `every ${n === "" ? "few" : n} hours`;
  }
}

export function publishSummary(draft: EditorDraft): string {
  const start = formatStart(draft.startsAt);
  return `Shows to ${audienceWords(draft)}, ${start ? `from ${start}` : "as soon as it's published"}, ${frequencyWords(draft)}.`;
}
