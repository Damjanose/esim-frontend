// Match giveaway form: teams, question type, headline, prize, points and cover. Pure.
import { newBlock, textOf, setTextDefault, type Block, type BlockType, type Phase } from "../eventModal";
import { withTextProp } from "../editor/blocks";
import { VOTE_FLOW_PHASES } from "../templates";
import { applyImageForm, readImageForm, type ImageForm } from "./imageForm";
import { findBlock, idsOf, insertInOrder, removeFirstOfType, replaceBlock } from "./blockOps";

export type MatchForm = {
  home: string;
  away: string;
  questionType: "exact_score" | "choice";
  headline: string;
  prize: string;
  points: number;
  cover: ImageForm;
};

const ORDER: readonly BlockType[] = [
  "image",
  "heading",
  "text",
  "countdown",
  "vote",
  "results",
  "winner",
  "rules_link"
];
const PRIZE_PHASES: Phase[] = ["live_unvoted", "live_voted"];
const EXACT_QUESTION = "Guess the exact score";
const CHOICE_QUESTION = "Who will win?";
const DRAW_LABEL = "Draw";

function optionLabel(options: unknown, id: string): string {
  if (!Array.isArray(options)) return "";
  const option = options.find((item) => (item as { id?: unknown } | null)?.id === id) as
    | { label?: unknown }
    | undefined;
  return textOf(option?.label);
}

export function readMatchForm(blocks: Block[]): MatchForm {
  const vote = findBlock(blocks, "vote");
  const props = vote?.props ?? {};
  const questionType = props.questionType === "choice" ? "choice" : "exact_score";
  const points = typeof props.points === "number" && Number.isFinite(props.points) ? props.points : 1;
  return {
    home: questionType === "choice" ? optionLabel(props.options, "home") : textOf(props.homeLabel),
    away: questionType === "choice" ? optionLabel(props.options, "away") : textOf(props.awayLabel),
    questionType,
    headline: textOf(findBlock(blocks, "heading")?.props.text),
    prize: textOf(findBlock(blocks, "text")?.props.text),
    points,
    cover: readImageForm(blocks)
  };
}

function normalizePoints(points: number): number {
  return Number.isFinite(points) ? Math.min(100, Math.max(1, Math.floor(points))) : 1;
}

function buildOptions(oldOptions: unknown, form: MatchForm): Array<Record<string, unknown>> {
  const home = form.home.trim() === "" ? "Home" : form.home;
  const away = form.away.trim() === "" ? "Away" : form.away;
  if (Array.isArray(oldOptions) && oldOptions.length > 0) {
    // Existing option ids are never replaced, only the team labels change.
    return oldOptions.map((raw) => {
      const option = raw as Record<string, unknown>;
      if (option.id === "home") return { ...option, label: setTextDefault(option.label, home) };
      if (option.id === "away") return { ...option, label: setTextDefault(option.label, away) };
      return option;
    });
  }
  return [
    { id: "home", label: { default: home } },
    { id: "draw", label: { default: DRAW_LABEL } },
    { id: "away", label: { default: away } }
  ];
}

function buildVoteProps(base: Record<string, unknown> | null, form: MatchForm): Record<string, unknown> {
  const { homeLabel: oldHome, awayLabel: oldAway, options: oldOptions, ...rest } = base ?? {};
  const previousType = base ? (base.questionType === "choice" ? "choice" : "exact_score") : form.questionType;
  const props: Record<string, unknown> = { ...rest, questionType: form.questionType, points: normalizePoints(form.points) };

  const defaultFor = (type: string) => (type === "choice" ? CHOICE_QUESTION : EXACT_QUESTION);
  if (base === null || props.question === undefined) {
    props.question = { default: defaultFor(form.questionType) };
  } else if (previousType !== form.questionType && textOf(props.question) === defaultFor(previousType)) {
    props.question = { default: defaultFor(form.questionType) };
  }

  if (form.questionType === "exact_score") {
    // The backend rejects empty text, so an empty team name leaves the label out.
    if (form.home.trim() !== "") props.homeLabel = setTextDefault(oldHome, form.home);
    if (form.away.trim() !== "") props.awayLabel = setTextDefault(oldAway, form.away);
  } else {
    props.options = buildOptions(oldOptions, form);
  }
  return props;
}

export function applyMatchForm(blocks: Block[], form: MatchForm): Block[] {
  let next = blocks;

  const fresh = (type: BlockType, patch: Partial<Block> = {}): Block => ({
    ...newBlock(type, idsOf(next)),
    ...patch
  });

  // Headline: updated when there is one; only created once the admin types something.
  const heading = findBlock(next, "heading");
  if (heading) {
    if (textOf(heading.props.text) !== form.headline) {
      next = replaceBlock(next, heading.id, { ...heading, props: withTextProp(heading.props, "text", form.headline) });
    }
  } else if (form.headline.trim() !== "") {
    const block = fresh("heading", { visibleIn: [...VOTE_FLOW_PHASES] });
    next = insertInOrder(next, { ...block, props: withTextProp(block.props, "text", form.headline) }, ORDER);
  }

  // Prize text, right after the heading.
  const prizeBlock = findBlock(next, "text");
  if (form.prize.trim() === "") {
    next = removeFirstOfType(next, "text");
  } else if (prizeBlock) {
    if (textOf(prizeBlock.props.text) !== form.prize) {
      next = replaceBlock(next, prizeBlock.id, {
        ...prizeBlock,
        props: withTextProp(prizeBlock.props, "text", form.prize)
      });
    }
  } else {
    const block = fresh("text", { visibleIn: [...PRIZE_PHASES] });
    next = insertInOrder(next, { ...block, props: withTextProp(block.props, "text", form.prize) }, ORDER);
  }

  const existingVote = findBlock(next, "vote") ?? null;
  const voteBase = existingVote ?? fresh("vote");
  const vote: Block = { ...voteBase, props: buildVoteProps(existingVote?.props ?? null, form) };
  next = existingVote ? replaceBlock(next, existingVote.id, vote) : insertInOrder(next, vote, ORDER);

  const results = findBlock(next, "results");
  if (results && results.props.voteBlockId !== vote.id) {
    next = replaceBlock(next, results.id, { ...results, props: { ...results.props, voteBlockId: vote.id } });
  }

  return applyImageForm(next, form.cover, [...VOTE_FLOW_PHASES]);
}
