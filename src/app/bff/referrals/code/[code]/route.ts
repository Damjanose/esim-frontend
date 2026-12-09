import { backendFetch, getClientIp } from "@/lib/backend";
import { errorJson, successJson } from "@/lib/route-response";
import type { PublicReferralCode } from "@/lib/referral/types";

type RouteContext = {
  params: Promise<{ code: string }>;
};

/** Public: the landing page checks a referral code before showing the discount. */
export async function GET(request: Request, context: RouteContext) {
  const { code } = await context.params;

  const result = await backendFetch<PublicReferralCode>(`/referrals/code/${encodeURIComponent(code)}`, {
    clientIp: getClientIp(request)
  });

  if (!result.ok) {
    return errorJson(result.message, result.status);
  }

  return successJson(result.data);
}
