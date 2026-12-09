import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE } from "@/lib/session";
import { POST as postIntent } from "./intent/route";
import { POST as postTopupIntent } from "./topups/intent/route";
import { POST as postQuote } from "../checkout/quote/route";
import { POST as postCryptoIntent } from "./crypto/intent/route";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

const signedIn = `${ACCESS_COOKIE}=good-token`;

const paymentSession = {
  paymentId: "pay_1",
  checkoutUrl: "https://pay.example.com/c/1",
  amount: 1000,
  currency: "EUR",
  environment: "test"
};

function jsonRequest(url: string, body: unknown) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: signedIn },
    body: JSON.stringify(body)
  });
}

function sentBody(fetchMock: ReturnType<typeof vi.fn>): Record<string, unknown> {
  const call = fetchMock.mock.calls.at(-1);
  if (!call) throw new Error("fetch was not called");
  const [, init] = call as unknown as [string, RequestInit];
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

function sentPath(fetchMock: ReturnType<typeof vi.fn>): string {
  const call = fetchMock.mock.calls.at(-1);
  if (!call) throw new Error("fetch was not called");
  return new URL((call as unknown as [string])[0]).pathname;
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /bff/payments/intent useCredit", () => {
  it("maps use_credit true to useCredit true", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: paymentSession }));
    vi.stubGlobal("fetch", fetchMock);

    await postIntent(
      jsonRequest("http://localhost:3000/bff/payments/intent", { package_id: "pkg-1", use_credit: true })
    );

    expect(sentPath(fetchMock)).toBe("/api/payments/intent");
    expect(sentBody(fetchMock)).toEqual({ package_id: "pkg-1", useCredit: true });
  });

  it("leaves useCredit out when use_credit is false or missing", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: paymentSession }));
    vi.stubGlobal("fetch", fetchMock);

    await postIntent(
      jsonRequest("http://localhost:3000/bff/payments/intent", { package_id: "pkg-1", use_credit: false })
    );
    expect(sentBody(fetchMock)).not.toHaveProperty("useCredit");

    await postIntent(jsonRequest("http://localhost:3000/bff/payments/intent", { package_id: "pkg-1" }));
    expect(sentBody(fetchMock)).not.toHaveProperty("useCredit");
  });
});

describe("POST /bff/payments/topups/intent useCredit", () => {
  it("maps use_credit true to useCredit true", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: paymentSession }));
    vi.stubGlobal("fetch", fetchMock);

    await postTopupIntent(
      jsonRequest("http://localhost:3000/bff/payments/topups/intent", {
        order_id: 7,
        package_id: "pkg-1",
        use_credit: true
      })
    );

    expect(sentPath(fetchMock)).toBe("/api/payments/topups/intent");
    expect(sentBody(fetchMock)).toMatchObject({ useCredit: true, order_id: 7, package_id: "pkg-1" });
  });

  it("leaves useCredit out when use_credit is false", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: paymentSession }));
    vi.stubGlobal("fetch", fetchMock);

    await postTopupIntent(
      jsonRequest("http://localhost:3000/bff/payments/topups/intent", {
        order_id: 7,
        package_id: "pkg-1",
        use_credit: false
      })
    );

    expect(sentBody(fetchMock)).not.toHaveProperty("useCredit");
  });
});

describe("POST /bff/checkout/quote useCredit", () => {
  it("passes useCredit true through to the backend quote", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { finalCustomerPriceCents: 900 } }));
    vi.stubGlobal("fetch", fetchMock);

    await postQuote(jsonRequest("http://localhost:3000/bff/checkout/quote", { packageId: "pkg-1", useCredit: true }));

    expect(sentPath(fetchMock)).toBe("/api/payments/quote");
    expect(sentBody(fetchMock)).toEqual({ packageId: "pkg-1", useCredit: true });
  });

  it("leaves useCredit out unless the client sent true", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { finalCustomerPriceCents: 900 } }));
    vi.stubGlobal("fetch", fetchMock);

    await postQuote(jsonRequest("http://localhost:3000/bff/checkout/quote", { packageId: "pkg-1", useCredit: "yes" }));

    expect(sentBody(fetchMock)).toEqual({ packageId: "pkg-1" });
  });
});

describe("POST /bff/payments/crypto/intent useCredit", () => {
  it("passes useCredit true through to the backend", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { id: "x" } }));
    vi.stubGlobal("fetch", fetchMock);

    await postCryptoIntent(
      jsonRequest("http://localhost:3000/bff/payments/crypto/intent", {
        package_id: "pkg-1",
        network: "tron-usdt",
        use_credit: true
      })
    );

    expect(sentPath(fetchMock)).toBe("/api/payments/crypto/intent");
    expect(sentBody(fetchMock)).toMatchObject({ useCredit: true, package_id: "pkg-1", network: "tron-usdt" });
  });

  it("leaves useCredit out when the client did not send true", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ status: "success", data: { id: "x" } }));
    vi.stubGlobal("fetch", fetchMock);

    await postCryptoIntent(
      jsonRequest("http://localhost:3000/bff/payments/crypto/intent", { package_id: "pkg-1", network: "bsc-usdt" })
    );

    expect(sentBody(fetchMock)).not.toHaveProperty("useCredit");
  });
});
