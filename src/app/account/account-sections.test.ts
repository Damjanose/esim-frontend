import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const accountPage = readFileSync("src/app/account/page.tsx", "utf8");
const detailPage = readFileSync("src/app/account/[orderId]/page.tsx", "utf8");
const referralSection = readFileSync("src/app/account/ReferralSection.tsx", "utf8");
const profileTabs = readFileSync("src/app/profile/ProfileTabs.tsx", "utf8");

describe("account plan sections", () => {
  it("splits plans into active, ready, and history", () => {
    expect(accountPage).toContain("resolveOrderSections");
    expect(accountPage).toContain('title="Active plan"');
    expect(accountPage).toContain('title="Ready to use"');
    expect(accountPage).toContain('title="History"');
  });

  it("asks for the active plan before the list, so the list reflects any expiry", () => {
    const activeCall = accountPage.indexOf('"/orders/active"');
    const listCall = accountPage.indexOf('"/orders"');

    expect(activeCall).toBeGreaterThan(-1);
    expect(listCall).toBeGreaterThan(activeCall);
  });

  it("fetches usage only for the live plan, not once per plan", () => {
    const usageCalls = accountPage.match(/\/usage\$\{usageQuery\}`/g) ?? [];
    expect(usageCalls).toHaveLength(1);
    expect(accountPage).toContain("activeOrder\n      ?");
  });

  it("still shows the empty state when nothing has been bought", () => {
    expect(accountPage).toContain("No eSIMs yet");
    expect(accountPage).toContain('href="/destinations"');
  });
});

describe("eSIM detail plan history", () => {
  it("loads the per-eSIM plan history alongside usage and instructions", () => {
    expect(detailPage).toContain("/packages`");
    expect(detailPage).toContain("Plan history");
  });

  it("degrades to the install and usage panels when the history call fails", () => {
    expect(detailPage).toContain("packagesResult.ok ? packagesResult.data.packages : []");
  });

  it("keeps the wide history table scrollable rather than overflowing the page", () => {
    expect(detailPage).toContain("overflow-x-auto");
  });
});

describe("referral section", () => {
  it("is rendered in the profile invite tab only while the program is on", () => {
    expect(profileTabs).toContain("<ReferralSection />");
    expect(profileTabs).toContain('profileGroupClass("invite", tab)');
    expect(profileTabs).toContain("{showInvite ? (");
  });

  it("gates the invite tab on the server-side program flag, on every account page", () => {
    const pages = [
      "src/app/profile/page.tsx",
      "src/app/profile/support/page.tsx",
      "src/app/profile/billing/page.tsx",
      "src/app/account/page.tsx",
      "src/app/account/[orderId]/page.tsx",
    ];
    for (const file of pages) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain("isReferralProgramEnabled()");
      expect(source, file).toContain("showInvite");
    }
    expect(accountPage).toContain('accountShellItems("esims", { showInvite })');
    expect(readFileSync("src/app/profile/page.tsx", "utf8")).toContain("profileTabFromParam((await searchParams).tab, { showInvite })");
  });

  it("reads the flag from the backend with the visitor's token and fails closed", () => {
    const helper = readFileSync("src/lib/referral/serverReferralAccount.ts", "utf8");
    expect(helper).toContain('import { cache } from "react"');
    expect(helper).toContain('backendFetch<ReferralAccount>("/referrals/me"');
    expect(helper).toContain("if (!accessToken) return false");
    expect(helper).toContain("export const isReferralProgramEnabled = cache(");
    expect(helper).not.toContain("recover");
  });

  it("loads the signed-in referral account through the BFF", () => {
    expect(referralSection).toContain('"/bff/user/referrals"');
  });

  it("renders nothing when the program is off and asks for a first purchase when not eligible", () => {
    expect(referralSection).toContain("if (!account.enabled) return null;");
    expect(referralSection).toContain("Buy your first eSIM to get your invite code.");
  });

  it("records copy and share through the consent-aware tracker, via the shared share helpers", () => {
    expect(referralSection).toContain('from "@/lib/referral/share"');
    const share = readFileSync("src/lib/referral/share.ts", "utf8");
    expect(share).toContain('from "@/lib/analytics-events"');
    expect(share).toContain('trackWebEvent({ type: "referral_share", channel: "copy" })');
    expect(share).toContain('trackWebEvent({ type: "referral_share", channel: "share" })');
  });
});
