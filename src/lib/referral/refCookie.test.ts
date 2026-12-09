import { describe, expect, it } from "vitest";
import { REF_COOKIE, clearRefCookieString, refCookieString, refCookieValue } from "./refCookie";

describe("referral cookie", () => {
  it("normalises the code and accepts only the referral alphabet", () => {
    expect(refCookieValue(" ab3cd4ef ")).toBe("AB3CD4EF");
    expect(refCookieValue("AB3CD4EF")).toBe("AB3CD4EF");
    expect(refCookieValue("ZZ22334K")).toBe("ZZ22334K");
  });

  it("rejects codes outside ^[A-Z2-9]{8}$", () => {
    expect(refCookieValue("AB3CD4E")).toBeNull();
    expect(refCookieValue("AB3CD4EFX")).toBeNull();
    expect(refCookieValue("AB3CD4E0")).toBeNull();
    expect(refCookieValue("AB3CD4E1")).toBeNull();
    expect(refCookieValue("AB3CD4E-")).toBeNull();
    expect(refCookieValue("AB3 D4EF")).toBeNull();
    expect(refCookieValue("")).toBeNull();
  });

  it("uses the ref_code cookie for 30 days, lax, site-wide", () => {
    expect(REF_COOKIE).toEqual({ name: "ref_code", maxAge: 30 * 24 * 3600, sameSite: "lax", path: "/" });
  });

  it("builds the document.cookie string only for a valid code", () => {
    expect(refCookieString("ab3cd4ef")).toBe("ref_code=AB3CD4EF; Max-Age=2592000; Path=/; SameSite=Lax");
    expect(refCookieString("nope")).toBeNull();
  });

  it("builds the document.cookie string that expires the ref_code cookie on the same path", () => {
    expect(clearRefCookieString()).toBe("ref_code=; Max-Age=0; Path=/; SameSite=Lax");
  });
});
