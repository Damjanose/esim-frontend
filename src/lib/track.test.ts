import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendAhrefsEvent = vi.fn();
const trackMetaEvent = vi.fn();
let consent: { analytics: boolean; marketing: boolean } | null = null;

vi.mock("./ahrefs-events", () => ({ sendAhrefsEvent: (...args: unknown[]) => sendAhrefsEvent(...args) }));
vi.mock("./meta-pixel", () => ({ trackMetaEvent: (...args: unknown[]) => trackMetaEvent(...args) }));
vi.mock("@/lib/consent", () => ({ readConsentFromDocument: () => consent }));
vi.mock("./analytics", () => ({
  GA_CURRENCY: "EUR",
  GOOGLE_ADS_ID: "AW-1",
  GOOGLE_ADS_PURCHASE_LABEL: "LABEL",
  claimOnce: () => true
}));

import { track, type TrackEvent } from "./track";

const purchase: TrackEvent = { name: "purchase", transactionId: "pay_1", planId: "plan-1", country: "Italy", value: 9.5 };

beforeEach(() => {
  sendAhrefsEvent.mockReset();
  trackMetaEvent.mockReset();
  consent = { analytics: true, marketing: true };
  vi.stubGlobal("window", { gtag: vi.fn() });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("track", () => {
  it("sends every event to Ahrefs without consent", () => {
    consent = null;
    track({ name: "view_plan_list", country: "Italy" });
    expect(sendAhrefsEvent).toHaveBeenCalledWith("view_plan_list", { country: "Italy" });
  });

  it("sends search_destination to Meta only with marketing consent", () => {
    track({ name: "search_destination", destination: "IT" });
    expect(trackMetaEvent).toHaveBeenCalledWith("Search", { search_string: "IT" });
    consent = { analytics: true, marketing: false };
    trackMetaEvent.mockReset();
    track({ name: "search_destination", destination: "IT" });
    expect(trackMetaEvent).not.toHaveBeenCalled();
  });

  it("sends the Google Ads purchase conversion with value, currency and transaction id", () => {
    track(purchase);
    expect(window.gtag).toHaveBeenCalledWith("event", "conversion", {
      send_to: "AW-1/LABEL",
      value: 9.5,
      currency: "EUR",
      transaction_id: "pay_1"
    });
  });

  it("never sends the transaction id to Ahrefs", () => {
    track(purchase);
    const props = sendAhrefsEvent.mock.calls[0][1] as Record<string, string>;
    expect(JSON.stringify(props)).not.toContain("pay_1");
    expect(sendAhrefsEvent).toHaveBeenCalledWith("purchase", { package: "plan-1", country: "Italy", value: "9.50" });
  });

  it("does not send the Google Ads conversion without marketing consent", () => {
    consent = { analytics: true, marketing: false };
    track(purchase);
    expect(window.gtag).not.toHaveBeenCalled();
  });

  it("never sends a personal field to any tool", () => {
    track({ name: "begin_checkout", planId: "plan-1", country: "Italy", value: 9 });
    const props = JSON.stringify(sendAhrefsEvent.mock.calls[0][1]);
    expect(props).not.toMatch(/email|name|phone|address|@/i);
  });
});
