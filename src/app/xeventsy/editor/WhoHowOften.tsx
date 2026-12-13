"use client";

import { LOCALES, type EditorDraft, type Frequency } from "../eventModal";
import { Segmented } from "./Segmented";
import {
  MODE_LABELS,
  MODE_N_LABEL,
  modeOptions,
  platformsFromPreset,
  presetFromPlatforms,
  toggleLocale,
  localesToSet,
  type PhonePreset
} from "./whoHowOftenLogic";

type Props = {
  draft: EditorDraft;
  onChange: (patch: Partial<EditorDraft>) => void;
  modes: Frequency["mode"][];
};

const PHONES: Array<{ value: PhonePreset; label: string }> = [
  { value: "all", label: "iPhone & Android" },
  { value: "ios", label: "iPhone only" },
  { value: "android", label: "Android only" }
];

const INPUT = "w-32 rounded-xl border border-line bg-white px-3 py-2 text-sm text-midnight";
const CHIP =
  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-bold text-midnight";
const LABEL = "block text-sm font-bold text-midnight";

export function WhoHowOften({ draft, onChange, modes }: Props) {
  const { audience, frequency } = draft;
  const codes = LOCALES.map((locale) => locale.code);
  const selected = localesToSet(audience.locales);
  const allLanguages = selected.size === 0;
  const mode = frequency.mode;
  const options = modeOptions(modes, mode).map((value) => ({
    value,
    label: MODE_LABELS[value].label,
    help: MODE_LABELS[value].help
  }));
  const nLabel = MODE_N_LABEL[mode];

  function patchFrequency(next: Partial<EditorDraft["frequency"]>) {
    onChange({ frequency: { ...frequency, ...next } });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className={LABEL}>Which phones</p>
        <Segmented
          ariaLabel="Which phones"
          options={PHONES}
          value={presetFromPlatforms(audience.platforms)}
          onChange={(preset) => onChange({ audience: { ...audience, platforms: platformsFromPreset(preset) } })}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className={LABEL}>Languages</legend>
        <div className="flex flex-wrap gap-1.5">
          <label className={CHIP}>
            <input
              type="checkbox"
              checked={allLanguages}
              onChange={() => onChange({ audience: { ...audience, locales: "" } })}
              className="accent-midnight"
            />
            All languages
          </label>
          {LOCALES.map((locale) => (
            <label key={locale.code} className={CHIP}>
              <input
                type="checkbox"
                checked={selected.has(locale.code)}
                onChange={(event) =>
                  onChange({
                    audience: {
                      ...audience,
                      locales: toggleLocale(audience.locales, locale.code, event.target.checked, codes)
                    }
                  })
                }
                className="accent-midnight"
              />
              {locale.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-2">
        <p className={LABEL}>How often</p>
        <Segmented
          ariaLabel="How often"
          options={options}
          value={mode}
          onChange={(value) => patchFrequency({ mode: value })}
        />
        {nLabel ? (
          <label className="block space-y-1">
            <span className="text-xs text-muted">{nLabel}</span>
            <input
              type="number"
              min={1}
              value={frequency.n}
              onChange={(event) => patchFrequency({ n: event.target.value })}
              className={INPUT}
            />
          </label>
        ) : null}
      </div>

      <details className="rounded-xl border border-line bg-cloud px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold text-midnight">Advanced</summary>
        <div className="mt-3 space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-bold text-midnight">Priority</span>
            <input
              type="number"
              value={draft.priority}
              onChange={(event) => onChange({ priority: Number(event.target.value) || 0 })}
              className={INPUT}
            />
            <span className="block text-xs text-muted">Higher wins when two events are due at once.</span>
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-bold text-midnight">Stop after</span>
            <input
              type="number"
              min={1}
              placeholder="No limit"
              value={frequency.maxImpressions}
              onChange={(event) => patchFrequency({ maxImpressions: event.target.value })}
              className={INPUT}
            />
          </label>
        </div>
      </details>
    </div>
  );
}
