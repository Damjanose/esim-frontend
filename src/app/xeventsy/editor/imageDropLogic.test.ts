import { describe, expect, it } from "vitest";
import { checkRatio, isUnderLimit, MAX_IMAGE_BYTES, thumbnailSrc } from "./imageDropLogic";

describe("checkRatio", () => {
  it("accepts ratios from 1.0 to 1.6", () => {
    expect(checkRatio(1080, 1350).ok).toBe(true);
    expect(checkRatio(1000, 1000).ok).toBe(true);
    expect(checkRatio(1000, 1600).ok).toBe(true);
  });
  it("flags tall and wide images", () => {
    expect(checkRatio(1000, 1700)).toMatchObject({ ok: false, label: "Very tall image" });
    expect(checkRatio(1600, 1000)).toMatchObject({ ok: false, label: "Very wide image" });
  });
  it("handles zero sizes", () => {
    expect(checkRatio(0, 0).ok).toBe(false);
  });
});

describe("isUnderLimit", () => {
  it("allows up to 5 MB", () => {
    expect(isUnderLimit(MAX_IMAGE_BYTES)).toBe(true);
    expect(isUnderLimit(MAX_IMAGE_BYTES + 1)).toBe(false);
  });
});

describe("thumbnailSrc", () => {
  it("prefers the uploaded image id", () => {
    expect(thumbnailSrc("a/b", "https://x.test/a.png")).toBe("/bff/admin/event-modals/images/a%2Fb");
  });
  it("falls back to an https url only", () => {
    expect(thumbnailSrc("", " https://x.test/a.png ")).toBe("https://x.test/a.png");
    expect(thumbnailSrc("", "http://x.test/a.png")).toBe("");
    expect(thumbnailSrc("", "")).toBe("");
  });
});
