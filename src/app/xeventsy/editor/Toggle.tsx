"use client";

import type { ReactNode } from "react";

type Props = {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
};

export function Toggle({ title, description, checked, onChange, children }: Props) {
  return (
    <div className="rounded-xl border border-line bg-cloud px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-midnight">{title}</p>
          {description ? <p className="text-xs text-muted">{description}</p> : null}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={title}
          onClick={() => onChange(!checked)}
          className={`relative h-6 w-11 flex-none rounded-full transition-colors ${
            checked ? "bg-midnight" : "bg-line"
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full transition-transform ${
              checked ? "translate-x-5 bg-aqua" : "bg-white"
            }`}
          />
        </button>
      </div>
      {children ? (
        <div
          className={`grid motion-safe:transition-[grid-template-rows] motion-safe:duration-200 ${
            checked ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <div className="overflow-hidden" aria-hidden={!checked}>
            <div className="pt-3">{children}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
