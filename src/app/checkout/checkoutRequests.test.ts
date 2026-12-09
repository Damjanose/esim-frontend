import { describe, expect, it } from "vitest";
import { initialPromo, intentBody, quoteBody, readRefCookie } from "./checkoutRequests";

describe("initialPromo", () => {
  it("prefers the stored package promo over the referral cookie", () => {
    expect(initialPromo("PARTNER1", "ab3cd4ef")).toBe("PARTNER1");
  });

  it("falls back to the cookie code, normalised to upper case", () => {
    expect(initialPromo(null, "ab3cd4ef")).toBe("AB3CD4EF");
  });

  it("ignores a cookie value that is not a referral code", () => {
    expect(initialPromo(null, "not a code")).toBeNull();
    expect(initialPromo(null, "")).toBeNull();
  });

  it("returns null when nothing is stored and there is no cookie", () => {
    expect(initialPromo(null, null)).toBeNull();
    expect(initialPromo(null, undefined)).toBeNull();
  });
});

describe("readRefCookie", () => {
  it("returns null without a document (server render)", () => {
    expect(readRefCookie()).toBeNull();
  });
});

describe("quoteBody", () => {
  it("sends packageId and promoCode, leaving out useCredit when false", () => {
    expect(quoteBody({ packageId: "pkg-a", promoCode: "FRIEND10", useCredit: false })).toEqual({
      packageId: "pkg-a",
      promoCode: "FRIEND10"
    });
  });

  it("adds useCredit only when true, and the order id when topping up", () => {
    expect(quoteBody({ packageId: "pkg-a", promoCode: null, useCredit: true })).toEqual({
      packageId: "pkg-a",
      useCredit: true
    });
    expect(quoteBody({ packageId: "pkg-a", orderId: 7, useCredit: true })).toEqual({
      packageId: "pkg-a",
      orderId: 7,
      useCredit: true
    });
  });
});

describe("intentBody", () => {
  it("sends use_credit only when the switch is on and credit applies", () => {
    expect(intentBody({ packageId: "pkg-a", promoCode: null, useCredit: true, creditAppliedCents: 150 })).toEqual({
      package_id: "pkg-a",
      use_credit: true
    });
  });

  it("leaves use_credit out when the switch is off", () => {
    expect(intentBody({ packageId: "pkg-a", promoCode: "FRIEND10", useCredit: false, creditAppliedCents: 150 })).toEqual({
      package_id: "pkg-a",
      promo_code: "FRIEND10"
    });
  });

  it("leaves use_credit out when nothing would be applied", () => {
    expect(intentBody({ packageId: "pkg-a", promoCode: null, useCredit: true, creditAppliedCents: 0 })).toEqual({
      package_id: "pkg-a"
    });
  });
});
