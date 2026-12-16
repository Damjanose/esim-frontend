import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("conversion quick wins wiring", () => {
  it("sends checkout_started to Ahrefs from the checkout page", () => {
    const section = read("src/app/checkout/CheckoutPriceSection.tsx");
    expect(section).toContain("<TrackEvent event={beginCheckoutEvent} />");
  });

  it("sends purchase_completed to Ahrefs once per transaction, with no personal data", () => {
    const conversion = read("src/app/account/[orderId]/PurchaseConversion.tsx");
    expect(conversion).toContain('track({ name: "purchase"');
    expect(conversion).toContain("claimOnce(`track_purchase_${transactionId}`)");
    const track = readFileSync("src/lib/track.ts", "utf8");
    expect(track).toContain("sendAhrefsEvent(event.name, ahrefsProps(event))");
    // Ahrefs props never include the transaction id.
    expect(track).toMatch(/case "purchase":\s*return \{ package: event.planId, country: event.country, value: event.value.toFixed\(2\) \};/);
  });

  it("shows Before you pay on checkout, after the payment or sign-in block", () => {
    const section = read("src/app/checkout/CheckoutPriceSection.tsx");
    const box = section.indexOf("<CheckoutReassurance");
    expect(box).toBeGreaterThan(section.indexOf("<CheckoutWizard"));
    expect(box).toBeGreaterThan(section.indexOf("Sign in to checkout"));
  });

  it("shows the invite only on a just-paid order, after the install section", () => {
    const page = read("src/app/account/[orderId]/page.tsx");
    expect(page).toContain('{isNew === "1" ? <PostPurchaseInvite /> : null}');
    expect(page.indexOf("<PostPurchaseInvite")).toBeGreaterThan(page.indexOf('id="install"'));
  });

  it("keeps the invite silent on a thank-you page: no error or loading copy", () => {
    const invite = read("src/app/account/[orderId]/PostPurchaseInvite.tsx");
    expect(invite).not.toMatch(/couldn.?t load|try again/i);
    expect(invite).toContain("/bff/user/referrals");
  });

  it("discloses the anonymous Ahrefs events in the privacy policy", () => {
    expect(read("src/content/legal.ts")).toContain("checkout started and purchase completed");
  });
});
