import Link from "next/link";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { checkoutReassurance } from "@/content/checkout-reassurance";
import type { PlanDetails } from "@/lib/planDetails";

/**
 * "Before you pay": phone support, when the plan starts, refunds. Native <details>, so it works
 * without JavaScript, is keyboard-accessible and moves nothing until the shopper opens one.
 */
export function CheckoutReassurance({
  activationPolicy,
  country,
  className = ""
}: {
  activationPolicy: PlanDetails["activationPolicy"] | null | undefined;
  country?: string;
  className?: string;
}) {
  const items = checkoutReassurance({ activationPolicy, country });
  return (
    <section
      aria-labelledby="before-you-pay"
      className={`rounded-[16px] border border-outline/60 bg-surface p-4 shadow-brandCard sm:p-5 ${className}`}
    >
      <h2 className="flex items-center gap-2 font-display text-base font-black text-brandInk" id="before-you-pay">
        <ShieldCheck aria-hidden="true" className="text-brandTeal" size={18} />
        Before you pay
      </h2>
      <div className="mt-2 divide-y divide-outline/60">
        {items.map((item) => (
          <details className="group py-1" key={item.question}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-brandInk [&::-webkit-details-marker]:hidden">
              {item.question}
              <ChevronDown
                aria-hidden="true"
                className="shrink-0 text-onSurfaceVariant transition-transform group-open:rotate-180"
                size={16}
              />
            </summary>
            <p className="pb-3 text-sm leading-6 text-onSurfaceVariant">
              {item.answer}
              {item.link ? (
                <>
                  {" "}
                  <Link className="font-bold text-brandBlue underline-offset-2 hover:underline" href={item.link.href}>
                    {item.link.label}
                  </Link>
                </>
              ) : null}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
