"use client";

import { Check, ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

type Props = {
  number: number;
  title: string;
  hint?: string;
  complete?: boolean;
  defaultOpen?: boolean;
  /** Controlled mode: pass both to open/close from outside. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  id?: string;
  children: ReactNode;
};

export function Section({ number, title, hint, complete, defaultOpen, open, onOpenChange, id, children }: Props) {
  const [inner, setInner] = useState(Boolean(defaultOpen));
  const isOpen = open ?? inner;
  const bodyId = id ? `${id}-body` : undefined;

  function toggle() {
    const next = !isOpen;
    if (open === undefined) setInner(next);
    onOpenChange?.(next);
  }

  return (
    <section id={id} className="rounded-2xl border border-line bg-white shadow-card">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={bodyId}
        onClick={toggle}
        className="flex w-full items-center gap-3 px-5 py-4 text-left"
      >
        <span
          className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-bold ${
            complete ? "bg-midnight text-aqua" : "border border-line bg-cloud text-muted"
          }`}
        >
          {complete ? <Check className="h-4 w-4" aria-hidden /> : number}
        </span>
        <h2 className="text-base font-bold text-midnight">{title}</h2>
        {hint ? <span className="ml-auto truncate text-xs text-muted">{hint}</span> : <span className="ml-auto" />}
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 flex-none text-muted motion-safe:transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={bodyId}
        className={`grid motion-safe:transition-[grid-template-rows] motion-safe:duration-200 ${
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden" aria-hidden={!isOpen}>
          <div className="space-y-4 px-5 pb-5">{children}</div>
        </div>
      </div>
    </section>
  );
}
