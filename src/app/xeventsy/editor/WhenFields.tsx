"use client";

import { useState } from "react";
import type { EditorDraft } from "../eventModal";
import { Field, INPUT } from "./fields";
import { END_PRESETS, endAfterDays, startNow } from "./whenPresets";

type Props = {
  draft: EditorDraft;
  onChange: (patch: Partial<EditorDraft>) => void;
  startLabel: string;
  endLabel: string;
  startHelp?: string;
  endHelp?: string;
};

const PRESET = "h-8 rounded-full border border-line bg-white px-3 text-xs font-bold text-midnight hover:border-cyan";

/** Start and end datetime inputs with quick presets. Times are local, as in the rest of the editor. */
export function WhenFields({ draft, onChange, startLabel, endLabel, startHelp, endHelp }: Props) {
  // Read on the client only, so server and client markup agree.
  const [timeZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={startLabel} help={startHelp} htmlFor="when-starts-at">
          <input
            id="when-starts-at"
            type="datetime-local"
            value={draft.startsAt}
            onChange={(event) => onChange({ startsAt: event.target.value })}
            className={INPUT}
          />
        </Field>
        <Field label={endLabel} help={endHelp} htmlFor="when-display-until">
          <input
            id="when-display-until"
            type="datetime-local"
            value={draft.displayUntil}
            onChange={(event) => onChange({ displayUntil: event.target.value })}
            className={INPUT}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={PRESET} onClick={() => onChange({ startsAt: startNow() })}>
          Start now
        </button>
        {END_PRESETS.map((preset) => (
          <button
            key={preset.days}
            type="button"
            className={PRESET}
            onClick={() => onChange({ displayUntil: endAfterDays(draft.startsAt, preset.days) })}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">Times are in your time zone ({timeZone || "local"}).</p>
    </div>
  );
}
