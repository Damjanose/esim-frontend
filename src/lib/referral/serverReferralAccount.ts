import { cache } from "react";
import { cookies } from "next/headers";
import { backendFetch } from "@/lib/backend";
import { ACCESS_COOKIE } from "@/lib/session";
import type { ReferralAccount } from "./types";

/**
 * Whether the referral program is on for the signed-in visitor, read on the server so
 * the invite tab is never rendered while the program is off. Signed out, or any error,
 * counts as off. Cached per request, so every account page and layout shares one call.
 */
export const isReferralProgramEnabled = cache(async (): Promise<boolean> => {
  const jar = await cookies();
  const accessToken = jar.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return false;
  try {
    const result = await backendFetch<ReferralAccount>("/referrals/me", { token: accessToken });
    return result.ok && result.data.enabled === true;
  } catch {
    return false;
  }
});
