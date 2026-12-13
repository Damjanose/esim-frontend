export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MIN_FIT_RATIO = 1.0;
export const MAX_FIT_RATIO = 1.6;

export type RatioCheck = { ok: boolean; label: string; ratio: string };

/** Height / width must sit between 1.0 and 1.6 to fit the phone screen well. */
export function checkRatio(width: number, height: number): RatioCheck {
  if (!(width > 0) || !(height > 0)) return { ok: false, label: "Unknown size", ratio: "" };
  const r = height / width;
  const ratio = `${width} × ${height} · ${r.toFixed(2)}`;
  if (r > MAX_FIT_RATIO) return { ok: false, label: "Very tall image", ratio };
  if (r < MIN_FIT_RATIO) return { ok: false, label: "Very wide image", ratio };
  return { ok: true, label: "Fits the screen", ratio };
}

export function isUnderLimit(bytes: number): boolean {
  return bytes <= MAX_IMAGE_BYTES;
}

export function thumbnailSrc(imageId: string, url: string): string {
  if (imageId) return `/bff/admin/event-modals/images/${encodeURIComponent(imageId)}`;
  return /^https:\/\//i.test(url.trim()) ? url.trim() : "";
}
