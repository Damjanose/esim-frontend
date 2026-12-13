import { fromLocalInput, type Block, type EditorDraft } from "../eventModal";
import { MODE_LABELS, presetFromPlatforms } from "./whoHowOftenLogic";

export type EditorProps = {
  draft: EditorDraft;
  onChange: (patch: Partial<EditorDraft>) => void;
  /**
   * Functional block edit. Always patch blocks through this (never from the `draft` captured at render time),
   * so edits typed while an image uploads are not reverted when the upload finishes.
   */
  updateBlocks: (fn: (blocks: Block[]) => Block[]) => void;
  /** True once the record is no longer a draft: settings that votes depend on cannot change. */
  locked?: boolean;
  token: string;
  onUnauthorized: () => void;
  openSection: string | null;
  setOpenSection: (key: string | null) => void;
};

/** Controlled-accordion props for one section: `id` is `section-<key>`. */
export function sectionControl(props: Pick<EditorProps, "openSection" | "setOpenSection">, key: string) {
  return {
    id: `section-${key}`,
    open: props.openSection === key,
    onOpenChange: (open: boolean) => props.setOpenSection(open ? key : null)
  };
}

export function whoHint(draft: EditorDraft): string {
  const preset = presetFromPlatforms(draft.audience.platforms);
  const phones = preset === "all" ? "Everyone" : preset === "ios" ? "iPhone only" : "Android only";
  return `${phones} · ${MODE_LABELS[draft.frequency.mode].label}`;
}

export function whenHint(draft: EditorDraft): string {
  if (fromLocalInput(draft.startsAt) === null) return "Not set";
  return draft.displayUntil ? "Start and end set" : "Starts, no end";
}

export function whenComplete(draft: EditorDraft): boolean {
  return fromLocalInput(draft.startsAt) !== null;
}
