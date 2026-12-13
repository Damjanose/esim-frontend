import { describe, expect, it } from "vitest";
import { newBlock, type Block } from "../eventModal";
import { draftForTemplate } from "../templates";
import { applyPromoForm, readPromoForm, type PromoForm } from "./promoForm";

const blank: PromoForm = {
  image: { imageId: "", url: "", alt: "" },
  title: "",
  text: "",
  code: null,
  button: null
};

function fullPromo(): Block[] {
  return [
    { id: "image-1", type: "image", visibleIn: ["live"], props: { url: "https://x.test/a.png", alt: { default: "Offer" } } },
    { id: "heading-1", type: "heading", visibleIn: ["live"], props: { text: { default: "Big sale", translations: { fr: "Soldes" } } } },
    { id: "text-1", type: "text", visibleIn: ["live"], props: { text: { default: "Save now" } } },
    { id: "copy_code-1", type: "copy_code", visibleIn: ["live"], props: { code: "SAVE10" } },
    {
      id: "button-1",
      type: "button",
      visibleIn: ["live"],
      props: { label: { default: "Shop" }, action: { type: "url", url: "https://x.test/shop" }, style: "primary" }
    }
  ];
}

describe("promo form", () => {
  it("round-trips a full promo", () => {
    const blocks = fullPromo();
    expect(applyPromoForm(blocks, readPromoForm(blocks))).toEqual(blocks);
  });

  it("round-trips the promo template once its texts are filled", () => {
    const blocks = draftForTemplate("promo").blocks;
    blocks[0].props = { text: { default: "Hello" } };
    blocks[1].props = { text: { default: "World" } };
    expect(applyPromoForm(blocks, readPromoForm(blocks))).toEqual(blocks);
  });

  it("empty title or text removes the block; an empty template reads as blank", () => {
    const blocks = draftForTemplate("promo").blocks;
    const form = readPromoForm(blocks);
    expect(form.title).toBe("");
    expect(form.button).toEqual({ label: "", kind: "dismiss", url: "", route: "", slug: "" });
    expect(applyPromoForm(blocks, form).map((b) => b.type)).toEqual(["button"]);
  });

  it("creates missing blocks in order image, heading, text, code, button", () => {
    const next = applyPromoForm([], {
      image: { imageId: "img-1", url: "", alt: "" },
      title: "T",
      text: "B",
      code: "abc 12!",
      button: { label: "Go", kind: "route", url: "", route: "/games", slug: "" }
    });
    expect(next.map((b) => b.type)).toEqual(["image", "heading", "text", "copy_code", "button"]);
    expect(next[3].props.code).toBe("abc12");
    expect(next[4].props.action).toEqual({ type: "route", route: "/games" });
    expect(new Set(next.map((b) => b.id)).size).toBe(5);
  });

  it("toggling code and button off removes them", () => {
    const next = applyPromoForm(fullPromo(), { ...readPromoForm(fullPromo()), code: null, button: null });
    expect(next.map((b) => b.type)).toEqual(["image", "heading", "text"]);
  });

  it("keeps translations when text is unchanged and drops nothing else when it changes", () => {
    const form = { ...readPromoForm(fullPromo()), title: "Bigger sale" };
    const next = applyPromoForm(fullPromo(), form);
    expect(next[1].props.text).toEqual({ default: "Bigger sale", translations: { fr: "Soldes" } });
    expect(next[1].id).toBe("heading-1");
  });

  it("an unknown extra block survives in place and input is not mutated", () => {
    const divider = newBlock("divider", []);
    const blocks = [...fullPromo().slice(0, 2), divider, ...fullPromo().slice(2)];
    const snapshot = JSON.stringify(blocks);
    const next = applyPromoForm(blocks, { ...readPromoForm(blocks), text: "" });
    expect(JSON.stringify(blocks)).toBe(snapshot);
    expect(next.map((b) => b.type)).toEqual(["image", "heading", "divider", "copy_code", "button"]);
    expect(next[2]).toEqual(divider);
  });

  it("adding a heading to image + divider lands after the image, before the divider", () => {
    const blocks = [fullPromo()[0], newBlock("divider", [])];
    const next = applyPromoForm(blocks, { ...blank, image: readPromoForm(blocks).image, title: "Hi" });
    expect(next.map((b) => b.type)).toEqual(["image", "heading", "divider"]);
  });
});
