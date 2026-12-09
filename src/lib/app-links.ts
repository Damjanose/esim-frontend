/**
 * Verification files that let the eSIM2you mobile app open package links
 * directly (iOS universal links, Android App Links):
 * - `https://esim.uplisoft.com/pkg/{id}`: what the app shares. Without the app
 *   installed it lands on a "get the app" page (`src/app/pkg/[id]`).
 * - `https://esim.uplisoft.com/checkout?package={id}`: older shares. Without the
 *   app it falls through to the web checkout for that package.
 * - `https://esim.uplisoft.com/esim/id/{token}`: a shared eSIM. Without the app
 *   it lands on a redacted "shared eSIM" page (`src/app/esim/id/[esimId]`).
 * - `https://esim.uplisoft.com/r/{code}`: a friend's referral invite. Without the
 *   app it lands on the invite page (`src/app/r/[code]`).
 *
 * Served from `/.well-known/*` by route handlers so they come back as JSON with
 * no redirect, which both platforms require.
 */

const APPLE_TEAM_ID = "R72R8C56GK";
const APP_ID = "com.uplisoft.velocityesim";

/** Paths the app claims. Keep in sync with `parseShareUrl` in the mobile app. */
export const APP_LINK_PATHS = ["/checkout"] as const;

/** Prefix of the shared package link `/pkg/{id}`, also claimed by the app. */
export const PACKAGE_LINK_PREFIX = "/pkg";

/**
 * Prefix of the shared eSIM link `/esim/id/{token}`, claimed by the app. Two
 * segments on purpose: `/esim/{slug}` is the destination-marketing route, so
 * claiming `/esim/id/*` (not `/esim/*`) keeps those marketing pages web-only.
 * Keep in sync with the mobile app's `ESIM_LINK_WEB_PATH` and the backend's
 * `ESIM_SHARE_PATH_PREFIX`.
 */
export const ESIM_LINK_PREFIX = "/esim/id";

/**
 * Prefix of the referral invite link `/r/{code}`, claimed by the app. Keep in
 * sync with the mobile app's `REFERRAL_LINK_WEB_PATH`.
 */
export const REFERRAL_LINK_PREFIX = "/r";

/**
 * SHA-256 fingerprints of the certificates Android builds are signed with.
 * Play App Signing re-signs Play Store installs with Google's key, so both
 * are needed: without the Play one, App Links fail verification on Play
 * installs and shared links open in the browser.
 */
const ANDROID_SHA256_CERT_FINGERPRINTS = [
  // Upload key: the mobile repo's release keystore (sideloaded release APKs).
  "88:0B:A6:63:F7:A1:E9:EE:BB:A2:E4:21:06:FC:95:E8:99:F1:64:06:7D:29:A7:E9:9C:D3:D7:A9:59:7C:93:B3",
  // Play Console → App integrity → "App signing key certificate" (Play Store installs).
  "A3:98:03:1A:6D:9A:7D:04:30:D8:3D:AC:3C:53:5D:51:8A:57:A5:46:09:3D:C4:03:BF:20:31:9D:CF:CE:21:2E"
];

export function appleAppSiteAssociation() {
  const appID = `${APPLE_TEAM_ID}.${APP_ID}`;
  return {
    applinks: {
      // `components` (iOS 13+) can require the `package` query; `paths` is the
      // pre-iOS-13 form, which ignores queries.
      details: [
        {
          appIDs: [appID],
          components: [
            { "/": `${PACKAGE_LINK_PREFIX}/*` },
            { "/": `${ESIM_LINK_PREFIX}/*` },
            { "/": `${REFERRAL_LINK_PREFIX}/*` },
            ...APP_LINK_PATHS.map((path) => ({ "/": path, "?": { package: "?*" } }))
          ],
          appID,
          paths: [
            `${PACKAGE_LINK_PREFIX}/*`,
            `${ESIM_LINK_PREFIX}/*`,
            `${REFERRAL_LINK_PREFIX}/*`,
            ...APP_LINK_PATHS
          ]
        }
      ]
    }
  };
}

