// Decides which simple form (if any) can represent a set of blocks. Pure.
import type { Block, BlockType } from "../eventModal";

export type EventKind = "image" | "promo" | "match" | "custom";

const MATCH_TYPES: readonly BlockType[] = [
  "image",
  "heading",
  "text",
  "countdown",
  "vote",
  "results",
  "winner",
  "rules_link"
];
const PROMO_TYPES: readonly BlockType[] = ["image", "heading", "text", "copy_code", "button"];

function onlyTypesAtMostOnce(blocks: Block[], allowed: readonly BlockType[]): boolean {
  const seen = new Set<BlockType>();
  for (const block of blocks) {
    if (!allowed.includes(block.type) || seen.has(block.type)) return false;
    seen.add(block.type);
  }
  return true;
}

const STANDARD_OPTION_IDS = ["home", "draw", "away"];

/** The match form only understands an exact-score vote or a home/draw/away choice. */
function isMatchVote(vote: Block): boolean {
  if (vote.props.questionType === "exact_score") return true;
  if (vote.props.questionType !== "choice" || !Array.isArray(vote.props.options)) return false;
  const ids = vote.props.options.map((option) => (option as { id?: unknown } | null)?.id);
  return ids.length === STANDARD_OPTION_IDS.length && ids.every((id, index) => id === STANDARD_OPTION_IDS[index]);
}

export function detectKind(blocks: Block[]): EventKind {
  if (blocks.length === 1 && blocks[0].type === "image") return "image";
  const votes = blocks.filter((block) => block.type === "vote");
  if (votes.length > 0) {
    if (!onlyTypesAtMostOnce(blocks, MATCH_TYPES) || !isMatchVote(votes[0])) return "custom";
    // The form treats a text block as the prize, which is only shown before voting closes.
    const text = blocks.find((block) => block.type === "text");
    if (text && !text.visibleIn.includes("live_unvoted")) return "custom";
    return "match";
  }
  return onlyTypesAtMostOnce(blocks, PROMO_TYPES) ? "promo" : "custom";
}

/**
 * Like detectKind, but an event created from a template keeps its kind while its blocks are still ambiguous
 * (an Image-only draft saved before any image is added has no blocks and would reopen as Promo).
 */
export function resolveKind(blocks: Block[], hint: EventKind | null): EventKind {
  const detected = detectKind(blocks);
  if (hint === "image" && (blocks.length === 0 || (blocks.length === 1 && blocks[0].type === "image"))) return "image";
  if (hint === "promo" && (detected === "image" || detected === "promo")) return "promo";
  return detected;
}
