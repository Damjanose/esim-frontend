"use client";

import { useEffect } from "react";
import { trackWebEvent } from "@/lib/analytics-events";
import { refCookieString } from "@/lib/referral/refCookie";

/**
 * Runs once when a valid invite page opens: stores the code in the ref_code cookie
 * (read by checkout) and records referral_link_open, which the tracker sends only with consent.
 * Renders nothing.
 */
export function ReferralInviteEffects({ code }: { code: string }) {
  useEffect(() => {
    const cookie = refCookieString(code);
    if (!cookie) return;
    document.cookie = cookie;
    trackWebEvent({ type: "referral_link_open", code });
  }, [code]);
  return null;
}
