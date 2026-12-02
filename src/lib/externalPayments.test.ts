import { describe, expect, it } from "vitest";
import {
  CARD_ONLY,
  DEFAULT_CRYPTO_MIN_USDT,
  availableMethods,
  availableWebMethods,
  formatCountdown,
  isExternalPaymentId,
  isTxHash,
  normalizePaymentMethods,
  paymentReturnFailureReason,
  paypalFailureReason,
  shouldKeepPolling,
  successPath,
  type PaymentMethods
} from "./externalPayments";

describe("external payments helpers", () => {
  it("maps PayPal capture failures to the right failure page", () => {
    expect(paypalFailureReason(402, "payment_declined")).toBe("unpaid");
    expect(paypalFailureReason(402, "payment_failed")).toBe("unpaid");
    expect(paypalFailureReason(409, "payment_not_settled")).toBe("pending");
    expect(paypalFailureReason(409, "provisioning_in_progress")).toBe("setting_up");
    expect(paypalFailureReason(409, "payment_in_review")).toBe("review");
    expect(paypalFailureReason(409, "payment_refunded")).toBe("refunded");
    // PayPal outage: may or may not have captured, so neither "charged" nor "not charged".
    expect(paypalFailureReason(502, "paypal_error")).toBe("unconfirmed");
    expect(paypalFailureReason(504, undefined)).toBe("unconfirmed");
    expect(paypalFailureReason(409, "provisioning_needs_review")).toBe("provisioning");
    // Session expired before the capture ran: nothing was captured yet, sign in to finish.
    expect(paypalFailureReason(401, undefined)).toBe("signin");
    // Unrecognised refusals never claim the payment went through.
    expect(paypalFailureReason(404, undefined)).toBe("unconfirmed");
    expect(paypalFailureReason(400, undefined)).toBe("unconfirmed");
  });

  it("maps card / top-up / wallet return failures without claiming money moved when unknown", () => {
    expect(paymentReturnFailureReason(402, "payment_failed")).toBe("unpaid");
    expect(paymentReturnFailureReason(409, "payment_not_settled")).toBe("pending");
    expect(paymentReturnFailureReason(409, "provisioning_in_progress")).toBe("setting_up");
    expect(paymentReturnFailureReason(409, "provisioning_needs_review")).toBe("review");
    expect(paymentReturnFailureReason(502, "payment_outcome_unknown")).toBe("unconfirmed");
    expect(paymentReturnFailureReason(0, undefined)).toBe("unconfirmed");
    expect(paymentReturnFailureReason(503, undefined)).toBe("unconfirmed");
    expect(paymentReturnFailureReason(401, undefined)).toBe("signin");
    expect(paymentReturnFailureReason(404, undefined)).toBe("unconfirmed");
    // Paid, setup failed for a known reason (e.g. Airalo refused after the charge).
    expect(paymentReturnFailureReason(422, "provider_error")).toBe("provisioning");
  });


  it("always offers card first, then only the enabled methods", () => {
    expect(availableMethods(CARD_ONLY)).toEqual(["card"]);
    expect(
      availableMethods({
        card: true,
        paypal: true,
        crypto: true,
        cryptoNetworks: [{ id: "tron-usdt", label: "x" }],
        cryptoMinUsdt: 5
      })
    ).toEqual(["card", "paypal", "crypto"]);
    // Crypto switched on but no network configured: not offered.
    expect(availableMethods({ card: true, paypal: false, crypto: true, cryptoNetworks: [], cryptoMinUsdt: 5 })).toEqual(["card"]);
  });

  it("accepts only our pp_/cx_ ids", () => {
    expect(isExternalPaymentId("pp_abc-1_Z")).toBe(true);
    expect(isExternalPaymentId("cx_abc")).toBe(true);
    expect(isExternalPaymentId("pokpay-uuid")).toBe(false);
    expect(isExternalPaymentId("cx_../../admin")).toBe(false);
    expect(isExternalPaymentId(null)).toBe(false);
  });

  it("formats the invoice countdown", () => {
    const expires = "2026-10-30T10:30:00.000Z";
    expect(formatCountdown(expires, Date.parse("2026-10-30T10:00:00Z"))).toBe("30:00");
    expect(formatCountdown(expires, Date.parse("2026-10-30T10:29:51Z"))).toBe("0:09");
    expect(formatCountdown(expires, Date.parse("2026-10-30T10:30:00Z"))).toBeNull();
  });

  it("routes a finished plan to its order and a top-up back to its eSIM", () => {
    expect(successPath({ paymentId: "pp_1", kind: "package", order: { id: 42 } })).toBe("/account/42?new=1");
    expect(successPath({ paymentId: "pp_1", kind: "package", order: null })).toBeNull();
    expect(successPath({ paymentId: "cx_1", kind: "topup" }, 7)).toBe("/account/7?topup=1&payment=cx_1");
  });

  it("polls while pending, and briefly while a completed eSIM is still being set up", () => {
    expect(shouldKeepPolling({ status: "pending" }, 99)).toBe(true);
    expect(shouldKeepPolling({ status: "completed", order: { id: 1 } }, 0)).toBe(false);
    expect(shouldKeepPolling({ status: "completed", order: null }, 3)).toBe(true);
    expect(shouldKeepPolling({ status: "completed", order: null }, 24)).toBe(false);
    // Review / underpaid wait for an admin (auto-denied after 2h), so keep watching.
    expect(shouldKeepPolling({ status: "review" }, 0)).toBe(true);
    expect(shouldKeepPolling({ status: "underpaid" }, 0)).toBe(true);
    expect(shouldKeepPolling({ status: "denied" }, 0)).toBe(false);
    expect(shouldKeepPolling({ status: "expired" }, 0)).toBe(false);
  });

  it("offers only card and crypto on the web, never PayPal", () => {
    const all: PaymentMethods = { card: true, paypal: true, crypto: true, cryptoNetworks: [{ id: "bsc-usdt" as const, label: "x" }], cryptoMinUsdt: 5 };
    expect(availableWebMethods(all)).toEqual(["card", "crypto"]);
    expect(availableWebMethods({ ...all, crypto: false })).toEqual(["card"]);
    expect(availableWebMethods(CARD_ONLY)).toEqual(["card"]);
  });

  it("reads /payments/methods defensively", () => {
    expect(normalizePaymentMethods(null)).toEqual(CARD_ONLY);
    expect(normalizePaymentMethods("nope")).toEqual(CARD_ONLY);
    expect(
      normalizePaymentMethods({
        crypto: true,
        cryptoNetworks: [{ id: "tron-usdt", label: "Tron" }, { id: "eth-usdt", label: "Eth" }, null],
        cryptoMinUsdt: 10
      })
    ).toEqual({
      card: true,
      paypal: false,
      crypto: true,
      cryptoNetworks: [{ id: "tron-usdt", label: "Tron" }],
      cryptoMinUsdt: 10
    });
    // Crypto on without a usable network is off; a bad minimum falls back to the default.
    expect(normalizePaymentMethods({ crypto: true, cryptoNetworks: [], cryptoMinUsdt: -1 })).toMatchObject({
      crypto: false,
      cryptoMinUsdt: DEFAULT_CRYPTO_MIN_USDT
    });
  });

  it("recognises a tx hash per network", () => {
    const hex = "a".repeat(64);
    expect(isTxHash("tron-usdt", hex)).toBe(true);
    expect(isTxHash("tron-usdt", ` ${hex} `)).toBe(true);
    expect(isTxHash("bsc-usdt", hex)).toBe(false);
    expect(isTxHash("bsc-usdt", `0x${hex}`)).toBe(true);
    expect(isTxHash("bsc-usdt", `0x${hex}0`)).toBe(false);
    expect(isTxHash("tron-usdt", "not-a-hash")).toBe(false);
  });
});