export function androidAssetLinks() {
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: APP_ID,
        sha256_cert_fingerprints: ANDROID_SHA256_CERT_FINGERPRINTS
      }
    }
  ];
}

export function jsonFileResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600"
    }
  });
}

export type MobilePlatform = "ios" | "android" | "other";

type NavigatorLike = {
  userAgent: string;
  maxTouchPoints?: number;
  userAgentData?: { platform?: string; mobile?: boolean };
};

/**
 * Which app store / open-in-app flow fits this browser. The user agent alone
 * isn't enough: "Desktop site" mode (Samsung Internet, Chrome, iPadOS Safari by
 * default) sends a Linux or Mac desktop UA with no "Android" / "iPhone", so a
 * touch screen on a "desktop" OS is treated as the phone it really is.
 */
export function detectMobilePlatform(nav: NavigatorLike): MobilePlatform {
  const ua = nav.userAgent;
  const touch = (nav.maxTouchPoints ?? 0) > 1;
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua) || nav.userAgentData?.platform === "Android") return "android";
  if (/Macintosh/i.test(ua) && touch) return "ios";
  if (/Linux/i.test(ua) && !/CrOS/i.test(ua) && touch) return "android";
  return "other";
}

/** The app's custom scheme link for a package; opens the app when installed. */
export function appSchemeUrlForPackage(packageId: string) {
  return `velocity-esim://pkg/${encodeURIComponent(packageId)}`;
}

/**
 * Android Chrome intent for a package: opens the app when installed, otherwise
 * Chrome goes to `fallbackUrl` (the Play Store listing).
 */
export function androidIntentUrlForPackage(packageId: string, fallbackUrl: string) {
  return (
    `intent://pkg/${encodeURIComponent(packageId)}` +
    `#Intent;scheme=velocity-esim;package=${APP_ID};` +
    `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end`
  );
}

/** The app's custom scheme link for a shared eSIM; opens the app when installed. */
export function appSchemeUrlForEsim(token: string) {
  return `velocity-esim://esim/${encodeURIComponent(token)}`;
}

/**
 * Android Chrome intent for a shared eSIM: opens the app when installed,
 * otherwise Chrome goes to `fallbackUrl` (the Play Store listing).
 */
export function androidIntentUrlForEsim(token: string, fallbackUrl: string) {
  return (
    `intent://esim/${encodeURIComponent(token)}` +
    `#Intent;scheme=velocity-esim;package=${APP_ID};` +
    `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end`
  );
}

function packageFromCheckoutUrl(url: URL): string | null {
  if (!(APP_LINK_PATHS as readonly string[]).includes(url.pathname.replace(/\/+$/, ""))) return null;
  const id = url.searchParams.get("package")?.trim();
  return id && !id.includes("/") ? id : null;
}

/**
 * The shared package a visitor landed on, if any: either the web checkout
 * itself (`/checkout?package=…`), or sign-in on the way there
 * (`/signin?next=/checkout?package=…`, where the route guard sends signed-out
 * visitors). Used to offer "Open in the app" where universal / App Links don't
 * fire — in-app browsers, or a link pasted into the address bar.
 */
export function sharedPackageIdFromLocation(pathname: string, search: string): string | null {
  const base = "https://esim.uplisoft.com";
  let url: URL;
  try {
    url = new URL(`${pathname}${search}`, base);
  } catch {
    return null;
  }
  const direct = packageFromCheckoutUrl(url);
  if (direct) return direct;
  if (url.pathname.replace(/\/+$/, "") !== "/signin") return null;
  const next = url.searchParams.get("next");
  if (!next?.startsWith("/")) return null;
  try {
    return packageFromCheckoutUrl(new URL(next, base));
  } catch {
    return null;
  }
}
