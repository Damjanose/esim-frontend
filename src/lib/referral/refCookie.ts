/** Referral codes: 8 characters from A-Z and 2-9 (no 0, 1). Matches the backend's code format. */
const REFERRAL_CODE_PATTERN = /^[A-Z2-9]{8}$/;

/** Cookie that carries a friend's referral code into checkout. Read by the checkout promo field. */
export const REF_COOKIE = {
  name: "ref_code",
  maxAge: 30 * 24 * 3600,
  sameSite: "lax",
  path: "/"
} as const;

/** The code in its stored form (trimmed, upper case), or null when it isn't a referral code. */
export function refCookieValue(code: string): string | null {
  const normalised = code.trim().toUpperCase();
  return REFERRAL_CODE_PATTERN.test(normalised) ? normalised : null;
}

/** The `document.cookie` assignment that stores a valid referral code, or null for anything else. */
export function refCookieString(code: string): string | null {
  const value = refCookieValue(code);
  if (!value) return null;
  return `${REF_COOKIE.name}=${value}; Max-Age=${REF_COOKIE.maxAge}; Path=${REF_COOKIE.path}; SameSite=Lax`;
}

/** The `document.cookie` assignment that expires the referral cookie, on the same path it was set on. */
export function clearRefCookieString(): string {
  return `${REF_COOKIE.name}=; Max-Age=0; Path=${REF_COOKIE.path}; SameSite=Lax`;
}
