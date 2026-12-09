import { proxyAdminJson } from "@/lib/admin-bff";

const PARAMS = ["status", "cursor"];

export function GET(request: Request) {
  const incoming = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  for (const key of PARAMS) {
    const value = incoming.get(key);
    if (value) query.set(key, value.slice(0, 64));
  }
  const qs = query.toString();
  return proxyAdminJson(request, `/admin/referrals${qs ? `?${qs}` : ""}`);
}
