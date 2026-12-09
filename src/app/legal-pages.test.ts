import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { landingContent } from "@/content/landing";
import { policyDocument, termsDocument } from "@/content/legal";

describe("legal pages and hydration-safe shell", () => {
  it("publishes footer links for support, contact, policy, and terms", () => {
    expect(landingContent.supportLinks).toEqual([
      { label: "Support", href: "#faq" },
      { label: "Contact", href: "mailto:esim2you@uplisoft.com" },
      { label: "Policy", href: "/policy" },
      { label: "Terms", href: "/terms" }
    ]);
  });

  it("has public policy and terms routes", () => {
    expect(existsSync("src/app/policy/page.tsx")).toBe(true);
    expect(existsSync("src/app/terms/page.tsx")).toBe(true);
  });

  it("suppresses root shell hydration warnings from browser-injected attributes", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");

    expect(layout).toContain("<html lang=\"en\" suppressHydrationWarning>");
    expect(layout).toMatch(/<body[\s\S]*?suppressHydrationWarning[\s\S]*?>[\s\S]*?{children}[\s\S]*?<\/body>/);
  });

  it("keeps the browser canvas aligned with the light app background during overscroll", () => {
    const globalCss = readFileSync("src/app/globals.css", "utf8");

    expect(globalCss).toContain("background: #ffffff;");
    expect(globalCss).not.toContain("background: #020916;");
  });

  it("uses the app logo asset for legal page branding instead of a generic icon", () => {
    const legalPage = readFileSync("src/app/LegalDocumentPage.tsx", "utf8");

    expect(legalPage).toContain('src="/app-logo.png"');
    expect(legalPage).not.toContain("Globe2");
  });

  it("describes the referral program in the terms with the current default numbers", () => {
    const referralSection = termsDocument.sections.find((section) => section.title === "Referral program");
    const termsText = JSON.stringify(termsDocument);

    expect(termsDocument.lastUpdated).toBe("December 9, 2026");
    expect(referralSection).toBeDefined();
    const referralText = referralSection?.paragraphs.join(" ") ?? "";
    expect(referralText).toContain("10%");
    expect(referralText).toContain("7 days");
    expect(referralText).toContain("50%");
    expect(referralText).toContain("12 months");
    expect(referralText).toContain("no cash value");
    expect(referralText).toContain("may change");
    expect(termsText).not.toContain("esim2you.com");
  });

  it("explains usage analytics in the privacy policy", () => {
    const policyText = JSON.stringify(policyDocument);

    expect(policyText).toContain("usage data");
    expect(policyText).toContain("approximate location (country, region, city)");
    expect(policyText).toContain("do not store your IP address");
    expect(policyText).toContain("13 months");
    expect(policyText).toContain("search text");
    expect(policyText).toContain("deleted with your account");
    expect(policyText).toContain("Share usage data");
  });
});
