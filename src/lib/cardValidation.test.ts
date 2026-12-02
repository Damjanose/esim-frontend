import { describe, expect, it } from "vitest";
import {
  detectCardBrand,
  formatCardNumber,
  formatExpiration,
  formatSecurityCode,
  hasCardErrors,
  luhnValid,
  validateCard
} from "./cardValidation";

describe("formatCardNumber", () => {
  it("groups digits into 4s and strips non-digits", () => {
    expect(formatCardNumber("4111 1111-1111/1111")).toBe("4111 1111 1111 1111");
  });

  it("caps at 19 digits", () => {
    expect(formatCardNumber("1".repeat(30))).toBe(
      formatCardNumber("1".repeat(19))
    );
  });
});

describe("formatExpiration", () => {
  it("inserts a slash after the month once a third digit is typed", () => {
    expect(formatExpiration("1")).toBe("1");
    expect(formatExpiration("12")).toBe("12");
    expect(formatExpiration("129")).toBe("12/9");
    expect(formatExpiration("1299")).toBe("12/99");
  });

  it("caps at MM/YY", () => {
    expect(formatExpiration("129999999")).toBe("12/99");
  });
});

describe("validateCard", () => {
  const valid = { cardNumber: "4111 1111 1111 1111", expiration: "12/99", securityCode: "123" };

  it("accepts a fully filled-in card", () => {
    expect(hasCardErrors(validateCard(valid))).toBe(false);
  });

  it("flags a card number that's too short", () => {
    const errors = validateCard({ ...valid, cardNumber: "4111 11" });
    expect(errors.cardNumber).toBe("invalid");
  });

  it("flags an expiration in the past", () => {
    const errors = validateCard({ ...valid, expiration: "01/20" });
    expect(errors.expiration).toBe("expired");
  });

  it("flags an invalid month", () => {
    const errors = validateCard({ ...valid, expiration: "13/99" });
    expect(errors.expiration).toBe("invalid");
  });

  it("flags a CVV shorter than 3 digits", () => {
    const errors = validateCard({ ...valid, securityCode: "12" });
    expect(errors.securityCode).toBe("invalid");
  });

  it("flags every field as required when blank", () => {
    const errors = validateCard({ cardNumber: "", expiration: "", securityCode: "" });
    expect(errors.cardNumber).toBe("required");
    expect(errors.expiration).toBe("required");
    expect(errors.securityCode).toBe("required");
  });
});

describe("card brands", () => {
  it("detects the brand from the leading digits", () => {
    expect(detectCardBrand("4111")).toBe("visa");
    expect(detectCardBrand("5500 0000")).toBe("mastercard");
    expect(detectCardBrand("2221 00")).toBe("mastercard");
    expect(detectCardBrand("3782")).toBe("amex");
    expect(detectCardBrand("")).toBe("unknown");
  });

  it("groups Amex as 4-6-5 and caps it at 15 digits", () => {
    expect(formatCardNumber("378282246310005999")).toBe("3782 822463 10005");
  });

  it("takes a 4-digit CVV for Amex and 3 otherwise", () => {
    expect(formatSecurityCode("12345", "amex")).toBe("1234");
    expect(formatSecurityCode("12345", "visa")).toBe("123");
    const amex = { cardNumber: "3782 822463 10005", expiration: "12/99", securityCode: "123" };
    expect(validateCard(amex).securityCode).toBe("invalid");
    expect(hasCardErrors(validateCard({ ...amex, securityCode: "1234" }))).toBe(false);
  });

  it("rejects a number that fails the Luhn check", () => {
    expect(luhnValid("4111111111111111")).toBe(true);
    expect(luhnValid("4111111111111112")).toBe(false);
    expect(validateCard({ cardNumber: "4111 1111 1111 1112", expiration: "12/99", securityCode: "123" }).cardNumber).toBe(
      "invalid"
    );
  });

  it("pads a single-digit month above 1 and still accepts this month", () => {
    expect(formatExpiration("5")).toBe("05/");
    const now = new Date(2026, 11, 2);
    expect(validateCard({ cardNumber: "4111 1111 1111 1111", expiration: "12/26", securityCode: "123" }, now).expiration).toBeUndefined();
    expect(validateCard({ cardNumber: "4111 1111 1111 1111", expiration: "11/26", securityCode: "123" }, now).expiration).toBe("expired");
  });
});
