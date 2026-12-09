import { FileText, Gift, Globe2, KeyRound, LifeBuoy, UserRound, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ACCOUNT_NAV, type AccountNavId } from "@/lib/accountNav";
import type { AccountShellItem } from "../components/AccountShell";

const ICONS: Record<AccountNavId, LucideIcon> = {
  esims: Globe2,
  account: UserRound,
  signin: KeyRound,
  payments: Wallet,
  invite: Gift,
  support: LifeBuoy,
  legal: FileText
};

/**
 * AccountShell's items for /account and /profile, with `current` on the page being viewed.
 * The invite tab is listed only while the referral program is on (`showInvite`).
 */
export function accountShellItems(
  current: AccountNavId | null,
  { showInvite = false }: { showInvite?: boolean } = {}
): AccountShellItem[] {
  return ACCOUNT_NAV.filter((entry) => entry.id !== "invite" || showInvite).map((entry) => ({
    href: entry.href,
    label: entry.label,
    icon: ICONS[entry.id],
    current: entry.id === current
  }));
}
