"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Lottie from "lottie-react";
import { PHONE_SUPPORT_LINK } from "@/content/destination-buying";
import { usePOK, type PaymentErrorResponse } from "@nebula-ltd/pok-payments-js/react";
import type { BillingAddress } from "@/app/bff/user/billing-address/route";
import { Button } from "@/app/components/Button";
import { FIELD_ERROR_CLASSES, FIELD_INPUT_CLASSES, FIELD_LABEL_CLASSES } from "@/app/components/fieldClasses";
import {
  cardBrandLabel,
  detectCardBrand,
  digitsOnly,
  formatCardNumber,
  formatExpiration,
  formatSecurityCode,
  hasCardErrors,
  validCardLengths,
  validateCard,
  type CardFieldErrors,
  type CardFormData
} from "@/lib/cardValidation";
import { reportClientError } from "@/lib/report-client-error";
import otpErrorAnimation from "@/../public/lottie/otp-error.json";

/**
 * scroll-mb-32: below lg the sticky Pay bar (about 80px) covers the bottom of the
 * screen, so a focused card field scrolls far enough up to stay above it.
 */
const CARD_INPUT_CLASSNAME = `${FIELD_INPUT_CLASSES} scroll-mb-32`;

const EMPTY_CARD: CardFormData = { cardNumber: "", expiration: "", securityCode: "" };

function fieldErrorMessage(error: CardFieldErrors[keyof CardFieldErrors]): string | null {
  if (!error) return null;
  if (error === "required") return "This field is required.";
  if (error === "expired") return "This card has expired.";
  return "Check this value.";
}

function genericMessageFor(type: PaymentErrorResponse["type"]): string {
  if (type === "VALIDATION_ERROR") return "Check your card details and try again.";
  if (type === "FORM_ERROR") {
    return "Something's not right with this card. Please check it and try again.";
  }
  return "We couldn't process your card. Please try again.";
}

/**
 * Deliberately not using @nebula-ltd/pok-payments-js's `GuestCheckoutForm` —
 * decompiling its bundle shows a hard `error ? <ErrorPanel/> : <Form/>`
 * ternary at its root with no reset prop or retry action, so once it hits an
 * error the card fields are gone for good. `usePOK` runs the same
 * tokenization/3DS flow (the device-collection iframe logic lives in a
 * shared internal helper, not tied to that component's rendering) without
 * taking the form away from us on failure.
 */
