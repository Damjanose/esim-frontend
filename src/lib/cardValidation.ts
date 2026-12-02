export type CardBrand =
  | "visa"
  | "mastercard"
  | "amex"
  | "discover"
  | "jcb"
  | "diners"
  | "unionpay"
  | "maestro"
  | "unknown";

type CardBrandSpec = {
  brand: CardBrand;
  label: string;
  test: (digits: string) => boolean;
  lengths: number[];
  groups: number[];
  cvvLength: number;
};

function inRange(digits: string, from: number, to: number, width: number): boolean {
  if (digits.length < width) {
    const prefix = Number(digits.padEnd(width, "0"));
    const upper = Number(digits.padEnd(width, "9"));
    return upper >= from && prefix <= to;
  }
  const value = Number(digits.slice(0, width));
  return value >= from && value <= to;
}

const CARD_BRANDS: CardBrandSpec[] = [
  {
    brand: "amex",
    label: "American Express",
    test: (d) => /^3[47]/.test(d),
    lengths: [15],
    groups: [4, 6, 5],
    cvvLength: 4
  },
  {
    brand: "diners",
    label: "Diners Club",
    test: (d) => /^3(?:0[0-5]|[68])/.test(d),
    lengths: [14, 16, 19],
    groups: [4, 6, 4],
    cvvLength: 3
  },
  {
    brand: "jcb",
    label: "JCB",
    test: (d) => inRange(d, 3528, 3589, 4),
    lengths: [16, 17, 18, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3
  },
  {
    brand: "maestro",
    label: "Maestro",
    test: (d) => /^(?:5018|5020|5038|5893|6304|6759|676[123])/.test(d),
    lengths: [12, 13, 14, 15, 16, 17, 18, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3
  },
  {
    brand: "discover",
    label: "Discover",
    test: (d) => /^6011/.test(d) || /^65/.test(d) || inRange(d, 644, 649, 3) || inRange(d, 622126, 622925, 6),
    lengths: [16, 17, 18, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3
  },
  {
    brand: "unionpay",
    label: "UnionPay",
    test: (d) => /^62/.test(d),
    lengths: [16, 17, 18, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3
  },
  {
    brand: "mastercard",
    label: "Mastercard",
    test: (d) => /^5[1-5]/.test(d) || inRange(d, 2221, 2720, 4),
    lengths: [16],
    groups: [4, 4, 4, 4],
    cvvLength: 3
  },
  {
    brand: "visa",
    label: "Visa",
    test: (d) => /^4/.test(d),
    lengths: [13, 16, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3
  }
];

const UNKNOWN_BRAND: CardBrandSpec = {
  brand: "unknown",
  label: "",
  test: () => true,
  lengths: [12, 13, 14, 15, 16, 17, 18, 19],
  groups: [4, 4, 4, 4, 3],
  cvvLength: 3
};

function specFor(brand: CardBrand): CardBrandSpec {
  return CARD_BRANDS.find((spec) => spec.brand === brand) ?? UNKNOWN_BRAND;
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function detectCardBrand(value: string): CardBrand {
  const digits = digitsOnly(value);
  if (!digits) return "unknown";
  return (CARD_BRANDS.find((spec) => spec.test(digits)) ?? UNKNOWN_BRAND).brand;
}

export function cardBrandLabel(brand: CardBrand): string {
  return specFor(brand).label;
}

export function validCardLengths(brand: CardBrand): number[] {
  return specFor(brand).lengths;
}

export function expectedSecurityCodeLength(brand: CardBrand): number {
  return specFor(brand).cvvLength;
}

export function maxCardDigits(brand: CardBrand): number {
  return Math.max(...specFor(brand).lengths);
}

export function formatSecurityCode(value: string, brand: CardBrand): string {
  return digitsOnly(value).slice(0, expectedSecurityCodeLength(brand));
}

export type CardField = "cardNumber" | "expiration" | "securityCode";
export type CardFieldError = "required" | "invalid" | "expired";
export type CardFieldErrors = Partial<Record<CardField, CardFieldError>>;

export type CardFormData = {
  cardNumber: string;
  expiration: string;
  securityCode: string;
};

export function formatCardNumber(value: string): string {
  const brand = detectCardBrand(value);
  const spec = specFor(brand);
  const digits = digitsOnly(value).slice(0, maxCardDigits(brand));
  const parts: string[] = [];
  let offset = 0;
  for (const size of spec.groups) {
    if (offset >= digits.length) break;
    parts.push(digits.slice(offset, offset + size));
    offset += size;
  }
  if (offset < digits.length) parts.push(digits.slice(offset));
  return parts.filter(Boolean).join(" ");
}

export function formatExpiration(value: string): string {
  const digits = digitsOnly(value).slice(0, 4);
  if (digits.length === 0) return "";
  if (digits.length === 1) return digits === "0" || digits === "1" ? digits : `0${digits}/`;
  const month = digits.slice(0, 2);
  const year = digits.slice(2);
  return year ? `${month}/${year}` : month;
}

export function luhnValid(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length < 12) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

export function validateCard(data: CardFormData, now: Date = new Date()): CardFieldErrors {
  const errors: CardFieldErrors = {};
  const brand = detectCardBrand(data.cardNumber);
  const cardDigits = digitsOnly(data.cardNumber);

  if (!cardDigits) {
    errors.cardNumber = "required";
  } else if (!validCardLengths(brand).includes(cardDigits.length) || !luhnValid(cardDigits)) {
    errors.cardNumber = "invalid";
  }

  const expirationDigits = digitsOnly(data.expiration);
  if (!expirationDigits) {
    errors.expiration = "required";
  } else if (expirationDigits.length !== 4) {
    errors.expiration = "invalid";
  } else {
    const month = parseInt(expirationDigits.slice(0, 2), 10);
    const year = 2000 + parseInt(expirationDigits.slice(2), 10);
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (month < 1 || month > 12) {
      errors.expiration = "invalid";
    } else if (year < currentYear || (year === currentYear && month < currentMonth)) {
      errors.expiration = "expired";
    }
  }

  const cvvDigits = digitsOnly(data.securityCode);
  if (!cvvDigits) {
    errors.securityCode = "required";
  } else if (cvvDigits.length !== expectedSecurityCodeLength(brand)) {
    errors.securityCode = "invalid";
  }

  return errors;
}

export function hasCardErrors(errors: CardFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
