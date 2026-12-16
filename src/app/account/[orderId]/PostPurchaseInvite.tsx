"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Gift, Share2 } from "lucide-react";
import { copyReferralLink, shareReferralLink } from "@/lib/referral/share";
import type { ReferralAccount } from "@/lib/referral/types";
import { Button } from "../../components/Button";

/**
 * Thank-you page invite: a new buyer is the most likely person to share. Shown only on a
 * just-paid order (?new=1). Renders nothing while loading, on any failure, when the program
 * is off or the buyer has no code yet, so a thank-you page never shows an error.
 */
export function PostPurchaseInvite() {
  const [account, setAccount] = useState<ReferralAccount | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/bff/user/referrals")
      .then(async (response) => (response.ok ? ((await response.json()) as { data?: ReferralAccount }).data ?? null : null))
      .then((data) => {
        if (!cancelled && data) setAccount(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!account?.enabled || !account.eligible || !account.code || !account.shareUrl) return null;
  const { code, shareUrl } = account;

  async function copy() {
    if (await copyReferralLink(shareUrl)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <section
      aria-labelledby="post-purchase-invite"
      className="mt-6 rounded-[20px] border border-brandBlue/30 bg-brandBlue/5 p-5 shadow-brandCard sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-display text-xl font-black text-brandInk" id="post-purchase-invite">
        <Gift aria-hidden="true" className="text-brandBlue" size={20} />
        Travelling with friends?
      </h2>
      <p className="mt-2 text-sm leading-6 text-onSurfaceVariant">
        Give them {account.friendDiscountPct}% off their first eSIM with your code. You get {account.cashbackPct}% of
        what they pay back as credit for your next trip.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-outline/60 bg-surface px-4 py-3">
        <span className="break-all font-display text-2xl font-black tracking-[0.08em] text-brandInk">{code}</span>
        <div className="flex gap-2">
          <Button onClick={() => void copy()} size="sm" variant="tint">
            {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button onClick={() => void shareReferralLink(code, shareUrl)} size="sm" variant="lit">
            <Share2 aria-hidden="true" size={16} />
            Share
          </Button>
        </div>
      </div>
      <Link className="mt-3 inline-block text-xs font-bold text-brandBlue underline-offset-2 hover:underline" href="/profile?tab=invite">
        See your invites and credit
      </Link>
    </section>
  );
}
