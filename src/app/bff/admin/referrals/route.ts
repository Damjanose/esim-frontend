import { proxyAdminJson } from "@/lib/admin-bff";

const PARAMS = ["status", "cursor", "referrer"];

export function GET(request: Request) {
  const incoming = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  for (const key of PARAMS) {
    const value = incoming.get(key);
    // Emails can be longer than the 64-char limit used for status and cursor.
    if (value) query.set(key, value.slice(0, key === "referrer" ? 254 : 64));
  }
  const qs = query.toString();
  return proxyAdminJson(request, `/admin/referrals${qs ? `?${qs}` : ""}`);
}
