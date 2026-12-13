import { describe, expect, it } from "vitest";
import { newBlock, type Block } from "../eventModal";
import { applyImageForm, readImageForm } from "./imageForm";

const empty = { imageId: "", url: "", alt: "" };

describe("readImageForm", () => {
  it("returns empty defaults without an image block", () => {
    expect(readImageForm([])).toEqual(empty);
  });

  it("reads the first image block", () => {
    const image: Block = {
      ...newBlock("image", []),
      props: { imageId: "img-1", alt: { default: "Poster", translations: { fr: "Affiche" } } }
    };
    expect(readImageForm([image])).toEqual({ imageId: "img-1", url: "", alt: "Poster" });
  });
});

describe("applyImageForm", () => {
  it("creates an image at index 0 with the given phases", () => {
    const heading = newBlock("heading", []);
    const next = applyImageForm([heading], { ...empty, url: "https://x.test/a.png" }, ["live_voted"]);
    expect(next.map((b) => b.type)).toEqual(["image", "heading"]);
    expect(next[0].visibleIn).toEqual(["live_voted"]);
    expect(next[0].props.url).toBe("https://x.test/a.png");
  });

  it("imageId wins over url", () => {
    const next = applyImageForm([], { imageId: "img-1", url: "https://x.test/a.png", alt: "" });
    expect(next[0].props.imageId).toBe("img-1");
    expect(next[0].props).not.toHaveProperty("url");
  });

  it("updates in place, keeping id and translations when alt is unchanged", () => {
    const image: Block = {
      ...newBlock("image", []),
      props: { url: "https://x.test/a.png", alt: { default: "Poster", translations: { fr: "Affiche" } } }
    };
    const same = applyImageForm([image], readImageForm([image]));
    expect(same).toEqual([image]);
    const changed = applyImageForm([image], { imageId: "", url: "https://x.test/b.png", alt: "Poster 2" });
    expect(changed[0].id).toBe(image.id);
    expect(changed[0].props.url).toBe("https://x.test/b.png");
    expect(changed[0].props.alt).toEqual({ default: "Poster 2", translations: { fr: "Affiche" } });
  });

  it("removes the block when everything is empty, and does not mutate", () => {
    const image: Block = { ...newBlock("image", []), props: { url: "https://x.test/a.png" } };
    const input = [image];
    const snapshot = JSON.stringify(input);
    expect(applyImageForm(input, empty)).toEqual([]);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("keeps the block when only alt is set", () => {
    const next = applyImageForm([], { ...empty, alt: "Only alt" });
    expect(next).toHaveLength(1);
    expect(next[0].props.alt).toEqual({ default: "Only alt" });
  });
});
