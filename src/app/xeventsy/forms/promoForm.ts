// Promo form: image, title, text, optional code and optional button. Pure.
import { newBlock, textOf, type Block, type BlockType } from "../eventModal";
import {
  buttonActionFor,
  buttonActionKind,
  filterCopyCode,
  withTextProp,
  type ButtonActionKind
} from "../editor/blocks";
import { applyImageForm, readImageForm, type ImageForm } from "./imageForm";
import { findBlock, idsOf, insertInOrder, removeFirstOfType, replaceBlock } from "./blockOps";

export type PromoButton = {
  label: string;
  kind: ButtonActionKind;
  url: string;
  route: string;
  slug: string;
};
export type PromoForm = {
  image: ImageForm;
  title: string;
  text: string;
  code: string | null;
  button: PromoButton | null;
};

const ORDER: readonly BlockType[] = ["image", "heading", "text", "copy_code", "button"];

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function readPromoForm(blocks: Block[]): PromoForm {
  const code = findBlock(blocks, "copy_code");
  const button = findBlock(blocks, "button");
  const action = button?.props.action as Record<string, unknown> | undefined;
  return {
    image: readImageForm(blocks),
    title: textOf(findBlock(blocks, "heading")?.props.text),
    text: textOf(findBlock(blocks, "text")?.props.text),
    code: code ? str(code.props.code) : null,
    button: button
      ? {
          label: textOf(button.props.label),
          kind: buttonActionKind(action),
          url: str(action?.url),
          route: str(action?.route),
          slug: str(action?.slug)
        }
      : null
  };
}

function applyTextBlock(blocks: Block[], type: "heading" | "text", value: string): Block[] {
  const existing = findBlock(blocks, type);
  if (value.trim() === "") return removeFirstOfType(blocks, type);
  if (existing) {
    if (textOf(existing.props.text) === value) return blocks;
    return replaceBlock(blocks, existing.id, { ...existing, props: withTextProp(existing.props, "text", value) });
  }
  const block = newBlock(type, idsOf(blocks));
  return insertInOrder(blocks, { ...block, props: withTextProp(block.props, "text", value) }, ORDER);
}

function applyCode(blocks: Block[], code: string | null): Block[] {
  if (code === null) return removeFirstOfType(blocks, "copy_code");
  const filtered = filterCopyCode(code);
  const existing = findBlock(blocks, "copy_code");
  if (existing) return replaceBlock(blocks, existing.id, { ...existing, props: { ...existing.props, code: filtered } });
  const block = newBlock("copy_code", idsOf(blocks));
  return insertInOrder(blocks, { ...block, props: { ...block.props, code: filtered } }, ORDER);
}

function applyButton(blocks: Block[], button: PromoButton | null): Block[] {
  if (button === null) return removeFirstOfType(blocks, "button");
  const existing = findBlock(blocks, "button") ?? null;
  const base = existing ?? newBlock("button", idsOf(blocks));
  const props = {
    ...withTextProp(base.props, "label", button.label),
    action: buttonActionFor(button.kind, button)
  };
  const next = { ...base, props };
  return existing ? replaceBlock(blocks, existing.id, next) : insertInOrder(blocks, next, ORDER);
}

export function applyPromoForm(blocks: Block[], form: PromoForm): Block[] {
  let next = applyImageForm(blocks, form.image);
  next = applyTextBlock(next, "heading", form.title);
  next = applyTextBlock(next, "text", form.text);
  next = applyCode(next, form.code);
  next = applyButton(next, form.button);
  return next;
}
