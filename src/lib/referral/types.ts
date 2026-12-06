/** Shape of GET /api/referrals/me (backend src/services/referral/referralAccount.service.ts). Dates arrive as ISO strings. */

export type ReferralHistoryRow = {
  date: string;
  status: string;
  cashbackCents: number;
  availableAt: string;
};

export type ReferralAccount =
  | { enabled: false }
  | {
      enabled: true;
      eligible: boolean;
      code?: string;
      shareUrl?: string;
      friendDiscountPct: number;
      cashbackPct: number;
      maxCreditSharePct: number;
      balance: {
        availableCents: number;
        pendingCents: number;
        expiringSoonCents: number;
        nextExpiry: string | null;
      };
      history: ReferralHistoryRow[];
    };

/** GET /api/referrals/code/:code (public). */
export type PublicReferralCode = {
  valid: boolean;
  friendDiscountPct: number;
};
