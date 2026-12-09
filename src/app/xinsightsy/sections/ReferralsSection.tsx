"use client";

import { formatMoney } from "@/lib/insights/format";
import type { ReferralsData } from "@/lib/insights/types";
import { SectionState } from "../ui/SectionState";
import { StatTile } from "../ui/StatTile";
import type { InsightsSectionProps } from "../ui/filters";
import { useInsightsReport } from "../useInsightsReport";

/** Referral money is stored as EUR cents. */
const eur = (cents: number) => formatMoney({ byCurrency: { eur: cents }, unknownCount: 0 });

export function ReferralsSection({ token, filters, onUnauthorized, refreshKey }: InsightsSectionProps) {
  const { state, data, retry } = useInsightsReport<ReferralsData>("referrals", token, filters, { onUnauthorized, refreshKey });
  const ready = data?.data ?? null;
  const allZero = ready
    ? [ready.shares, ready.linkOpens, ready.friendPurchases, ready.blocked, ready.cashbackEarnedCents, ready.creditSpentCents, ready.creditOutstandingCents].every((value) => value === 0)
    : true;
  const status = state === "ready" && allZero ? "empty" : state;

  return (
    <section aria-labelledby="insights-referrals" className="space-y-4">
      <h2 id="insights-referrals" className="font-display text-xl font-black text-midnight">Referrals</h2>
      <p className="text-sm text-midnight/60">How the referral program did in this range. Money is what it cost or what customers hold.</p>
      <SectionState state={status} onRetry={retry} emptyText="No referral activity in this range">
        {ready ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Shares" value={ready.shares} />
            <StatTile label="Link opens" value={ready.linkOpens} />
            <StatTile label="Friend purchases" value={ready.friendPurchases} />
            <StatTile label="Blocked" value={ready.blocked} />
            <StatTile label="Cashback earned" value={eur(ready.cashbackEarnedCents)} />
            <StatTile label="Credit spent" value={eur(ready.creditSpentCents)} />
            <StatTile label="Credit outstanding" value={eur(ready.creditOutstandingCents)} hint="owed to customers" />
          </div>
        ) : null}
      </SectionState>
    </section>
  );
}
