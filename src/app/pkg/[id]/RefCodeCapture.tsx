"use client";

import { useEffect } from "react";
import { refCookieString } from "@/lib/referral/refCookie";

/**
 * Stores a `?ref=` or `?code=` referral code from this link in the same cookie the
 * /r/[code] route sets. Checkout then pre-fills the partner / referral code field.
 * Invalid codes are ignored. Renders nothing.
 */
export function RefCodeCapture() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("ref") ?? params.get("code");
    if (!code) return;
    const cookie = refCookieString(code);
    if (cookie) document.cookie = cookie;
  }, []);
  return null;
}
