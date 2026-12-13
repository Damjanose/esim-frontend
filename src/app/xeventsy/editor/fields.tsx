"use client";

import type { ReactNode } from "react";

export const INPUT = "w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-midnight";

/** A labelled form field with an optional help line. */
export function Field({
  label,
  help,
  htmlFor,
  children
}: {
  label: string;
  help?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-bold text-midnight">
        {label}
      </label>
      {children}
      {help ? <p className="text-xs text-muted">{help}</p> : null}
    </div>
  );
}
