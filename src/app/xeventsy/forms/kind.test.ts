import { describe, expect, it } from "vitest";
import { emptyDraft, newBlock, type Block, type BlockType } from "../eventModal";
import { draftForTemplate } from "../templates";
import { detectKind, resolveKind } from "./kind";

function blocksOf(...types: BlockType[]): Block[] {
  const blocks: Block[] = [];
  for (const type of types) blocks.push(newBlock(type, blocks.map((b) => b.id)));
  return blocks;
}

describe("detectKind", () => {
  it("detects every template", () => {
    expect(detectKind(draftForTemplate("image").blocks)).toBe("image");
    expect(detectKind(draftForTemplate("promo").blocks)).toBe("promo");
    expect(detectKind(draftForTemplate("match").blocks)).toBe("match");
    expect(detectKind(emptyDraft().blocks)).toBe("promo");
  });

  it("a single image is image, image plus text is promo", () => {
    expect(detectKind(blocksOf("image"))).toBe("image");
    expect(detectKind(blocksOf("image", "text"))).toBe("promo");
  });

  it("a full promo with code and button is promo", () => {
    expect(detectKind(blocksOf("image", "heading", "text", "copy_code", "button"))).toBe("promo");
  });

  it("two buttons, a divider or a countdown without a vote is custom", () => {
    expect(detectKind(blocksOf("heading", "button", "button"))).toBe("custom");
    expect(detectKind(blocksOf("heading", "divider"))).toBe("custom");
    expect(detectKind(blocksOf("heading", "countdown"))).toBe("custom");
  });

  it("match needs exactly one vote and only match block types", () => {
    expect(detectKind(blocksOf("vote"))).toBe("custom");
    expect(detectKind(draftForTemplate("match").blocks)).toBe("match");
    expect(detectKind(blocksOf("vote", "vote"))).toBe("custom");
    expect(detectKind(blocksOf("vote", "button"))).toBe("custom");
    expect(detectKind(blocksOf("vote", "heading", "heading"))).toBe("custom");
  });
});

describe("detectKind vote shapes", () => {
  const withVote = (props: Record<string, unknown>): Block[] => [{ ...newBlock("vote", []), props }];
  const std = [{ id: "home" }, { id: "draw" }, { id: "away" }];

  it("exact_score and standard choice are match", () => {
    expect(detectKind(withVote({ questionType: "exact_score" }))).toBe("match");
    expect(detectKind(withVote({ questionType: "choice", options: std }))).toBe("match");
  });

  it("number type, other option ids or a different order are custom", () => {
    expect(detectKind(withVote({ questionType: "number" }))).toBe("custom");
    expect(detectKind(withVote({ questionType: "choice", options: [{ id: "a" }, { id: "b" }] }))).toBe("custom");
    expect(detectKind(withVote({ questionType: "choice", options: [std[2], std[1], std[0]] }))).toBe("custom");
    expect(detectKind(withVote({ questionType: "choice" }))).toBe("custom");
  });

  it("a text block not shown to unvoted viewers is custom", () => {
    const blocks = draftForTemplate("match").blocks;
    const text = { ...newBlock("text", blocks.map((b) => b.id)), visibleIn: ["resolved_won" as const] };
    expect(detectKind([...blocks, text])).toBe("custom");
    const prize = { ...text, visibleIn: ["live_unvoted" as const, "live_voted" as const] };
    expect(detectKind([...blocks, prize])).toBe("match");
  });
});

describe("resolveKind", () => {
  const image = blocksOf("image");
  it("image hint keeps empty or single-image blocks as image", () => {
    expect(resolveKind([], "image")).toBe("image");
    expect(resolveKind(image, "image")).toBe("image");
    expect(resolveKind(blocksOf("image", "text"), "image")).toBe("promo");
  });
  it("promo hint keeps a lone image as promo", () => {
    expect(resolveKind(image, "promo")).toBe("promo");
    expect(resolveKind([], "promo")).toBe("promo");
    expect(resolveKind(blocksOf("heading", "divider"), "promo")).toBe("custom");
  });
  it("otherwise detects", () => {
    expect(resolveKind(image, null)).toBe("image");
    expect(resolveKind([], null)).toBe("promo");
    expect(resolveKind(draftForTemplate("match").blocks, "image")).toBe("match");
    expect(resolveKind(image, "match")).toBe("image");
  });
});
