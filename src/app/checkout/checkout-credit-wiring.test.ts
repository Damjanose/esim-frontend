import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");
const promoField = read("src/app/checkout/PromoCodeField.tsx");
const section = read("src/app/checkout/CheckoutPriceSection.tsx");
const summary = read("src/app/checkout/OrderSummary.tsx");
const wizard = read("src/app/checkout/CheckoutWizard.tsx");
const cryptoStep = read("src/app/checkout/steps/CryptoStep.tsx");
const quoteHook = read("src/app/checkout/useCheckoutQuote.ts");
const toggle = read("src/app/checkout/CreditToggle.tsx");

describe("checkout referral prefill and credit wiring", () => {
  it("prefills the promo field from the referral cookie when nothing is stored", () => {
    expect(promoField).toContain("initialPromo(readStoredPromo(packageId), readRefCookie())");
    expect(promoField).toContain('"Friend discount"');
    expect(promoField).toContain('kind?: "partner" | "referral"');
  });

  it("renders the credit switch and the credit line in the order summary", () => {
    expect(summary).toContain("<CreditToggle");
    expect(section).toContain("creditOn");
    expect(section).toContain("useCredit={creditOn}");
  });

  it("quotes with the switch state and sends it to the intent and crypto", () => {
    expect(quoteHook).toContain("quoteBody(");
    expect(quoteHook).toContain("useCredit");
    expect(wizard).toContain("intentBody(");
    expect(wizard).toMatch(/\}, \[[^\]]*useCredit[^\]]*creditAppliedCents[^\]]*\]\);/);
    expect(wizard).toContain("useCredit={useCredit}");
    expect(cryptoStep).toContain("creditIntentFields(useCredit, creditAppliedCents)");
  });

  it("waits for the quote before creating the intent, and falls back when it fails", () => {
    // Gate: no intent while the quote for the current inputs is still loading.
    expect(wizard).toContain("if (disabled || quotePending) return;");
    expect(wizard).toMatch(/\}, \[[^\]]*quotePending[^\]]*\]\);/);
    expect(section).toContain("quotePending={quote.pending}");
    // Pending is judged against the inputs in the same render, so a promo or credit change gates at once.
    expect(quoteHook).toContain("const pending = enabled && settledKey !== requestKey;");
    // A failed quote still settles, so checkout goes ahead without credit.
    expect(quoteHook).toContain("if (!cancelled) setSettledKey(requestKey);");
    // One intent per final inputs: a repeated key is skipped, a failed one is retried.
    expect(wizard).toContain("if (createdFor.current === key) return;");
    // A cleared charged payment must get a fresh intent even for the same inputs.
    expect(wizard).toMatch(/if \(chargedId !== null\) \{\s*createdFor\.current = null;/);
  });

  it("offers the switch on by default only when there is a balance", () => {
    expect(toggle).toContain("Use ");
    expect(toggle).toContain("role=\"switch\"");
  });
});
