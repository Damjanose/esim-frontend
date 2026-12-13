"use client";

import { ROUTE_OPTIONS } from "../eventModal";
import type { ButtonActionKind } from "./blocks";
import { applyPromoForm, readPromoForm, type PromoButton, type PromoForm } from "../forms/promoForm";
import { sectionControl, whenComplete, whenHint, whoHint, type EditorProps } from "./editorProps";
import { Field, INPUT } from "./fields";
import { ImageDrop } from "./ImageDrop";
import { Section } from "./Section";
import { Toggle } from "./Toggle";
import { WhenFields } from "./WhenFields";
import { WhoHowOften } from "./WhoHowOften";

export const PROMO_MODES = ["once", "daily", "until_dismissed", "every_n_opens", "every_n_hours"] as const;

const URL_VALUE = "__url";
const NONE_VALUE = "__none";

function opensValue(button: PromoButton): string {
  if (button.kind === "url") return URL_VALUE;
  if (button.kind === "route") return button.route || ROUTE_OPTIONS[0].value;
  return NONE_VALUE;
}

function buttonFor(value: string, current: PromoButton): PromoButton {
  if (value === URL_VALUE) return { ...current, kind: "url" satisfies ButtonActionKind };
  if (value === NONE_VALUE) return { ...current, kind: "dismiss" };
  return { ...current, kind: "route", route: value };
}

export function PromoEditor(props: EditorProps) {
  const { draft, onChange, updateBlocks, token, onUnauthorized } = props;
  const form = readPromoForm(draft.blocks);
  const hasImage = form.image.imageId.trim() !== "" || form.image.url.trim() !== "";

  function update(partial: Partial<PromoForm>) {
    updateBlocks((blocks) => applyPromoForm(blocks, { ...readPromoForm(blocks), ...partial }));
  }
  function updateButton(change: (current: PromoButton) => PromoButton) {
    updateBlocks((blocks) => {
      const latest = readPromoForm(blocks);
      return applyPromoForm(blocks, { ...latest, button: latest.button ? change(latest.button) : latest.button });
    });
  }
  const { button } = form;
  const needsSlug = button?.kind === "route" && ROUTE_OPTIONS.find((o) => o.value === opensValue(button))?.needsSlug;

  return (
    <div className="space-y-4">
      <Section
        number={1}
        title="What people see"
        hint={form.title.trim() || (hasImage ? "Image added" : "Nothing yet")}
        complete={hasImage || form.title.trim() !== ""}
        {...sectionControl(props, "content")}
      >
        <ImageDrop
          label="Image (optional)"
          imageId={form.image.imageId}
          url={form.image.url}
          token={token}
          onUnauthorized={onUnauthorized}
          onChange={(next) =>
            updateBlocks((blocks) => {
              const latest = readPromoForm(blocks);
              return applyPromoForm(blocks, { ...latest, image: { ...latest.image, ...next } });
            })
          }
        />
        <Field label="Title" htmlFor="promo-title">
          <input
            id="promo-title"
            type="text"
            value={form.title}
            onChange={(event) => update({ title: event.target.value })}
            className={INPUT}
          />
        </Field>
        <Field
          label="Text"
          htmlFor="promo-text"
          help="Optional. Write in English, other languages are translated for you."
        >
          <textarea
            id="promo-text"
            rows={3}
            value={form.text}
            onChange={(event) => update({ text: event.target.value })}
            className={INPUT}
          />
        </Field>

        <Toggle
          title="Promo code"
          description="People can copy it with one tap."
          checked={form.code !== null}
          onChange={(on) => update({ code: on ? "" : null })}
        >
          <Field label="Code" htmlFor="promo-code">
            <input
              id="promo-code"
              type="text"
              value={form.code ?? ""}
              onChange={(event) => update({ code: event.target.value })}
              className={INPUT}
            />
          </Field>
        </Toggle>

        <Toggle
          title="Button"
          description="A button under the text."
          checked={button !== null}
          onChange={(on) =>
            update({
              button: on ? { label: "", kind: "dismiss", url: "", route: "", slug: "" } : null
            })
          }
        >
          {button ? (
            <div className="space-y-3">
              <Field label="Button label" htmlFor="promo-button-label">
                <input
                  id="promo-button-label"
                  type="text"
                  value={button.label}
                  onChange={(event) => updateButton((current) => ({ ...current, label: event.target.value }))}
                  className={INPUT}
                />
              </Field>
              <Field label="Opens" htmlFor="promo-button-opens">
                <select
                  id="promo-button-opens"
                  value={opensValue(button)}
                  onChange={(event) => updateButton((current) => buttonFor(event.target.value, current))}
                  className={INPUT}
                >
                  {ROUTE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                  <option value={URL_VALUE}>A web link…</option>
                  <option value={NONE_VALUE}>Nothing, just closes</option>
                </select>
              </Field>
              {button.kind === "url" ? (
                <Field label="Web link" htmlFor="promo-button-url" help="Must start with https://">
                  <input
                    id="promo-button-url"
                    type="url"
                    placeholder="https://"
                    value={button.url}
                    onChange={(event) => updateButton((current) => ({ ...current, url: event.target.value }))}
                    className={INPUT}
                  />
                </Field>
              ) : null}
              {needsSlug ? (
                <Field label="Country page slug" htmlFor="promo-button-slug" help="For example: japan">
                  <input
                    id="promo-button-slug"
                    type="text"
                    value={button.slug}
                    onChange={(event) => updateButton((current) => ({ ...current, slug: event.target.value }))}
                    className={INPUT}
                  />
                </Field>
              ) : null}
            </div>
          ) : null}
        </Toggle>
      </Section>

      <Section number={2} title="When" hint={whenHint(draft)} complete={whenComplete(draft)} {...sectionControl(props, "when")}>
        <WhenFields draft={draft} onChange={onChange} startLabel="Starts" endLabel="Ends" />
      </Section>

      <Section number={3} title="Who sees it, and how often" hint={whoHint(draft)} complete {...sectionControl(props, "who")}>
        <WhoHowOften draft={draft} onChange={onChange} modes={[...PROMO_MODES]} />
      </Section>
    </div>
  );
}
