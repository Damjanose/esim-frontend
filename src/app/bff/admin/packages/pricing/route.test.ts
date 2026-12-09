import { beforeEach, describe, expect, it, vi } from "vitest";

const backendFetch = vi.fn();
vi.mock("@/lib/backend", () => ({ backendFetch: (...args: unknown[]) => backendFetch(...args) }));

import { GET } from "./route";

describe("pricing list BFF", () => {
  beforeEach(() => {
    backendFetch.mockReset();
    backendFetch.mockResolvedValue({ ok: true, data: { packages: [] } });
  });

  it("forwards the provider query to the backend", async () => {
    await GET(new Request("http://x/bff/admin/packages/pricing?provider=esimhub", { headers: { Authorization: "Bearer t" } }));
    expect(backendFetch).toHaveBeenCalledWith("/admin/packages/pricing?provider=esimhub", { token: "t" });
  });

  it("sends no query when none was given", async () => {
    await GET(new Request("http://x/bff/admin/packages/pricing", { headers: { Authorization: "Bearer t" } }));
    expect(backendFetch).toHaveBeenCalledWith("/admin/packages/pricing", { token: "t" });
  });
});
