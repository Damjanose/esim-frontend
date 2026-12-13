import type { Frequency } from "../eventModal";

export type PhonePreset = "all" | "ios" | "android";
type Platform = "ios" | "android";

export function presetFromPlatforms(platforms: Platform[]): PhonePreset {
  if (platforms.length === 1) return platforms[0];
  return "all";
}

export function platformsFromPreset(preset: PhonePreset): Platform[] {
  return preset === "all" ? [] : [preset];
}

export function localesToSet(value: string): Set<string> {
  return new Set(
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

export function localesToString(set: Set<string>, order: string[]): string {
  const known = order.filter((code) => set.has(code));
  const extra = [...set].filter((code) => !order.includes(code));
  return [...known, ...extra].join(", ");
}

export function toggleLocale(value: string, code: string, checked: boolean, order: string[]): string {
  const set = localesToSet(value);
  if (checked) set.add(code);
  else set.delete(code);
  return localesToString(set, order);
}

type Mode = Frequency["mode"];

export const MODE_LABELS: Record<Mode, { label: string; help: string }> = {
  once: { label: "Once", help: "Shown one time per person." },
  daily: { label: "Once a day", help: "At most once every 24 hours per person." },
  until_dismissed: { label: "Until closed", help: "On every app open until the person closes it." },
  until_voted: {
    label: "Until they vote",
    help: "On every app open until the person votes. Recommended for giveaways."
  },
  every_n_opens: { label: "Every few opens", help: "Shown again every few app opens." },
  every_n_hours: { label: "Every few hours", help: "Shown again every few hours." }
};

export const MODE_N_LABEL: Partial<Record<Mode, string>> = {
  every_n_opens: "Every how many app opens",
  every_n_hours: "Every how many hours"
};

/** Modes to offer; keeps the current one even when `allowed` excludes it (legacy data). */
export function modeOptions(allowed: Mode[], current: Mode): Mode[] {
  return allowed.includes(current) ? allowed : [...allowed, current];
}
