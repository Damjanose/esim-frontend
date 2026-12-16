import Link from "next/link";
import { landingContent } from "@/content/landing";
import { PHONE_SUPPORT_LINK } from "@/content/destination-buying";
import { networksLabel } from "@/lib/planDetails";
import type { HeroPackageOption } from "@/services/packages";

/**
 * Below the price card on /pkg: network, validity, phone support and the homepage trust points.
 * Only facts the catalog gives; a missing network is left out rather than guessed.
 */
export function PlanDetailsCard({ plan }: { plan: HeroPackageOption }) {
  const network = networksLabel(plan.planDetails);
  const isLocal = plan.filters.includes("local");
  return (
    <section className="mt-6 space-y-5 rounded-[18px] border border-outline/60 bg-surface p-5 shadow-brandCard">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {network ? (
          <div>
            <dt className="text-xs text-onSurfaceVariant">Network</dt>
            <dd className="font-bold text-brandInk">{network}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-xs text-onSurfaceVariant">Validity</dt>
          <dd className="font-bold text-brandInk">{plan.durationLabel}</dd>
        </div>
      </dl>

      <p className="text-sm leading-6 text-onSurfaceVariant">
        Works on iPhone XS and newer, Pixel 3 and newer, Galaxy S20 and newer.{" "}
        <Link className="font-bold text-brandBlue underline-offset-2 hover:underline" href={PHONE_SUPPORT_LINK.href}>
          {PHONE_SUPPORT_LINK.label}
        </Link>
      </p>

      <ul className="grid gap-3">
        {landingContent.benefits.map((benefit) => (
          <li className="text-sm" key={benefit.title}>
            <p className="font-bold text-brandInk">{benefit.title}</p>
            <p className="text-onSurfaceVariant">{benefit.description}</p>
          </li>
        ))}
      </ul>

      {isLocal && plan.countryCode ? (
        <Link className="inline-flex min-h-11 items-center font-bold text-brandBlue underline-offset-2 hover:underline" href={`/esim/${plan.countryCode}`}>
          See all {plan.country} plans →
        </Link>
      ) : null}
    </section>
  );
}
