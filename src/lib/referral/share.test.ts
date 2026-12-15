import { beforeEach, describe, expect, it, vi } from "vitest";

const trackWebEvent = vi.fn();
vi.mock("@/lib/analytics-events", () => ({ trackWebEvent: (...args: unknown[]) => trackWebEvent(...args) }));

import { copyReferralLink, shareReferralLink } from "./share";

beforeEach(() => {
  trackWebEvent.mockReset();
});

describe("copyReferralLink", () => {
  it("copies the link and records a copy share", async () => {
    const writeText = vi.fn(async () => undefined);
    const ok = await copyReferralLink("https://example.com/r/ABC", { clipboard: { writeText } } as never);
    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith("https://example.com/r/ABC");
    expect(trackWebEvent).toHaveBeenCalledWith({ type: "referral_share", channel: "copy" });
  });

  it("returns false and records nothing when the clipboard is denied", async () => {
    const writeText = vi.fn(async () => {
      throw new Error("denied");
    });
    expect(await copyReferralLink("u", { clipboard: { writeText } } as never)).toBe(false);
    expect(trackWebEvent).not.toHaveBeenCalled();
  });
});

describe("shareReferralLink", () => {
  it("opens the share sheet with the code and records a share", async () => {
    const share = vi.fn(async () => undefined);
    const result = await shareReferralLink("ABC", "https://example.com/r/ABC", { share } as never);
    expect(result).toBe("shared");
    expect(share).toHaveBeenCalledWith({
      title: "eSIM2you",
      text: "Get an eSIM with my invite code ABC",
      url: "https://example.com/r/ABC"
    });
    expect(trackWebEvent).toHaveBeenCalledWith({ type: "referral_share", channel: "share" });
  });

  it("falls back to copying when the browser cannot share", async () => {
    const writeText = vi.fn(async () => undefined);
    const result = await shareReferralLink("ABC", "u", { clipboard: { writeText } } as never);
    expect(result).toBe("copied");
    expect(trackWebEvent).toHaveBeenCalledWith({ type: "referral_share", channel: "copy" });
  });

  it("records nothing when the user closes the share sheet", async () => {
    const share = vi.fn(async () => {
      throw new Error("AbortError");
    });
    expect(await shareReferralLink("ABC", "u", { share } as never)).toBe("cancelled");
    expect(trackWebEvent).not.toHaveBeenCalled();
  });
});
