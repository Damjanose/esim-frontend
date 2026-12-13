import { describe, expect, it } from "vitest";
import { draftForTemplate, VOTE_FLOW_PHASES } from "../templates";
import { applyMatchForm, readMatchForm, type MatchForm } from "./matchForm";

const cover = { imageId: "", url: "https://x.test/cover.png", alt: "" };

function template() {
  const blocks = draftForTemplate("match").blocks;
  // The template has no cover yet, so give it one for lossless round trips.
  blocks[0].props = { url: cover.url, alt: { default: "" } };
  return blocks;
}

describe("match form", () => {
  it("reads the template", () => {
    expect(readMatchForm(template())).toEqual({
      home: "Home",
      away: "Away",
      questionType: "exact_score",
      headline: "Guess the result",
      prize: "",
      points: 1,
      cover
    });
  });

  it("round-trips the template", () => {
    const blocks = template();
    expect(applyMatchForm(blocks, readMatchForm(blocks))).toEqual(blocks);
  });

  it("names teams on an exact-score vote", () => {
    const form: MatchForm = { ...readMatchForm(template()), home: "Arsenal", away: "Spurs", points: 3.7 };
    const vote = applyMatchForm(template(), form).find((b) => b.type === "vote")!;
    expect(vote.props.homeLabel).toEqual({ default: "Arsenal" });
    expect(vote.props.awayLabel).toEqual({ default: "Spurs" });
    expect(vote.props.points).toBe(3);
    expect(applyMatchForm(template(), { ...form, points: 0 }).find((b) => b.type === "vote")!.props.points).toBe(1);
  });

  it("switches to choice and back", () => {
    const base = readMatchForm(template());
    const asChoice = applyMatchForm(template(), { ...base, home: "Arsenal", away: "Spurs", questionType: "choice" });
    const vote = asChoice.find((b) => b.type === "vote")!;
    expect(vote.props.questionType).toBe("choice");
    expect(vote.props.options).toEqual([
      { id: "home", label: { default: "Arsenal" } },
      { id: "draw", label: { default: "Draw" } },
      { id: "away", label: { default: "Spurs" } }
    ]);
    expect(vote.props).not.toHaveProperty("homeLabel");
    expect(vote.props.question).toEqual({ default: "Who will win?" });
    const read = readMatchForm(asChoice);
    expect(read).toMatchObject({ home: "Arsenal", away: "Spurs", questionType: "choice" });

    const back = applyMatchForm(asChoice, { ...read, questionType: "exact_score" });
    const backVote = back.find((b) => b.type === "vote")!;
    expect(backVote.props).not.toHaveProperty("options");
    expect(backVote.props.homeLabel).toEqual({ default: "Arsenal" });
    expect(backVote.props.question).toEqual({ default: "Guess the exact score" });
  });

  it("keeps existing standard option ids and the draw label", () => {
    const asChoice = applyMatchForm(template(), { ...readMatchForm(template()), questionType: "choice" });
    const vote = asChoice.find((b) => b.type === "vote")!;
    (vote.props.options as Array<{ label: unknown }>)[1].label = { default: "Tie", translations: { fr: "Nul" } };
    const next = applyMatchForm(asChoice, { ...readMatchForm(asChoice), home: "A" });
    const options = next.find((b) => b.type === "vote")!.props.options as Array<{ id: string; label: unknown }>;
    expect(options.map((o) => o.id)).toEqual(["home", "draw", "away"]);
    expect(options[1].label).toEqual({ default: "Tie", translations: { fr: "Nul" } });
    expect(options[0].label).toEqual({ default: "A" });
  });

  it("prize is a text block right after the heading, removed when emptied", () => {
    const withPrize = applyMatchForm(template(), { ...readMatchForm(template()), prize: "A shirt" });
    expect(withPrize.map((b) => b.type)).toEqual([
      "image", "heading", "text", "countdown", "vote", "results", "winner", "rules_link"
    ]);
    expect(withPrize[2].visibleIn).toEqual(["live_unvoted", "live_voted"]);
    expect(withPrize[2].props.text).toEqual({ default: "A shirt" });
    const removed = applyMatchForm(withPrize, { ...readMatchForm(withPrize), prize: "" });
    expect(removed.map((b) => b.type)).not.toContain("text");
  });

  it("cover is created with the vote flow phases and removed when empty", () => {
    const blocks = draftForTemplate("match").blocks.filter((b) => b.type !== "image");
    const added = applyMatchForm(blocks, { ...readMatchForm(blocks), cover });
    expect(added[0].type).toBe("image");
    expect(added[0].visibleIn).toEqual(VOTE_FLOW_PHASES);
    const removed = applyMatchForm(added, { ...readMatchForm(added), cover: { imageId: "", url: "", alt: "" } });
    expect(removed.map((b) => b.type)).not.toContain("image");
  });

  it("does not create missing structure, only the vote and what the form fills in", () => {
    const form: MatchForm = {
      home: "A", away: "B", questionType: "exact_score", headline: "", prize: "", points: 1,
      cover: { imageId: "", url: "", alt: "" }
    };
    expect(applyMatchForm([], form).map((b) => b.type)).toEqual(["vote"]);
    const withHeadline = applyMatchForm([], { ...form, headline: "H" });
    expect(withHeadline.map((b) => b.type)).toEqual(["heading", "vote"]);
    expect(withHeadline[0].visibleIn).toEqual(VOTE_FLOW_PHASES);
  });

  it("never replaces existing option ids, only labels", () => {
    const blocks = template();
    const vote = blocks.find((b) => b.type === "vote")!;
    vote.props = {
      ...vote.props,
      questionType: "choice",
      options: [{ id: "home", label: { default: "x" } }, { id: "draw", label: { default: "Draw" } }, { id: "away", label: { default: "y" } }]
    };
    const next = applyMatchForm(blocks, { ...readMatchForm(blocks), home: "A", away: "B" });
    const options = next.find((b) => b.type === "vote")!.props.options as Array<{ id: string; label: unknown }>;
    expect(options.map((o) => o.id)).toEqual(["home", "draw", "away"]);
    expect(options.map((o) => o.label)).toEqual([{ default: "A" }, { default: "Draw" }, { default: "B" }]);
  });

  it("omits empty team labels on exact score and falls back to Home/Away on choice", () => {
    const base = readMatchForm(template());
    const exact = applyMatchForm(template(), { ...base, home: "  ", away: "" }).find((b) => b.type === "vote")!;
    expect(exact.props).not.toHaveProperty("homeLabel");
    expect(exact.props).not.toHaveProperty("awayLabel");
    const choice = applyMatchForm(template(), { ...base, home: "", away: "", questionType: "choice" }).find((b) => b.type === "vote")!;
    expect(choice.props.options).toEqual([
      { id: "home", label: { default: "Home" } },
      { id: "draw", label: { default: "Draw" } },
      { id: "away", label: { default: "Away" } }
    ]);
  });

  it("clamps points to a whole number from 1 to 100", () => {
    const pointsOf = (points: number) =>
      applyMatchForm(template(), { ...readMatchForm(template()), points }).find((b) => b.type === "vote")!.props.points;
    expect(pointsOf(0)).toBe(1);
    expect(pointsOf(-4)).toBe(1);
    expect(pointsOf(7.9)).toBe(7);
    expect(pointsOf(500)).toBe(100);
    expect(pointsOf(Number.NaN)).toBe(1);
  });

  it("repoints results and does not mutate the input", () => {
    const blocks = template();
    blocks.find((b) => b.type === "results")!.props = { voteBlockId: "stale" };
    const snapshot = JSON.stringify(blocks);
    const next = applyMatchForm(blocks, readMatchForm(blocks));
    expect(JSON.stringify(blocks)).toBe(snapshot);
    expect(next.find((b) => b.type === "results")!.props.voteBlockId).toBe("vote-1");
  });
});
