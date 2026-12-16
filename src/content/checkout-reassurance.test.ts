import { describe, expect, it } from "vitest";
import { checkoutReassurance } from "./checkout-reassurance";
import { destinationBuyingChecks, REFUND_ANSWER } from "./destination-buying";

describe("checkoutReassurance", () => {
  it("answers phone support, plan start and refunds, in that order", () => {
    const items = checkoutReassurance({ activationPolicy: null });
    expect(items.map((i) => i.question)).toEqual([
      "Will my phone work with this eSIM?",
      "When does my plan start?",
      "Can I get a refund?"
    ]);
    expect(items[0].link?.href).toBe("/travel/esim-compatible-phones");
  });

  it("uses the plan's first-usage rule and the destination", () => {
    const [, start] = checkoutReassurance({ activationPolicy: "first-usage", country: "Japan" });
    expect(start.answer).toContain("Starts when you first connect in Japan");
    expect(start.answer).toContain("install it now");
  });

  it("warns to install shortly before travel when the plan starts on install", () => {
    const [, start] = checkoutReassurance({ activationPolicy: "installation" });
    expect(start.answer).toContain("Starts when you install the eSIM");
    expect(start.answer).toContain("shortly before you travel");
  });

  it("makes no claim when the plan's rule is unknown", () => {
    const [, start] = checkoutReassurance({ activationPolicy: null });
    expect(start.answer).not.toMatch(/^Starts when/);
    expect(start.link?.href).toBe("/support");
  });

  it("uses the same refund wording as the /esim pages, which mirrors the terms", () => {
    const [, , refund] = checkoutReassurance({ activationPolicy: null });
    expect(refund.answer).toBe(REFUND_ANSWER);
    expect(destinationBuyingChecks("Japan").some((check) => check.answer === REFUND_ANSWER)).toBe(true);
  });
});
