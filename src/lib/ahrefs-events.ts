import { isAdminPath } from "@/lib/meta-pixel";

/** The custom events this site sends to Ahrefs Web Analytics. Register each name in Ahrefs (Tracked events). */
export type AhrefsEventName = "search_destination" | "view_plan_list" | "begin_checkout" | "purchase";

/** Ahrefs props are short strings. Never put an email, order id or payment id here. */
export type AhrefsProps = Record<string, string>;

export type AhrefsWindow = {
  location: { pathname: string };
  AhrefsAnalytics?: { sendEvent?: (name: string, options?: { props?: AhrefsProps }) => void };
};

const RETRY_MS = 250;
const GIVE_UP_MS = 10_000;

/** Sends now if the Ahrefs script is ready. False when it has not loaded (or was blocked). */
export function trySendAhrefsEvent(win: AhrefsWindow, name: AhrefsEventName, props: AhrefsProps): boolean {
  const send = win.AhrefsAnalytics?.sendEvent;
  if (typeof send !== "function") return false;
  try {
    send(name, { props });
  } catch {
    // A failing analytics call must never break the page.
  }
  return true;
}

/**
 * Sends one Ahrefs custom event. Ahrefs is cookieless, so like its page views this needs no
 * consent. The script loads async, so an early event retries until it is ready, then gives up.
 * Never sends from admin x* paths.
 */
export function sendAhrefsEvent(
  name: AhrefsEventName,
  props: AhrefsProps,
  win: AhrefsWindow | undefined = typeof window === "undefined" ? undefined : (window as unknown as AhrefsWindow)
): void {
  if (!win || isAdminPath(win.location.pathname)) return;
  if (trySendAhrefsEvent(win, name, props)) return;
  let waited = 0;
  const timer = setInterval(() => {
    waited += RETRY_MS;
    if (trySendAhrefsEvent(win, name, props) || waited >= GIVE_UP_MS) clearInterval(timer);
  }, RETRY_MS);
}
