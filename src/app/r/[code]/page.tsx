import { landingContent } from "@/content/landing";
import { LinkButton } from "@/app/components/Button";
import { headers } from "next/headers";
import { backendFetch, getClientIp } from "@/lib/backend";
import { refCookieValue } from "@/lib/referral/refCookie";
import type { PublicReferralCode } from "@/lib/referral/types";
import { Navbar } from "../../components/Navbar";
import { SiteFooter } from "../../SiteFooter";
import { ReferralInviteEffects } from "./ReferralInviteEffects";

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** A valid code with its friend discount, or null. Any error counts as invalid. */
async function loadInvite(rawCode: string): Promise<{ code: string; friendDiscountPct: number } | null> {
  const code = refCookieValue(safeDecode(rawCode));
  if (!code) return null;
  try {
    // Forward the visitor's IP: the backend limits code checks per IP, and without it every
    // visitor would share the web server's limit.
    const clientIp = getClientIp(new Request("http://local", { headers: await headers() }));
    const result = await backendFetch<PublicReferralCode>(`/referrals/code/${code}`, { clientIp });
    if (!result.ok || !result.data.valid) return null;
    return { code, friendDiscountPct: result.data.friendDiscountPct };
  } catch {
    return null;
  }
}

/**
 * Landing for a friend's referral invite (`/r/{code}`). With the app installed, universal /
 * App Links open the app first. Here the visitor sees the discount, the code, both store
 * buttons and a way to browse plans on the web.
 */
export default async function ReferralInvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const invite = await loadInvite(rawCode);
  const { appLinks } = landingContent;

  return (
    <main className="min-h-screen bg-surface text-onSurface">
      <Navbar />

      <section className="mx-auto w-full max-w-[520px] px-5 pb-24 pt-28">
        <p className="text-xs font-bold text-brandBlue">Invite from a friend</p>

        {invite ? (
          <>
            <h1 className="mt-3 font-display text-2xl font-black tracking-[-0.02em] text-brandInk sm:text-3xl">
              Your friend gave you {invite.friendDiscountPct}% off your first eSIM
            </h1>
            <p
              className="mt-6 rounded-[14px] bg-surfaceBright px-4 py-4 text-center font-display text-3xl font-black tracking-[0.16em] text-brandInk"
              aria-label={`Invite code ${invite.code}`}
            >
              {invite.code}
            </p>
            <p className="mt-3 text-sm text-onSurfaceVariant">
              Get eSIM2you, then enter this code at checkout. The discount is applied when you buy.
            </p>
            <ReferralInviteEffects code={invite.code} />
          </>
        ) : (
          <h1 className="mt-3 font-display text-2xl font-black tracking-[-0.02em] text-brandInk sm:text-3xl">
            This invite link isn&apos;t valid
          </h1>
        )}

        <div className="mt-6 flex flex-col gap-3">
          <LinkButton href={appLinks.ios.href} size="lg" hero={Boolean(invite)}>
            {appLinks.ios.label}
          </LinkButton>
          <LinkButton href={appLinks.android.href} size="lg" variant="tint">
            {appLinks.android.label}
          </LinkButton>
          <LinkButton href="/destinations" size="lg" variant="tint">
            Browse plans on the web
          </LinkButton>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
