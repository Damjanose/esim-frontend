"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Lottie from "lottie-react";
import { brandedQrDataUrl } from "@/lib/brandedQr";
import { AlertTriangle, Check, Clock3, Copy } from "lucide-react";
import { Button, LinkButton } from "@/app/components/Button";
import { FIELD_ERROR_CLASSES, FIELD_INPUT_CLASSES, FIELD_LABEL_CLASSES } from "@/app/components/fieldClasses";
import {
  DEFAULT_CRYPTO_MIN_USDT,
  NETWORK_COPY,
  formatCountdown,
  isProvisioned,
  isTxHash,
  shouldKeepPolling,
  successPath,
  targetBody,
  type CryptoNetwork,
  type ExternalCheckoutTarget,
  type ExternalPayment
} from "@/lib/externalPayments";
import waitingAnimation from "@/../public/lottie/search-package.json";
import { BinanceGuide } from "./BinanceGuide";
import { creditIntentFields } from "../checkoutRequests";

const POLL_MS = 5000;

/**
 * USDT to our own wallet. The backend gives each invoice a unique amount; the buyer
 * sends USDT (Step 1) and pastes their TX ID (Step 2), while a server-side sweep
 * watches the chain as a fallback and provisions the eSIM once confirmed.
 */
export function CryptoStep({
  target,
  networks,
  minUsdt = DEFAULT_CRYPTO_MIN_USDT,
  useCredit = false,
  creditAppliedCents = 0,
  signInPath,
  onStarted,
  onSettled,
  onSubmitPress
}: {
  target: ExternalCheckoutTarget;
  networks: Array<{ id: CryptoNetwork; label: string }>;
  minUsdt?: number;
  /** The credit switch; credit is sent only when `creditAppliedCents` is above 0. */
  useCredit?: boolean;
  creditAppliedCents?: number;
  signInPath: string;
  onStarted?: (payment: ExternalPayment) => void;
  /** The eSIM / top-up exists; called just before navigating to it. */
  onSettled?: (payment: ExternalPayment) => void;
  /** Called when the pay button is pressed. */
  onSubmitPress?: () => void;
}) {
  const router = useRouter();
  const [network, setNetwork] = useState<CryptoNetwork>(networks[0]?.id ?? "tron-usdt");
  const [payment, setPayment] = useState<ExternalPayment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Polls since the payment completed without its eSIM yet (see shouldKeepPolling).
  const [setupPolls, setSetupPolls] = useState(0);

  useEffect(() => {
    if (!networks.some((option) => option.id === network) && networks[0]) {
      setNetwork(networks[0].id);
    }
  }, [network, networks]);

  async function createInvoice() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/bff/payments/crypto/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...targetBody(target), network, ...creditIntentFields(useCredit, creditAppliedCents) })
      });
      if (response.status === 401) {
        window.location.assign(`/signin?next=${encodeURIComponent(signInPath)}`);
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as {
        data?: ExternalPayment;
        error?: string;
        code?: string;
      };
      if (!response.ok || !payload.data?.crypto) {
        setError(
          payload.code === "crypto_min_amount"
            ? `This purchase is below the ${minUsdt} USDT crypto minimum. Please pay by card.`
            : (payload.error ?? "We could not create the crypto payment. Please try again.")
        );
        return;
      }
      setPayment(payload.data);
      setSetupPolls(0);
      onStarted?.(payload.data);
    } catch {
      setError("We could not reach the payment service. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const finish = useCallback(
    (next: ExternalPayment) => {
      setPayment(next);
      if (next.status !== "completed") return;
      if (!isProvisioned(next)) {
        setSetupPolls((count) => count + 1);
        return;
      }
      onSettled?.(next);
      const path = successPath(next, target.kind === "topup" ? target.orderId : null);
      if (path) router.push(path);
    },
    [onSettled, router, target]
  );

  // Poll while pending/review/underpaid (or briefly while a completed eSIM is set up).
  useEffect(() => {
    if (!payment || !shouldKeepPolling(payment, setupPolls)) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      void fetch(`/bff/payments/external/${encodeURIComponent(payment.paymentId)}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((body: { data?: ExternalPayment } | null) => {
          if (!cancelled && body?.data) finish(body.data);
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [payment, setupPolls, finish]);

  if (!payment?.crypto) {
    return (
      <div className="space-y-4">
        <fieldset>
          <legend className={FIELD_LABEL_CLASSES}>Choose the network your wallet sends USDT on</legend>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {networks.map((option) => {
              const copy = NETWORK_COPY[option.id];
              const selected = network === option.id;
              return (
                <label
                  className={`flex cursor-pointer flex-col rounded-[16px] border px-4 py-3 transition-colors focus-within:ring-4 focus-within:ring-brandBlue/20 ${
                    selected
                      ? "border-brandBlue bg-brandBlue/5"
                      : "border-outline/70 bg-surface hover:border-brandBlue/50"
                  }`}
                  key={option.id}
                >
                  <input
                    checked={selected}
                    className="sr-only"
                    name="crypto-network"
                    onChange={() => setNetwork(option.id)}
                    type="radio"
                    value={option.id}
                  />
                  <span className={`font-display text-sm font-black ${selected ? "text-brandBlue" : "text-brandInk"}`}>
                    {copy.chain}
                  </span>
                  <span className="text-xs text-onSurfaceVariant">USDT · {copy.standard}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="flex items-start gap-2.5 rounded-[14px] bg-brandBlue/10 px-4 py-3 text-sm font-medium text-brandInk">
          <Clock3 aria-hidden="true" className="mt-0.5 shrink-0 text-brandBlue" size={17} />
          <span>Crypto purchases are confirmed within 2 hours once your payment goes through.</span>
        </div>

        <p className="text-sm text-onSurfaceVariant">
          The minimum crypto payment is {minUsdt} USDT. Smaller purchases can&apos;t be paid with crypto.
        </p>

        <Button
          className="w-full"
          hero
          loading={busy}
          onClick={() => {
            onSubmitPress?.();
            void createInvoice();
          }}
          size="lg"
          type="button"
        >
          Pay with USDT
        </Button>
        {error ? <p className="text-sm font-semibold text-error">{error}</p> : null}
      </div>
    );
  }

  return (
    <CryptoInvoice
      settingUp={shouldKeepPolling(payment, setupPolls)}
      onRestart={() => {
        setPayment(null);
        setError(null);
      }}
      onUpdate={finish}
      payment={{ ...payment, crypto: payment.crypto }}
    />
  );
}

function CryptoInvoice({
  payment,
  settingUp,
  onUpdate,
  onRestart
}: {
  payment: ExternalPayment & { crypto: NonNullable<ExternalPayment["crypto"]> };
  /** Completed and still waiting for the eSIM (polling continues). */
  settingUp: boolean;
  onUpdate: (payment: ExternalPayment) => void;
  onRestart: () => void;
}) {
  const { crypto } = payment;
  const copy = NETWORK_COPY[crypto.network];
  const countdown = useCountdown(crypto.expiresAt);
  const qr = useQrDataUrl(crypto.qrUri);

  if (payment.status === "completed") {
    // Ready (eSIM / top-up exists) and still setting up both read as success; only a
    // completed payment whose setup polling ran out gets the "we'll finish it" copy.
    const ready = isProvisioned(payment);
    const waiting = ready || settingUp;
    return (
      <StatusCard
        tone="ok"
        title={ready ? "Payment received — your eSIM is ready" : settingUp ? "Payment received — setting up your eSIM" : "Payment received"}
      >
        {waiting
          ? "One moment while we take you to your eSIM…"
          : "We have your payment but couldn't finish setting up the eSIM yet. It may still appear in your account in a few minutes; if not, our team will complete it. You don't need to pay again."}
        <Reference id={payment.paymentId} />
        {waiting ? null : (
          <LinkButton className="mt-4 w-full" href="/account" variant="tint">
            Go to my eSIMs
          </LinkButton>
        )}
      </StatusCard>
    );
  }

  if (payment.status === "underpaid" || payment.status === "review") {
    const until = crypto.reviewUntil ? new Date(crypto.reviewUntil) : null;
    const time =
      until && !Number.isNaN(until.getTime())
        ? until.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : null;
    return (
      <StatusCard tone="warn" title="Pending confirmation">
        <div className="mt-2 flex items-center gap-3">
          <Lottie animationData={waitingAnimation} aria-hidden="true" className="h-12 w-12 shrink-0" loop />
          <div className="space-y-1">
            <p>
              {payment.status === "underpaid"
                ? "The amount received is less than requested. Our team will email you about it; don't send another payment."
                : "Our team is checking your transfer. You'll get your eSIM as soon as it's confirmed."}
            </p>
            {time ? <p>If it isn&apos;t confirmed by {time}, the payment is declined.</p> : null}
          </div>
        </div>
        <Reference id={payment.paymentId} />
        <LinkButton className="mt-4 w-full" href="/account" variant="tint">
          Go to my eSIMs
        </LinkButton>
      </StatusCard>
    );
  }

  if (payment.status !== "pending") {
    const title =
      payment.status === "denied"
        ? "Payment declined"
        : payment.status === "expired"
          ? "This payment address has expired"
          : "This payment request has closed";
    const message =
      payment.status === "denied"
        ? "We couldn't confirm your transfer, so this payment was declined. Contact support if you sent the money."
        : payment.status === "expired"
          ? "This payment address has expired. Get a new one to pay."
          : "If you already sent USDT, contact support with the reference below. Otherwise start a new payment.";
    return (
      <StatusCard tone="warn" title={title}>
        {message}
        <Reference id={payment.paymentId} />
        <Button className="mt-4 w-full" onClick={onRestart} type="button" variant="tint">
          Get a new address
        </Button>
      </StatusCard>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] border border-outline/70 bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brandBlue text-xs font-black text-surface">
              1
            </span>
            <h3 className="font-display text-base font-black text-brandInk">Send USDT on {copy.chain}</h3>
          </div>
          <p className={`text-xs font-bold ${countdown ? "text-brandBlue" : "text-error"}`}>
            {countdown ? `Expires in ${countdown}` : "Time is up"}
          </p>
        </div>

        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          {qr ? (
            // Plain img: the QR is a data URI, which the image optimiser cannot process.
            <img alt="Wallet address QR code" className="h-[168px] w-[168px] shrink-0 rounded-[12px]" src={qr} />
          ) : (
            <div className="h-[168px] w-[168px] shrink-0 animate-pulse rounded-[12px] bg-brandBlue/10" />
          )}
          <div className="w-full min-w-0 space-y-4">
            <CopyField label={`Send exactly (USDT · ${copy.standard})`} value={`${crypto.payAmount} ${crypto.token}`} copyValue={crypto.payAmount} big />
            <CopyField label={`To this ${copy.chain} address`} value={crypto.address} />
          </div>
        </div>

        <p className="mt-4 flex gap-2 rounded-[14px] bg-error/5 px-4 py-3 text-sm text-brandInk">
          <AlertTriangle aria-hidden="true" className="mt-0.5 shrink-0 text-error" size={16} />
          <span>
            Send only <strong>USDT</strong> on <strong>{copy.chain} ({copy.standard})</strong>, in one transfer, for
            exactly this amount. Copy the amount: it identifies your payment. Other tokens or networks cannot be
            recovered.
          </span>
        </p>

        <div className="mt-3 flex items-start gap-2.5 rounded-[14px] bg-brandBlue/10 px-4 py-3 text-sm font-medium text-brandInk">
          <Clock3 aria-hidden="true" className="mt-0.5 shrink-0 text-brandBlue" size={17} />
          <span>Crypto purchases are confirmed within 2 hours once your payment goes through.</span>
        </div>

        {!countdown ? (
          <p className="mt-3 text-xs text-onSurfaceVariant">
            This address has expired. If you already sent the payment, keep this screen open or paste your TX ID below:
            we&apos;re still watching for it.
          </p>
        ) : null}
      </div>

      <BinanceGuide binanceNetwork={`${copy.chain} (${copy.standard.replace("-", "")})`} />

      <TxHashStep network={crypto.network} onUpdate={onUpdate} paymentId={payment.paymentId} />

      <div className="flex items-center gap-3 rounded-[16px] border border-outline/70 px-4 py-3">
        <Lottie animationData={waitingAnimation} aria-hidden="true" className="h-12 w-12 shrink-0" loop />
        <p className="text-sm text-onSurfaceVariant">
          Waiting for your transfer… Once your TX ID is verified, your eSIM is confirmed within 2 hours. You can leave
          this page; your eSIM will appear in your account once it confirms.
        </p>
      </div>

      <Reference id={payment.paymentId} />
    </div>
  );
}

/** Step 2: Buyer pastes their TX ID so the backend can verify the transfer on-chain. */
function TxHashStep({
  network,
  paymentId,
  onUpdate
}: {
  network: CryptoNetwork;
  paymentId: string;
  onUpdate: (payment: ExternalPayment) => void;
}) {
  const [txHash, setTxHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    if (!isTxHash(network, txHash)) {
      setMessage("That doesn't look like a transaction hash.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/bff/payments/crypto/${encodeURIComponent(paymentId)}/tx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tx_hash: txHash.trim() })
      });
      const payload = (await response.json().catch(() => ({}))) as { data?: ExternalPayment; error?: string };
      if (!response.ok || !payload.data) {
        setMessage(payload.error ?? "We couldn't check that transaction. Please try again.");
        return;
      }
      onUpdate(payload.data);
    } catch {
      setMessage("We couldn't reach the payment service. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-[20px] border border-outline/70 bg-surface p-5">
      <div className="flex items-center gap-2.5">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brandBlue text-xs font-black text-surface">
          2
        </span>
        <h3 className="font-display text-base font-black text-brandInk">Paste your TX ID</h3>
      </div>
      <p className="text-sm text-onSurfaceVariant">
        After sending, copy the transaction ID (TX ID / hash) from your wallet and paste it here so we can verify your
        payment.
      </p>
      <label className={FIELD_LABEL_CLASSES} htmlFor="crypto-tx-hash">
        Transaction hash (TxID)
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          autoComplete="off"
          className={`${FIELD_INPUT_CLASSES} font-mono`}
          disabled={busy}
          id="crypto-tx-hash"
          onChange={(event) => {
            setTxHash(event.target.value);
            setMessage(null);
          }}
          placeholder={network === "bsc-usdt" ? "0x… (66 characters)" : "64-character TxID"}
          spellCheck={false}
          value={txHash}
        />
        <Button disabled={!txHash.trim()} loading={busy} onClick={() => void submit()} type="button" variant="tint">
          Verify payment
        </Button>
      </div>
      {message ? <p className={FIELD_ERROR_CLASSES}>{message}</p> : null}
    </div>
  );
}

function CopyField({
  label,
  value,
  copyValue = value,
  big = false
}: {
  label: string;
  value: string;
  copyValue?: string;
  big?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="text-xs font-semibold text-onSurfaceVariant">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <span
          className={`min-w-0 break-all font-mono font-bold text-brandInk ${big ? "text-2xl tracking-tight" : "text-sm"}`}
        >
          {value}
        </span>
        <button
          aria-label={`Copy ${label}`}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brandBlue/10 text-brandBlue hover:bg-brandBlue/20"
          onClick={() => {
            void navigator.clipboard?.writeText(copyValue).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
          type="button"
        >
          {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
        </button>
      </div>
    </div>
  );
}

function StatusCard({ tone, title, children }: { tone: "ok" | "warn"; title: string; children: ReactNode }) {
  return (
    <div
      className={`rounded-[20px] border p-5 text-sm leading-6 text-onSurfaceVariant ${
        tone === "ok" ? "border-brandTeal/50 bg-brandTeal/5" : "border-error/30 bg-error/5"
      }`}
      role="status"
    >
      <p className="mb-1 font-display text-base font-black text-brandInk">{title}</p>
      {children}
    </div>
  );
}

function Reference({ id }: { id: string }) {
  return (
    <p className="mt-3 break-all text-xs text-onSurfaceVariant">
      Payment reference: <span className="font-mono font-bold text-brandInk">{id}</span>
    </p>
  );
}

function useCountdown(expiresAt: string): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return formatCountdown(expiresAt, now);
}

function useQrDataUrl(value: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    brandedQrDataUrl(value, 336)
      .then((next) => {
        if (!cancelled) setUrl(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [value]);
  return url;
}
