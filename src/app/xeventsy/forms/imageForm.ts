// Image section of the simple forms. Pure.
import { newBlock, textOf, type Block, type Phase } from "../eventModal";
import { imageWithId, imageWithUrl, withTextProp } from "../editor/blocks";
import { findBlock, idsOf, removeFirstOfType, replaceBlock } from "./blockOps";

export type ImageForm = { imageId: string; url: string; alt: string };

export function readImageForm(blocks: Block[]): ImageForm {
  const props = findBlock(blocks, "image")?.props ?? {};
  return {
    imageId: typeof props.imageId === "string" ? props.imageId : "",
    url: typeof props.url === "string" ? props.url : "",
    alt: textOf(props.alt)
  };
}

export function applyImageForm(blocks: Block[], form: ImageForm, visibleIn: Phase[] = ["live"]): Block[] {
  const imageId = form.imageId.trim();
  const url = form.url.trim();
  if (imageId === "" && url === "" && form.alt.trim() === "") {
    return removeFirstOfType(blocks, "image");
  }

  const existing = findBlock(blocks, "image");
  const base = existing ?? { ...newBlock("image", idsOf(blocks)), visibleIn: [...visibleIn] };

  let props: Record<string, unknown> = { ...base.props };
  if (imageId !== "") props = imageWithId(props, imageId);
  else if (url !== "") props = imageWithUrl(props, url);
  else {
    const { imageId: _i, url: _u, ...rest } = props;
    props = rest;
  }
  if (textOf(props.alt) !== form.alt) {
    props = withTextProp(props, "alt", form.alt);
  }

  const next: Block = { ...base, props };
  return existing ? replaceBlock(blocks, existing.id, next) : [next, ...blocks];
}
