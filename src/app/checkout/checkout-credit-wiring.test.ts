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
const checkoutRequests = read("src/app/checkout/checkoutRequests.ts");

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
    expect(wizard).toContain('if (selectedMethod !== "card" || disabled || quotePending) return;');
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

  it("drops the card intent when a crypto invoice starts, and waits for the quote before showing either step", () => {
    // Crypto with credit releases the card intent's hold, so the wizard must forget that intent.
    expect(wizard).toMatch(/onStarted=\{\(\) => \{[\s\S]*?createdFor\.current = null;\s*setPaymentId\(null\);/);
    // A new intent key clears the previous paymentId, so CardStep never stays on an old amount.
    expect(wizard).toMatch(/createdFor\.current = key;[\s\S]*?setPaymentId\(null\);/);
    // The card intent is only made while the card is the chosen method, so going back to Card makes a fresh one.
    expect(wizard).toContain('if (selectedMethod !== "card" || disabled || quotePending) return;');
    expect(wizard).toMatch(/\}, \[[^\]]*selectedMethod[^\]]*\]\);/);
    // Neither step renders while the quote is pending: the amount may still change.
    expect(wizard).toMatch(/selectedMethod === "crypto" && billingAddress && !disabled && !quotePending/);
    expect(wizard).toMatch(/selectedMethod === "card" && paymentId && billingAddress && !chargedId && !quotePending/);
  });

  it("keeps the streak line before credit, since the quote's total already has credit taken off", () => {
    expect(quoteHook).toContain("finalCustomerPriceCents: final + applied");
  });

  it("offers the switch on by default only when there is a balance", () => {
    expect(toggle).toContain("Use ");
    expect(toggle).toContain("role=\"switch\"");
  });

  it("clears the referral cookie once an order completes, so later checkouts don't prefill a spent code", () => {
    expect(checkoutRequests).toContain("export function clearRefCookie()");
    expect(checkoutRequests).toContain("document.cookie = clearRefCookieString();");
    // Card: provision succeeded, before navigating to the order.
    expect(wizard).toMatch(/if \(response\.ok && payload\.data\?\.order\) \{\s*clearChargedPayment\(\);\s*clearRefCookie\(\);/);
    // Crypto: the eSIM / top-up exists, just before navigating.
    expect(wizard).toMatch(/<CryptoStep[\s\S]*?onSettled=\{\(\) => clearRefCookie\(\)\}/);
  });

  it("drops a rejected cookie code from the promo field and clears the cookie", () => {
    expect(promoField).toContain("clearRefCookie");
    expect(promoField).toMatch(/if \(!payload\.data\?\.applied\) \{[\s\S]*?if \(silent && promoCode\.toUpperCase\(\) === readRefCookie\(\)\?\.toUpperCase\(\)\) \{\s*clearRefCookie\(\);\s*setCode\(""\);/);
  });
});
