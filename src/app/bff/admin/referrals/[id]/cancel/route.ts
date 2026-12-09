import { proxyAdminJson } from "@/lib/admin-bff";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  return proxyAdminJson(request, `/admin/referrals/${encodeURIComponent(id)}/cancel`, { method: "POST" });
}
