"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { formatDate } from "@/lib/accountEsims";
import { trackWebEvent } from "@/lib/analytics-events";
import { formatMoney } from "@/lib/insights/format";
import type { ReferralAccount } from "@/lib/referral/types";
import { Button } from "../components/Button";

/** Referral money is stored as EUR cents. */
const eur = (cents: number) => formatMoney({ byCurrency: { eur: cents }, unknownCount: 0 });

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Account > Invite friends: the signed-in user's referral code, balance and history. */
export function ReferralSection() {
  const [account, setAccount] = useState<ReferralAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/bff/user/referrals")
      .then(async (response) => {
        if (!response.ok) throw new Error("request failed");
        const payload = (await response.json()) as { data?: ReferralAccount };
        if (!payload.data) throw new Error("missing data");
        return payload.data;
      })
      .then((data) => {
        if (!cancelled) setAccount(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div aria-busy="true" className="h-[260px] animate-pulse rounded-[18px] bg-surface" />
    );
  }

  if (failed || !account) {
    return (
      <p className="rounded-[18px] border border-error/30 bg-surface px-5 py-4 text-sm text-onSurfaceVariant">
        We couldn&apos;t load your invite code. Please try again later.
      </p>
    );
  }

  if (!account.enabled) return null;

  const { code, shareUrl, balance, history } = account;
  if (!account.eligible || !code || !shareUrl) {
    return (
      <p className="rounded-[18px] border border-outline/60 bg-surface px-5 py-4 text-sm text-onSurfaceVariant shadow-brandCard">
        Buy your first eSIM to get your invite code.
      </p>
    );
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      trackWebEvent({ type: "referral_share", channel: "copy" });
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be denied; the link stays selectable on screen.
    }
  }

  async function shareLink() {
    if (typeof navigator.share !== "function") {
      await copyLink();
      return;
    }
    try {
      await navigator.share({ title: "eSIM2you", text: `Get an eSIM with my invite code ${code}`, url: shareUrl });
      trackWebEvent({ type: "referral_share", channel: "share" });
    } catch {
      // The user closed the share sheet, or sharing failed: nothing to record.
    }
  }

  const rules = `Your friend gets ${account.friendDiscountPct}% off their first eSIM. You get ${account.cashbackPct}% back as credit, usable for up to ${account.maxCreditSharePct}% of a purchase.`;

  return (
    <div className="space-y-5">
      <section className="rounded-[18px] border border-outline/60 bg-surface p-5 shadow-brandCard">
        <p className="text-xs text-onSurfaceVariant">Your invite code</p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="break-all font-display text-3xl font-black tracking-[0.08em] text-brandInk">{code}</span>
          <Button onClick={() => void copyLink()} size="sm" variant="tint">
            {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>

        <p className="mt-4 break-all rounded-[12px] border border-outline/60 bg-surfaceBright px-4 py-3 font-mono text-xs text-brandInk">
          {shareUrl}
        </p>
        <Button className="mt-3 w-full" onClick={() => void shareLink()} variant="lit">
          <Share2 aria-hidden="true" size={16} />
          Share your link
        </Button>

        <p className="mt-4 text-sm text-onSurfaceVariant">{rules}</p>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-[18px] border border-outline/60 bg-surface p-4 shadow-brandCard">
          <p className="text-xs text-onSurfaceVariant">Available</p>
          <p className="mt-1 font-display text-2xl font-black text-brandInk">{eur(balance.availableCents)}</p>
        </div>
        <div className="rounded-[18px] border border-outline/60 bg-surface p-4 shadow-brandCard">
          <p className="text-xs text-onSurfaceVariant">Pending</p>
          <p className="mt-1 font-display text-2xl font-black text-brandInk">{eur(balance.pendingCents)}</p>
        </div>
        <p className="col-span-2 text-sm text-onSurfaceVariant">
          {balance.nextExpiry
            ? `Next expiry: ${formatDate(balance.nextExpiry)}${balance.expiringSoonCents > 0 ? ` (${eur(balance.expiringSoonCents)})` : ""}`
            : "No credit expiring soon."}
        </p>
      </section>

      <section className="rounded-[18px] border border-outline/60 bg-surface shadow-brandCard">
        <h3 className="px-5 pt-4 text-label-caps uppercase text-onSurfaceVariant">History</h3>
        {history.length === 0 ? (
          <p className="px-5 py-4 text-sm text-onSurfaceVariant">No referrals yet.</p>
        ) : (
          <ul className="divide-y divide-outline/60">
            {history.map((row, index) => (
              <li className="flex items-center justify-between gap-3 px-5 py-3 text-sm" key={`${row.date}-${index}`}>
                <div>
                  <p className="font-bold text-brandInk">{formatDate(row.date)}</p>
                  <p className="text-xs text-onSurfaceVariant">
                    {capitalise(row.status)} · Available from {formatDate(row.availableAt)}
                  </p>
                </div>
                <span className="font-bold text-brandInk">{eur(row.cashbackCents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