export function CardStep({
  paymentId,
  environment,
  billingAddress,
  onPaid,
  onSubmitPress
}: {
  paymentId: string;
  environment: string;
  billingAddress: BillingAddress;
  onPaid: () => void;
  /** Called when the pay button is pressed, before validation. */
  onSubmitPress?: () => void;
}) {
  const [card, setCard] = useState<CardFormData>(EMPTY_CARD);
  const [fieldErrors, setFieldErrors] = useState<CardFieldErrors>({});
  const [submitError, setSubmitError] = useState<PaymentErrorResponse | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  // Tracked ourselves rather than relying solely on usePOK's own `fetching` —
  // that flag didn't reliably flip around the processPayment call in
  // practice, so the button never showed as busy.
  const [submitting, setSubmitting] = useState(false);

  // Guards against the SDK invoking onSuccess more than once for the same
  // payment — its docs don't guarantee single-invocation, and re-provisioning
  // is safe but re-navigating the wizard forward twice is not.
  const handledRef = useRef(false);

  const brand = useMemo(() => detectCardBrand(card.cardNumber), [card.cardNumber]);
  const numberHint = useMemo(() => {
    const typed = digitsOnly(card.cardNumber).length;
    if (typed === 0) return null;
    const lengths = validCardLengths(brand);
    const expected = lengths.length === 1 ? `${lengths[0]}` : lengths.join("/");
    const label = cardBrandLabel(brand);
    return label ? `${label} — ${typed}/${expected} digits` : `${typed} digits`;
  }, [brand, card.cardNumber]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(query.matches);
    const onChange = () => setReduceMotion(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  // Memoized so `usePOK` (which internally opens a socket.io connection keyed
  // on these callbacks) doesn't tear down and reconnect on every keystroke —
  // the card/expiration/CVV state updates above would otherwise recreate
  // these on every render.
  const handleSuccess = useCallback(() => {
    if (handledRef.current) return;
    handledRef.current = true;
    onPaid();
  }, [onPaid]);

  // Never include card data: only the SDK's error type/message and the payment id.
  const reportCardFailure = useCallback(
    (message: string, extra: Record<string, unknown>) => {
      reportClientError({
        kind: "client_error",
        scenario: "purchase_plan_web",
        stage: "card",
        screen: "/checkout",
        errorName: "CardPaymentError",
        message,
        paymentReference: paymentId,
        extra
      });
    },
    [paymentId]
  );

  const handleError = useCallback(
    (error: PaymentErrorResponse) => {
      setSubmitting(false);
      setSubmitError(error);
      reportCardFailure(error.message ?? "Card payment failed", { type: error.type ?? null });
    },
    [reportCardFailure]
  );

  const { processPayment } = usePOK(
    paymentId,
    handleSuccess,
    handleError,
    environment === "production" ? "production" : "staging"
  );

  const update = (field: keyof CardFormData, format: (value: string) => string) => (value: string) => {
    setCard((current) => ({ ...current, [field]: format(value) }));
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const submit = async () => {
    if (submitting) return;
    onSubmitPress?.();

    const errors = validateCard(card);
    setFieldErrors(errors);
    if (hasCardErrors(errors)) return;

    setSubmitError(null);
    setSubmitting(true);
    try {
      await processPayment(card.cardNumber.replace(/\D/g, ""), card.expiration, card.securityCode, {
        holdersName: billingAddress.holdersName,
        email: billingAddress.email,
        countryCode: billingAddress.countryCode,
        address1: billingAddress.address1,
        locality: billingAddress.locality,
        administrativeArea: billingAddress.administrativeArea,
        postalCode: billingAddress.postalCode,
        phoneNumber: billingAddress.phoneNumber
      });
      // Actual outcome arrives asynchronously via handleSuccess/handleError
      // above (the SDK reports it through those callbacks, not necessarily
      // when this promise settles) — `submitting` is cleared there, not here.
    } catch (caught) {
      setSubmitting(false);
      setSubmitError({ message: "We couldn't process your card. Please try again." });
      reportCardFailure(caught instanceof Error ? caught.message : "processPayment threw", {
        thrown: true,
        errorName: caught instanceof Error ? caught.name : typeof caught
      });
    }
  };

  return (
    <div>
      {submitError ? (
        <div className="mb-4 flex items-start gap-2 rounded-[16px] border border-error/40 bg-error/5 p-3" role="alert">
          <div className="h-10 w-10 shrink-0">
            <Lottie animationData={otpErrorAnimation} autoplay={!reduceMotion} loop={false} />
          </div>
          <p className="mt-2 text-sm font-medium text-error">
            {submitError.message ?? genericMessageFor(submitError.type)}
          </p>
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-onSurfaceVariant">Accepted cards</span>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-brandInk">
          <span className="rounded-md border border-outline/70 bg-surfaceBright px-2 py-0.5">Visa</span>
          <span className="rounded-md border border-outline/70 bg-surfaceBright px-2 py-0.5">Mastercard</span>
        </div>
      </div>

      <label className={FIELD_LABEL_CLASSES}>
        Card number
        <input
          autoComplete="cc-number"
          className={CARD_INPUT_CLASSNAME}
          disabled={submitting}
          inputMode="numeric"
          onChange={(event) => update("cardNumber", formatCardNumber)(event.target.value)}
          placeholder="1234 5678 9012 3456"
          value={card.cardNumber}
        />
        {numberHint ? <span className="mt-1 block text-xs text-onSurfaceVariant">{numberHint}</span> : null}
        {fieldErrors.cardNumber ? (
          <span className={FIELD_ERROR_CLASSES}>
            {fieldErrorMessage(fieldErrors.cardNumber)}
          </span>
        ) : null}
      </label>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <label className={FIELD_LABEL_CLASSES}>
          Expiration
          <input
            autoComplete="cc-exp"
            className={CARD_INPUT_CLASSNAME}
            disabled={submitting}
            inputMode="numeric"
            onChange={(event) => update("expiration", formatExpiration)(event.target.value)}
            placeholder="MM/YY"
            value={card.expiration}
          />
          {fieldErrors.expiration ? (
            <span className={FIELD_ERROR_CLASSES}>
              {fieldErrorMessage(fieldErrors.expiration)}
            </span>
          ) : null}
        </label>

        <label className={FIELD_LABEL_CLASSES}>
          CVC
          <input
            autoComplete="cc-csc"
            className={CARD_INPUT_CLASSNAME}
            disabled={submitting}
            inputMode="numeric"
            onChange={(event) => update("securityCode", (value) => formatSecurityCode(value, brand))(event.target.value)}
            placeholder={brand === "amex" ? "1234" : "123"}
            value={card.securityCode}
          />
          {fieldErrors.securityCode ? (
            <span className={FIELD_ERROR_CLASSES}>
              {fieldErrorMessage(fieldErrors.securityCode)}
            </span>
          ) : null}
        </label>
      </div>

      <div className="mt-4 space-y-1 text-xs text-onSurfaceVariant">
        <p>
          Is my phone compatible?{" "}
          <Link className="font-bold text-brandBlue underline-offset-2 hover:underline" href={PHONE_SUPPORT_LINK.href}>
            Check here
          </Link>
        </p>
        <p>
          Not working? We&apos;ll fix it or refund you if it can&apos;t connect.{" "}
          <Link className="font-bold text-brandBlue underline-offset-2 hover:underline" href="/terms">
            See refund policy
          </Link>
        </p>
      </div>

      {/* Below lg the real Pay button sticks to the bottom of the screen. Sticky is
          bounded by this step's own box, so it only pins while the card fields are on
          screen and never floats over the billing form. The negative margin matches the
          page gutter (px-4 sm:px-6 in checkout/page.tsx) so the bar spans the screen.
          lg+: back in the flow, under the CVC field. */}
      <div className="sticky bottom-0 z-30 -mx-4 mt-5 border-t border-outline/60 bg-surface/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <Button className="w-full" hero loading={submitting} onClick={() => void submit()} size="lg">
          Pay
        </Button>
      </div>

      <p className="mt-4 text-center text-xs text-onSurfaceVariant">
        Your card is encrypted on this device before it is sent. eSIM2you never sees your card details.
      </p>
    </div>
  );
}
