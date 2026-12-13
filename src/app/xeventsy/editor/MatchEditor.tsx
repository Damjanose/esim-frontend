"use client";

import { fromLocalInput } from "../eventModal";
import { applyMatchForm, readMatchForm, type MatchForm } from "../forms/matchForm";
import { sectionControl, whenComplete, whoHint, type EditorProps } from "./editorProps";
import { Field, INPUT } from "./fields";
import { ImageDrop } from "./ImageDrop";
import { Section } from "./Section";
import { Segmented } from "./Segmented";
import { WhenFields } from "./WhenFields";
import { WhoHowOften } from "./WhoHowOften";

export const MATCH_MODES = ["until_voted", "daily", "once"] as const;
const RULES_MAX_LENGTH = 10000;
export const LOCKED_NOTE = "Locked once the giveaway is published: votes depend on it.";

function shortDate(local: string): string {
  const iso = fromLocalInput(local);
  if (!iso) return "not set";
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function Timeline({ from, kickoff, until }: { from: string; kickoff: string; until: string }) {
  const steps = [
    { label: "Show from", value: from },
    { label: "Kickoff", value: kickoff },
    { label: "Results until", value: until }
  ];
  return (
    <ol aria-label="Timeline" className="flex items-start rounded-xl border border-line bg-cloud px-4 py-3">
      {steps.map((step, index) => (
        <li key={step.label} className="relative flex-1 text-center">
          {index > 0 ? <span aria-hidden className="absolute right-1/2 top-1.5 h-0.5 w-full bg-line" /> : null}
          <span
            aria-hidden
            className={`relative mx-auto block h-3 w-3 rounded-full ${fromLocalInput(step.value) ? "bg-midnight" : "bg-line"}`}
          />
          <p className="mt-1.5 text-[11px] font-bold text-midnight">{step.label}</p>
          <p className="text-[11px] text-muted">{shortDate(step.value)}</p>
        </li>
      ))}
    </ol>
  );
}

export function MatchEditor(props: EditorProps) {
  const { draft, onChange, updateBlocks, locked = false, token, onUnauthorized } = props;
  const form = readMatchForm(draft.blocks);

  function update(partial: Partial<MatchForm>) {
    updateBlocks((blocks) => applyMatchForm(blocks, { ...readMatchForm(blocks), ...partial }));
  }
  const teamsSet = form.home.trim() !== "" && form.away.trim() !== "";
  const kickoffSet = fromLocalInput(draft.votingClosesAt) !== null;
  const untilSet = fromLocalInput(draft.displayUntil) !== null;

  return (
    <div className="space-y-4">
      <Section
        number={1}
        title="The match"
        hint={teamsSet ? `${form.home} vs ${form.away}` : "Teams not set"}
        complete={teamsSet && kickoffSet}
        {...sectionControl(props, "content")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Home team" htmlFor="match-home">
            <input
              id="match-home"
              type="text"
              value={form.home}
              onChange={(event) => update({ home: event.target.value })}
              className={INPUT}
            />
          </Field>
          <Field label="Away team" htmlFor="match-away">
            <input
              id="match-away"
              type="text"
              value={form.away}
              onChange={(event) => update({ away: event.target.value })}
              className={INPUT}
            />
          </Field>
        </div>
        <Field label="Kickoff" htmlFor="match-kickoff" help="Voting closes at kickoff.">
          <input
            id="match-kickoff"
            type="datetime-local"
            value={draft.votingClosesAt}
            onChange={(event) => onChange({ votingClosesAt: event.target.value })}
            className={INPUT}
          />
        </Field>
        <ImageDrop
          label="Cover image (optional)"
          imageId={form.cover.imageId}
          url={form.cover.url}
          token={token}
          onUnauthorized={onUnauthorized}
          onChange={(next) =>
            updateBlocks((blocks) => {
              const latest = readMatchForm(blocks);
              return applyMatchForm(blocks, { ...latest, cover: { ...latest.cover, ...next } });
            })
          }
        />
      </Section>

      <Section
        number={2}
        title="The question"
        hint={form.questionType === "exact_score" ? "Exact score" : "Pick the winner"}
        complete={form.headline.trim() !== ""}
        {...sectionControl(props, "question")}
      >
        <Segmented
          ariaLabel="Question type"
          value={form.questionType}
          onChange={(questionType) => update({ questionType })}
          disabled={locked}
          options={[
            { value: "exact_score", label: "Guess the exact score" },
            { value: "choice", label: "Pick the winner" }
          ]}
        />
        {locked ? <p className="text-xs text-muted">{LOCKED_NOTE}</p> : null}
        <Field label="Headline" htmlFor="match-headline">
          <input
            id="match-headline"
            type="text"
            value={form.headline}
            onChange={(event) => update({ headline: event.target.value })}
            className={INPUT}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="Prize" htmlFor="match-prize" help="Optional. Write in English, other languages are translated for you.">
            <input
              id="match-prize"
              type="text"
              value={form.prize}
              onChange={(event) => update({ prize: event.target.value })}
              className={INPUT}
            />
          </Field>
          <Field label="Points" htmlFor="match-points">
            <input
              id="match-points"
              type="number"
              min={1}
              max={100}
              disabled={locked}
              value={form.points}
              onChange={(event) => update({ points: Number(event.target.value) })}
              className={INPUT}
            />
          </Field>
        </div>
      </Section>

      <Section
        number={3}
        title="When"
        hint={untilSet ? `Results until ${shortDate(draft.displayUntil)}` : "Not set"}
        complete={whenComplete(draft) && untilSet}
        {...sectionControl(props, "when")}
      >
        <WhenFields draft={draft} onChange={onChange} startLabel="Show from" endLabel="Show results until" />
        <Timeline from={draft.startsAt} kickoff={draft.votingClosesAt} until={draft.displayUntil} />
      </Section>

      <Section
        number={4}
        title="Rules & winners"
        hint={draft.rulesText.trim() !== "" ? "Rules added" : "Rules missing"}
        complete={draft.rulesText.trim() !== ""}
        {...sectionControl(props, "rules")}
      >
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="rules-text" className="block text-sm font-bold text-midnight">
              Giveaway rules
            </label>
            <span className="text-xs text-muted">
              {draft.rulesText.length} / {RULES_MAX_LENGTH}
            </span>
          </div>
          <textarea
            id="rules-text"
            rows={8}
            maxLength={RULES_MAX_LENGTH}
            value={draft.rulesText}
            onChange={(event) => onChange({ rulesText: event.target.value })}
            className={INPUT}
          />
          <p className="text-xs text-muted">
            Required before publishing a giveaway. The app adds the line &quot;Apple is not a sponsor of or involved
            in this giveaway&quot; under your rules.
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-bold text-midnight">Who sees the winners</p>
          <Segmented
            ariaLabel="Winner visibility"
            value={draft.winnerVisibility}
            onChange={(winnerVisibility) => onChange({ winnerVisibility })}
            options={[
              { value: "public", label: "Everyone", help: "Winners are listed with masked names." },
              { value: "winner_only", label: "Only the winner", help: "Only the winner sees that they won." }
            ]}
          />
        </div>
      </Section>

      <Section number={5} title="Who sees it, and how often" hint={whoHint(draft)} complete {...sectionControl(props, "who")}>
        <WhoHowOften draft={draft} onChange={onChange} modes={[...MATCH_MODES]} />
      </Section>
    </div>
  );
}
