"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { BillingAddress } from "@/app/bff/user/billing-address/route";
import { clearChargedPayment, readChargedPayment, saveChargedPayment } from "@/lib/chargedPayment";
import { reportClientError } from "@/lib/report-client-error";
import { PAYMENT_TRUST_NOTE } from "@/lib/checkoutSummary";
import { availableWebMethods, type PaymentMethod } from "@/lib/externalPayments";
import { trackWebEvent } from "@/lib/analytics-events";
import { RecoveryPanel } from "./RecoveryPanel";
import { clearRefCookie, intentBody } from "./checkoutRequests";
import { PaymentMethodPicker } from "./PaymentMethodPicker";
import { usePaymentMethods } from "./usePaymentMethods";
import { BillingStep } from "./steps/BillingStep";
import { CardStep } from "./steps/CardStep";
import { CryptoStep } from "./steps/CryptoStep";

type CountryOption = { code: string; name: string };

export function CheckoutWizard({
  packageId,
  promoCode,
  useCredit = false,
  creditAppliedCents = 0,
  quotePending = false,
  accountEmail,
  countries,
  disabled = false
}: {
  packageId: string;
  promoCode?: string | null;
  /** The credit switch. Credit is only sent when `creditAppliedCents` is above 0. */
  useCredit?: boolean;
  creditAppliedCents?: number;
  /** The price quote for these inputs is still loading: no intent is created until it settles. */
  quotePending?: boolean;
  accountEmail: string | null;
  countries: CountryOption[];
  disabled?: boolean;
}) {
  const router = useRouter();
  const [billingAddress, setBillingAddress] = useState<BillingAddress | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [environment, setEnvironment] = useState<string>("staging");
  const [intentError, setIntentError] = useState<string | null>(null);
  const [creatingIntent, setCreatingIntent] = useState(false);
  // The request body of the intent this step created or is creating (see the intent effect).
  const createdFor = useRef<string | null>(null);
  // undefined = storage not read yet (no intent is created until it is); null = nothing
  // charged; string = a payment already charged whose eSIM setup still has to be confirmed.
  const [chargedId, setChargedId] = useState<string | null | undefined>(undefined);
  const [retrying, setRetrying] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  // Step 02 stays invisible (still laid out, so nothing pops in) until the billing
  // step has its real height: the saved address or the form replaces a one-line
  // loading note, and a visible step 02 below it would jump (CLS).
  const [billingLoaded, setBillingLoaded] = useState(false);
  const markBillingLoaded = useCallback(() => setBillingLoaded(true), []);
  const paymentMethods = usePaymentMethods();
  const methods = availableWebMethods(paymentMethods);
  const [method, setMethod] = useState<PaymentMethod>("card");
  const selectedMethod = methods.includes(method) ? method : "card";

  // Creates (or re-creates) the payment intent as soon as the package/promo
  // are settled — there is no "Continue to payment" click anymore, so this
  // is the only trigger. Re-runs if promoCode changes later (e.g. the
  // shopper applies a code after the card form is already showing), since
  // the charge amount depends on it; the card step below just gets a fresh
  // paymentId when that happens.
  useEffect(() => {
    setChargedId(readChargedPayment(packageId)?.paymentId ?? null);
  }, [packageId]);

  useEffect(() => {
    trackWebEvent({ type: "checkout_step", step: "begin", packageId });
  }, [packageId]);

  useEffect(() => {
    if (billingAddress) trackWebEvent({ type: "checkout_step", step: "billing", packageId });
    // Fires once per address the visitor confirms; the address itself is never sent.
  }, [billingAddress]);

  // Runs for the default method too, so it depends on the selected method as well.
  useEffect(() => {
    if (!billingAddress) return;
    trackWebEvent({ type: "checkout_step", step: "payment_method", paymentMethod: selectedMethod, packageId });
  }, [billingAddress, selectedMethod]);

  useEffect(() => {
    // Wait for the price quote to settle for these inputs: an intent made earlier would be
    // priced without the credit (or promo) that the quote is about to apply.
    // A charged payment owns the step: once it is cleared, a fresh intent is needed even for
    // the same inputs, because the old payment id is already paid.
    if (chargedId !== null) {
      createdFor.current = null;
      return;
    }
    // Only the card needs a payment intent; crypto makes its own invoice.
    if (selectedMethod !== "card" || disabled || quotePending) return;
    const body = intentBody({ packageId, promoCode, useCredit, creditAppliedCents });
    const key = JSON.stringify(body);
    // One intent per final price: the same inputs already have one in flight or created.
    if (createdFor.current === key) return;
    createdFor.current = key;
    // A new key means a new amount: drop the old intent so CardStep never charges the previous one.
    setPaymentId(null);
    let cancelled = false;
    let created = false;

    void (async () => {
      setCreatingIntent(true);
      setIntentError(null);
      try {
        const response = await fetch("/bff/payments/intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });

        if (response.status === 401) {
          window.location.assign(`/signin?next=${encodeURIComponent(`/checkout?package=${packageId}`)}`);
          return;
        }

        const payload = (await response.json().catch(() => ({}))) as {
          data?: { paymentId?: string; environment?: string };
          error?: string;
        };

        if (cancelled) return;

        if (!response.ok || !payload.data?.paymentId) {
          setIntentError(payload.error ?? "We could not start the payment. Please try again.");
          return;
        }

        created = true;
        setPaymentId(payload.data.paymentId);
        setEnvironment(payload.data.environment ?? "staging");
      } catch {
        if (!cancelled) setIntentError("We could not reach the payment service. Please try again.");
      } finally {
        if (!cancelled) setCreatingIntent(false);
      }
    })();

    return () => {
      cancelled = true;
      // An intent that never came back is retried on the next run, not skipped.
      if (!created) createdFor.current = null;
    };
  }, [packageId, promoCode, disabled, chargedId, quotePending, useCredit, creditAppliedCents, selectedMethod]);

  // Safe to call repeatedly: the backend provisions once per payment id and never re-charges.
  const provision = useCallback(
    async (id: string): Promise<boolean> => {
      let failure = "Your payment went through, but we could not finish setting up your eSIM.";
      try {
        const response = await fetch("/bff/payments/provision", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payment_id: id })
        });
        const payload = (await response.json().catch(() => ({}))) as {
          data?: { order?: { id: number | string } };
          error?: string;
        };

        if (response.ok && payload.data?.order) {
          clearChargedPayment();
          clearRefCookie();
          // Lands on the existing order page — same destination the hosted-redirect
          // flow ended at (/account/{orderId}?new=1), via client navigation.
          router.push(`/account/${payload.data.order.id}?new=1`);
          return true;
        }
        failure = payload.error ?? failure;
        reportClientError({
          kind: "client_error",
          scenario: "purchase_plan_web",
          stage: "provision",
          screen: "/checkout",
          errorName: "ProvisionAfterPaymentError",
          message: failure,
          paymentReference: id,
          packageId,
          extra: { status: response.status }
        });
      } catch (caught) {
        failure = "Your payment went through, but we could not confirm it with our server.";
        reportClientError({
          kind: "client_error",
          scenario: "purchase_plan_web",
          stage: "provision",
          screen: "/checkout",
          errorName: "ProvisionAfterPaymentError",
          message: caught instanceof Error ? caught.message : failure,
          paymentReference: id,
          packageId
        });
      }
      setRecoveryError(failure);
      return false;
    },
    [packageId, router]
  );

  const handlePaid = useCallback(async () => {
    if (!paymentId) return;
    // Persist first: from here on the card is charged, so a reload must not offer Pay again.
    saveChargedPayment({ paymentId, packageId, at: Date.now() });
    setChargedId(paymentId);
    setRetrying(true);
    await provision(paymentId);
    setRetrying(false);
  }, [paymentId, packageId, provision]);

  const retryProvision = useCallback(async () => {
    if (!chargedId) return;
    setRetrying(true);
    setRecoveryError(null);
    await provision(chargedId);
    setRetrying(false);
  }, [chargedId, provision]);

  const startNewPurchase = useCallback(() => {
    clearChargedPayment();
    setRecoveryError(null);
    setPaymentId(null);
    setChargedId(null);
  }, []);

  return (
    <div>
      <section aria-labelledby="checkout-step-billing" className="border-b border-outline/70 pb-8">
        <StepHeading id="checkout-step-billing" number="01" title="Billing address">
          Used for your receipt and card verification.
        </StepHeading>
        <BillingStep
          accountEmail={accountEmail}
          countries={countries}
          onAddressReady={setBillingAddress}
          onLoaded={markBillingLoaded}
        />
      </section>

      <section aria-labelledby="checkout-step-card" className={`pt-8 ${billingLoaded ? "" : "invisible"}`}>
        {/* At lg the order summary carries the Pokpay note, so it shows once per screen. */}
        <StepHeading
          id="checkout-step-card"
          number="02"
          noteClassName="lg:hidden"
          title={methods.length > 1 ? "Payment" : "Card details"}
        >
          {selectedMethod === "card" ? <>{PAYMENT_TRUST_NOTE}</> : "Pay with USDT; no card needed."}
        </StepHeading>

        {chargedId ? (
          <RecoveryPanel
            error={recoveryError}
            onRetry={() => void retryProvision()}
            onStartOver={startNewPurchase}
            paymentId={chargedId}
            retrying={retrying}
          />
        ) : null}

        <div className={chargedId ? "hidden" : undefined}>
          <PaymentMethodPicker disabled={disabled} methods={methods} onChange={setMethod} value={selectedMethod} />

          <div className={`mb-4 space-y-2 empty:hidden ${selectedMethod === "card" ? "" : "hidden"}`}>
            {disabled ? (
              <p className="text-sm text-onSurfaceVariant">Finish applying your partner code first.</p>
            ) : null}
            {creatingIntent && !paymentId ? (
              <p className="text-sm text-onSurfaceVariant">Preparing secure payment…</p>
            ) : null}
            {intentError ? <p className="text-sm font-semibold text-error">{intentError}</p> : null}
          </div>

          {selectedMethod === "crypto" && billingAddress && !disabled && !quotePending ? (
            <CryptoStep
              minUsdt={paymentMethods.cryptoMinUsdt}
              networks={paymentMethods.cryptoNetworks}
              onSubmitPress={() =>
                trackWebEvent({ type: "checkout_step", step: "pay_submit", paymentMethod: "crypto", packageId })
              }
              creditAppliedCents={creditAppliedCents}
              onStarted={() => {
                // A crypto invoice releases the card intent's credit hold, so the card intent is gone:
                // going back to Card makes a fresh one.
                createdFor.current = null;
                setPaymentId(null);
              }}
              onSettled={() => clearRefCookie()}
              signInPath={`/checkout?package=${packageId}`}
              target={{ kind: "package", packageId, promoCode }}
              useCredit={useCredit}
            />
          ) : null}

          {selectedMethod === "card" && paymentId && billingAddress && !chargedId && !quotePending ? (
            <CardStep
              billingAddress={billingAddress}
              environment={environment}
              onPaid={() => void handlePaid()}
              onSubmitPress={() =>
                trackWebEvent({ type: "checkout_step", step: "pay_submit", paymentMethod: "card", packageId })
              }
              paymentId={paymentId}
            />
          ) : null}
        </div>
      </section>
    </div>
  );
}

/** "01 Billing address": a numbered step heading, as in the app's checkout. */
function StepHeading({
  id,
  number,
  title,
  noteClassName = "",
  children
}: {
  id: string;
  number: string;
  title: string;
  noteClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brandBlue/10 font-display text-[13px] font-black text-brandBlue">
        {number}
      </span>
      <div className="min-w-0 pt-1">
        <h2 className="font-display text-title-sm font-black text-brandInk" id={id}>
          {title}
        </h2>
        <p className={`mt-0.5 text-body-sm text-onSurfaceVariant ${noteClassName}`}>{children}</p>
      </div>
    </div>
  );
}
