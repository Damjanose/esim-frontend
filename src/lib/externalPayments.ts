/**
 * Crypto (USDT) + legacy PayPal checkout helpers (alongside Pokpay card).
 * Shapes mirror the backend's /payments/methods, /payments/crypto/*,
 * /payments/paypal/* and /payments/external/:id.
 */

export type PaymentMethod = "card" | "paypal" | "crypto";
export type CryptoNetwork = "tron-usdt" | "bsc-usdt";

export type PaymentMethods = {
  card: true;
  paypal: boolean;
  crypto: boolean;
  cryptoNetworks: Array<{ id: CryptoNetwork; label: string }>;
  /** Smallest crypto checkout the backend accepts, in USDT. */
  cryptoMinUsdt: number;
};

export const DEFAULT_CRYPTO_MIN_USDT = 5;

export const CARD_ONLY: PaymentMethods = {
  card: true,
  paypal: false,
  crypto: false,
  cryptoNetworks: [],
  cryptoMinUsdt: DEFAULT_CRYPTO_MIN_USDT
};

export type ExternalPaymentStatus =
  | "pending"
  | "completed"
  | "expired"
  | "underpaid"
  | "review"
  | "failed"
  | "refunded"
  | "denied";

export type ExternalPayment = {
  paymentId: string;
  provider: "paypal" | "crypto";
  status: ExternalPaymentStatus;
  amountCents: number;
  currency: string;
  kind: "package" | "topup";
  crypto?: {
    network: CryptoNetwork;
    token: string;
    address: string;
    payAmount: string;
    expiresAt: string;
    qrUri: string;
    txHash: string | null;
    /** While an admin reviews it: when it is denied if nobody confirms. */
    reviewUntil?: string | null;
  };
  order?: { id: number | string } | null;
  topup?: unknown;
  provisioningError?: string | null;
};

/** Defensive read of /payments/methods: anything malformed means card only. */
export function normalizePaymentMethods(raw: unknown): PaymentMethods {
  if (!raw || typeof raw !== "object") return CARD_ONLY;
  const value = raw as Partial<PaymentMethods>;
  const networks = Array.isArray(value.cryptoNetworks)
    ? value.cryptoNetworks.filter(
        (n): n is { id: CryptoNetwork; label: string } =>
          !!n && (n.id === "tron-usdt" || n.id === "bsc-usdt") && typeof n.label === "string"
      )
    : [];
  const min = value.cryptoMinUsdt;
  return {
    card: true,
    paypal: value.paypal === true,
    crypto: value.crypto === true && networks.length > 0,
    cryptoNetworks: networks,
    cryptoMinUsdt: typeof min === "number" && Number.isFinite(min) && min > 0 ? min : DEFAULT_CRYPTO_MIN_USDT
  };
}

/** What the picker offers, in display order. Card is always there. */
export function availableMethods(methods: PaymentMethods): PaymentMethod[] {
  return [
    "card",
    ...(methods.paypal ? (["paypal"] as const) : []),
    ...(methods.crypto && methods.cryptoNetworks.length > 0 ? (["crypto"] as const) : [])
  ];
}

/** Web checkout offers Card and Crypto only. */
export function availableWebMethods(methods: PaymentMethods): PaymentMethod[] {
  return ["card", ...(methods.crypto && methods.cryptoNetworks.length > 0 ? (["crypto"] as const) : [])];
}

/** Our payment ids for PayPal/crypto; anything else is never forwarded to the backend. */
export function isExternalPaymentId(value: string | null | undefined): value is string {
  return typeof value === "string" && /^(pp|cx)_[A-Za-z0-9_-]{1,64}$/.test(value);
}

export const NETWORK_COPY: Record<CryptoNetwork, { chain: string; standard: string; explorerTx: string }> = {
  "tron-usdt": { chain: "Tron", standard: "TRC-20", explorerTx: "https://tronscan.org/#/transaction/" },
  "bsc-usdt": { chain: "BNB Smart Chain", standard: "BEP-20", explorerTx: "https://bscscan.com/tx/" }
};

/** A Tron tx id is 64 hex chars; a BSC tx hash is the same with a 0x prefix. */
export function isTxHash(network: CryptoNetwork, value: string): boolean {
  const trimmed = value.trim();
  return network === "bsc-usdt" ? /^0x[0-9a-fA-F]{64}$/.test(trimmed) : /^(0x)?[0-9a-fA-F]{64}$/.test(trimmed);
}

