"use client";

import { useEffect, useRef, useState } from "react";
import { adminFetch } from "../api";
import { LOCALES, PHASE_LABELS, PHASES, type EditorDraft, type Phase } from "../eventModal";
import type { EventKind } from "../forms/kind";
import { PhonePreview } from "./PhonePreview";
import { buildDraftPreviewBody, type PreviewPayload } from "./preview";

type PreviewPanelProps = {
  draft: EditorDraft;
  /** Decides the phase control: tabs for a match, none for image/promo, the full select for custom blocks. */
  kind: EventKind;
  token: string;
  onUnauthorized: () => void;
};

type PreviewResponse = { payload: PreviewPayload | null };

export const PREVIEW_DEBOUNCE_MS = 500;

export const MATCH_PHASE_TABS: Array<{ phase: Phase; label: string }> = [
  { phase: "live_unvoted", label: "Before vote" },
  { phase: "live_voted", label: "After vote" },
  { phase: "closed_pending", label: "Waiting" },
  { phase: "resolved_won", label: "Won" },
  { phase: "resolved_lost", label: "Lost" }
];

/**
 * Live phone preview of the unsaved draft. Re-renders ~500ms after the last edit. The server builds the payload
 * (same code the app uses) and AI-translates it when a non-English language is picked.
 */
export function PreviewPanel({ draft, kind, token, onUnauthorized }: PreviewPanelProps) {
  const [chosenPhase, setPhase] = useState<Phase>(kind === "match" ? "live_unvoted" : "live");
  // Image and promo events have one phase only.
  const phase: Phase = kind === "image" || kind === "promo" ? "live" : chosenPhase;
  const [locale, setLocale] = useState("en");
  const [payload, setPayload] = useState<PreviewPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const unauthorizedRef = useRef(onUnauthorized);

  useEffect(() => {
    unauthorizedRef.current = onUnauthorized;
  }, [onUnauthorized]);

  const bodyKey = JSON.stringify(buildDraftPreviewBody(draft, phase, locale, { dropEmptyBlocks: kind !== "custom" }));

  useEffect(() => {
    const current = ++requestId.current;
    setLoading(true);
    const timer = setTimeout(async () => {
      const result = await adminFetch<PreviewResponse>("/preview-draft", {
        token,
        method: "POST",
        body: JSON.parse(bodyKey),
        onUnauthorized: () => unauthorizedRef.current()
      });
      if (current !== requestId.current) return;
      setLoading(false);
      if (result.ok) {
        setPayload(result.data.payload ?? null);
        setError("");
      } else {
        // Keep the last good preview while the draft is incomplete (for example an empty heading).
        setError(result.message);
      }
    }, PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [bodyKey, token]);

  return (
    <aside className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-card">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.12em] text-cyanDeep">Live preview</p>
        <h2 className="text-sm font-black text-midnight">Phone view {loading ? "· updating..." : ""}</h2>
        <p className="mt-1 text-[11px] font-semibold text-muted">
          Write in English only. Other languages are translated by AI for each user.
        </p>
      </div>

      {kind === "match" ? (
        <div role="tablist" aria-label="Preview phase" className="flex flex-wrap gap-1.5">
          {MATCH_PHASE_TABS.map((tab) => (
            <button
              key={tab.phase}
              type="button"
              role="tab"
              aria-selected={phase === tab.phase}
              onClick={() => setPhase(tab.phase)}
              className={`h-8 rounded-full px-3 text-xs font-bold transition ${
                phase === tab.phase
                  ? "bg-midnight text-aqua"
                  : "border border-line bg-white text-midnight hover:border-cyan"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className={kind === "custom" ? "grid grid-cols-2 gap-2" : "flex"}>
        {kind === "custom" ? (
          <label className="block text-[11px] font-bold text-muted">
            Phase
            <select
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2 text-xs font-semibold text-midnight"
              onChange={(event) => setPhase(event.target.value as Phase)}
              value={phase}
            >
              {PHASES.map((value) => (
                <option key={value} value={value}>
                  {PHASE_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="block text-[11px] font-bold text-muted">
          Language
          <select
            className="mt-1 h-8 w-full rounded-lg border border-line bg-white px-2 text-xs font-semibold text-midnight"
            onChange={(event) => setLocale(event.target.value)}
            value={locale}
          >
            {LOCALES.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error ? (
        <p className="text-xs font-bold text-amber-700">
          {/needs exactly one of imageId or url/.test(error)
            ? "Add an image to see the preview."
            : `Preview paused: ${error}`}
        </p>
      ) : null}
      {!error && !loading && payload === null ? (
        <p className="text-xs font-semibold text-muted">No blocks are visible in this phase.</p>
      ) : null}
      {payload ? <PhonePreview imageOnly={kind === "image"} payload={payload} /> : null}
    </aside>
  );
}
