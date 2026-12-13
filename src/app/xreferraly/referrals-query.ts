export type ReferralsQuery = {
  status?: string | null;
  referrer?: string | null;
  cursor?: string | null;
};

/** Builds the BFF list path, keeping the status and referrer filters on every page. */
export function buildReferralsPath({ status, referrer, cursor }: ReferralsQuery): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (referrer) params.set("referrer", referrer);
  if (cursor) params.set("cursor", cursor);
  const query = params.toString();
  return query ? `/bff/admin/referrals?${query}` : "/bff/admin/referrals";
}