/** "mm:ss" left until `expiresAt`, or null once it has passed. */
export function formatCountdown(expiresAt: string, nowMs: number): string | null {
  const left = Math.floor((Date.parse(expiresAt) - nowMs) / 1000);
  if (!Number.isFinite(left) || left <= 0) return null;
  const minutes = Math.floor(left / 60);
  const seconds = left % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Where to land once a PayPal/crypto payment has been provisioned. */
export function successPath(
  payment: Pick<ExternalPayment, "paymentId" | "kind" | "order">,
  topupOrderId?: number | string | null
): string | null {
  if (payment.kind === "topup") {
    if (topupOrderId == null) return "/account";
    return `/account/${encodeURIComponent(String(topupOrderId))}?topup=1&payment=${encodeURIComponent(payment.paymentId)}`;
  }
  const orderId = payment.order?.id;
  return orderId == null ? null : `/account/${encodeURIComponent(String(orderId))}?new=1`;
}

export function isProvisioned(payment: Pick<ExternalPayment, "order" | "topup">): boolean {
  return payment.order != null || payment.topup != null;
}

/**
 * Whether polling should continue. Pending, review, and underpaid payments are watched
 * until they settle; a completed one whose eSIM isn't ready yet (the sweep is still
 * buying it, or a transient error) is retried for `maxSetupPolls` more polls before
 * telling the buyer support will finish it.
 */
export function shouldKeepPolling(
  payment: Pick<ExternalPayment, "status" | "order" | "topup">,
  setupPolls: number,
  maxSetupPolls = 24
): boolean {
  // Review / underpaid: an admin confirms or denies it (auto-denied after 2h), so keep watching.
  if (payment.status === "pending" || payment.status === "review" || payment.status === "underpaid") return true;
  if (payment.status !== "completed") return false;
  return !isProvisioned(payment) && setupPolls < maxSetupPolls;
}

/** A plan purchase or a top-up of an existing eSIM; same body shape the BFF routes take. */
export type ExternalCheckoutTarget =
  | { kind: "package"; packageId: string; promoCode?: string | null }
  | { kind: "topup"; orderId: number; packageId: string };

export function targetBody(target: ExternalCheckoutTarget): Record<string, unknown> {
  return target.kind === "topup"
    ? { order_id: target.orderId, package_id: target.packageId }
    : { package_id: target.packageId, ...(target.promoCode ? { promo_code: target.promoCode } : {}) };
}

/**
 * Backend capture failure -> /checkout/failed reason. Only 402 means no money moved;
 * a PayPal outage (502 paypal_error) or anything unrecognised is "unconfirmed", never
 * "it went through" and never "you weren't charged".
 */
export function paypalFailureReason(status: number, code: string | undefined): string {
  if (status === 402) return "unpaid";
  if (code === "payment_not_settled") return "pending";
  if (code === "provisioning_in_progress") return "setting_up";
  if (code === "payment_in_review") return "review";
  if (code === "payment_refunded") return "refunded";
  if (code === "paypal_error" || status === 0 || status >= 500) return "unconfirmed";
  // The session expired before the capture ran: nothing was captured yet.
  if (status === 401) return "signin";
  // Anything else unrecognised was refused before provisioning: never "it went through".
  if (status === 400 || status === 403 || status === 404) return "unconfirmed";
  return "provisioning";
}

/**
 * Pokpay return (plan, top-up, partner wallet) provisioning failure -> /checkout/failed
 * reason. Only 402 means no money moved; "provisioning" (paid, setup failed) is used only
 * when the backend says so, never for an outcome we can't read.
 */
export function paymentReturnFailureReason(status: number, code: string | undefined): string {
  if (status === 402) return "unpaid";
  if (code === "payment_not_settled") return "pending";
  if (code === "provisioning_in_progress") return "setting_up";
  if (code === "payment_in_review" || code === "provisioning_needs_review") return "review";
  if (code === "payment_outcome_unknown" || status === 0 || status >= 500) return "unconfirmed";
  if (status === 401) return "signin";
  if (status === 400 || status === 403 || status === 404) return "unconfirmed";
  return "provisioning";
}

/** Reasons after which the same return link can still finish the purchase (keep its cookie). */
export function isRetryableReturnReason(reason: string): boolean {
  return reason !== "unpaid" && reason !== "missing_payment";
}

/** Return routes a "sign in to finish" link may send the buyer back to. */
export function safeResumePath(value: string | null | undefined): string | null {
  if (!value) return null;
  const allowed = ["/checkout/return", "/checkout/paypal/return", "/account/topup/return", "/partners/wallet/return"];
  return allowed.some((prefix) => value === prefix || value.startsWith(`${prefix}?`)) ? value : null;
}
