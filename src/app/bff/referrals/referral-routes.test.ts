import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE } from "@/lib/session";
import { GET as getMyReferrals } from "@/app/bff/user/referrals/route";
import { GET as getPublicCode } from "./code/[code]/route";
import { GET as getAdminSettings, PATCH as patchAdminSettings } from "@/app/bff/admin/referrals/settings/route";
import { GET as getAdminReferrals } from "@/app/bff/admin/referrals/route";
import { POST as cancelAdminReferral } from "@/app/bff/admin/referrals/[id]/cancel/route";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

const signedIn = `${ACCESS_COOKIE}=good-token`;
const adminAuth = { Authorization: "Bearer admin-token" };

function lastFetchCall(fetchMock: ReturnType<typeof vi.fn>) {
  const call = fetchMock.mock.calls.at(-1);
  if (!call) throw new Error("fetch was not called");
  const [url, init] = call as unknown as [string, RequestInit];
  return { url: new URL(url), init };
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /bff/user/referrals", () => {
  it("calls the backend /referrals/me with the session token", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { enabled: false } }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await getMyReferrals(
      new Request("http://localhost:3000/bff/user/referrals", { headers: { cookie: signedIn } })
    );
    const { url, init } = lastFetchCall(fetchMock);

    expect(response.status).toBe(200);
    expect(url.pathname).toBe("/api/referrals/me");
    expect(init.method ?? "GET").toBe("GET");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer good-token");
  });
});

describe("GET /bff/referrals/code/[code]", () => {
  it("calls the public backend code check with the code encoded", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ status: "success", data: { valid: true, friendDiscountPct: 10 } })
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await getPublicCode(
      new Request("http://localhost:3000/bff/referrals/code/AB23CD45", {
        headers: { "x-forwarded-for": "203.0.113.9" }
      }),
      { params: Promise.resolve({ code: "AB23CD45" }) }
    );
    const payload = (await response.json()) as { data: { valid: boolean; friendDiscountPct: number } };
    const { url } = lastFetchCall(fetchMock);

    expect(response.status).toBe(200);
    expect(url.pathname).toBe("/api/referrals/code/AB23CD45");
    expect(payload.data).toEqual({ valid: true, friendDiscountPct: 10 });
  });

  it("encodes an odd code so it cannot change the backend path", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ status: "success", data: { valid: false, friendDiscountPct: 0 } })
    );
    vi.stubGlobal("fetch", fetchMock);

    await getPublicCode(new Request("http://localhost:3000/bff/referrals/code/x"), {
      params: Promise.resolve({ code: "a/b?c" })
    });
    const { url } = lastFetchCall(fetchMock);

    expect(url.pathname).toBe("/api/referrals/code/a%2Fb%3Fc");
  });
});

describe("admin referral routes", () => {
  it("GET settings reads /admin/referrals/settings", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { enabled: false } }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await getAdminSettings(
      new Request("http://localhost:3000/bff/admin/referrals/settings", { headers: adminAuth })
    );
    const { url, init } = lastFetchCall(fetchMock);

    expect(response.status).toBe(200);
    expect(url.pathname).toBe("/api/admin/referrals/settings");
    expect(init.method ?? "GET").toBe("GET");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer admin-token");
  });

  it("PATCH settings sends the body to the same backend path", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { enabled: true } }));
    vi.stubGlobal("fetch", fetchMock);
    const settings = { enabled: true, friendDiscountPct: 10, cashbackPct: 5 };

    const response = await patchAdminSettings(
      new Request("http://localhost:3000/bff/admin/referrals/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...adminAuth },
        body: JSON.stringify(settings)
      })
    );
    const { url, init } = lastFetchCall(fetchMock);

    expect(response.status).toBe(200);
    expect(url.pathname).toBe("/api/admin/referrals/settings");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual(settings);
  });

  it("PATCH settings rejects a body that is not JSON", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await patchAdminSettings(
      new Request("http://localhost:3000/bff/admin/referrals/settings", {
        method: "PATCH",
        headers: adminAuth,
        body: "not json"
      })
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("GET list forwards status and cursor", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { rows: [] } }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await getAdminReferrals(
      new Request("http://localhost:3000/bff/admin/referrals?status=pending&cursor=abc123", {
        headers: adminAuth
      })
    );
    const { url } = lastFetchCall(fetchMock);

    expect(response.status).toBe(200);
    expect(url.pathname).toBe("/api/admin/referrals");
    expect(url.searchParams.get("status")).toBe("pending");
    expect(url.searchParams.get("cursor")).toBe("abc123");
  });

  it("GET list sends no query string when none is given", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { rows: [] } }));
    vi.stubGlobal("fetch", fetchMock);

    await getAdminReferrals(new Request("http://localhost:3000/bff/admin/referrals", { headers: adminAuth }));
    const { url } = lastFetchCall(fetchMock);

    expect(url.search).toBe("");
  });

  it("POST cancel posts to /admin/referrals/:id/cancel", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { result: "cancelled" } }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await cancelAdminReferral(
      new Request("http://localhost:3000/bff/admin/referrals/r1/cancel", {
        method: "POST",
        headers: adminAuth
      }),
      { params: Promise.resolve({ id: "r1" }) }
    );
    const { url, init } = lastFetchCall(fetchMock);

    expect(response.status).toBe(200);
    expect(url.pathname).toBe("/api/admin/referrals/r1/cancel");
    expect(init.method).toBe("POST");
  });
});
