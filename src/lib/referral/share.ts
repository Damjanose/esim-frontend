import { trackWebEvent } from "@/lib/analytics-events";

type ShareNavigator = Pick<Navigator, "clipboard" | "share">;

const browserNavigator = (): ShareNavigator => navigator;

/** Copies the invite link. True when copied; the copy is recorded as a referral share. */
export async function copyReferralLink(shareUrl: string, nav: ShareNavigator = browserNavigator()): Promise<boolean> {
  try {
    await nav.clipboard.writeText(shareUrl);
    trackWebEvent({ type: "referral_share", channel: "copy" });
    return true;
  } catch {
    // Clipboard access can be denied; the link stays selectable on screen.
    return false;
  }
}

/** Opens the share sheet, or copies when the browser has none. */
export async function shareReferralLink(
  code: string,
  shareUrl: string,
  nav: ShareNavigator = browserNavigator()
): Promise<"shared" | "copied" | "cancelled"> {
  if (typeof nav.share !== "function") {
    return (await copyReferralLink(shareUrl, nav)) ? "copied" : "cancelled";
  }
  try {
    await nav.share({ title: "eSIM2you", text: `Get an eSIM with my invite code ${code}`, url: shareUrl });
    trackWebEvent({ type: "referral_share", channel: "share" });
    return "shared";
  } catch {
    // The user closed the share sheet, or sharing failed: nothing to record.
    return "cancelled";
  }
}
