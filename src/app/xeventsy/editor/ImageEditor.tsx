"use client";

import { applyImageForm, readImageForm, type ImageForm } from "../forms/imageForm";
import { sectionControl, whenComplete, whenHint, whoHint, type EditorProps } from "./editorProps";
import { Field, INPUT } from "./fields";
import { ImageDrop } from "./ImageDrop";
import { Section } from "./Section";
import { WhenFields } from "./WhenFields";
import { WhoHowOften } from "./WhoHowOften";

/** The app never records closing an image, so "until closed" is not offered here. */
export const IMAGE_MODES = ["once", "daily", "every_n_opens", "every_n_hours"] as const;

export function ImageEditor(props: EditorProps) {
  const { draft, onChange, updateBlocks, token, onUnauthorized } = props;
  const form = readImageForm(draft.blocks);
  const hasImage = form.imageId.trim() !== "" || form.url.trim() !== "";

  function update(partial: Partial<ImageForm>) {
    updateBlocks((blocks) => applyImageForm(blocks, { ...readImageForm(blocks), ...partial }));
  }

  return (
    <div className="space-y-4">
      <Section
        number={1}
        title="The image"
        hint={hasImage ? "Image added" : "No image yet"}
        complete={hasImage}
        {...sectionControl(props, "content")}
      >
        <ImageDrop
          imageId={form.imageId}
          url={form.url}
          token={token}
          onUnauthorized={onUnauthorized}
          onChange={(next) => update(next)}
        />
        <Field label="Image description" htmlFor="image-alt" help="Read aloud by screen readers. If empty, the event name is used.">
          <input
            id="image-alt"
            type="text"
            value={form.alt}
            onChange={(event) => update({ alt: event.target.value })}
            className={INPUT}
          />
        </Field>
        <p className="text-xs text-muted">
          People close it by tapping outside it. There are no buttons on an image-only event.
        </p>
      </Section>

      <Section
        number={2}
        title="When"
        hint={whenHint(draft)}
        complete={whenComplete(draft)}
        {...sectionControl(props, "when")}
      >
        <WhenFields draft={draft} onChange={onChange} startLabel="Starts" endLabel="Ends" />
      </Section>

      <Section number={3} title="Who sees it, and how often" hint={whoHint(draft)} complete {...sectionControl(props, "who")}>
        <WhoHowOften draft={draft} onChange={onChange} modes={[...IMAGE_MODES]} />
      </Section>
    </div>
  );
}
